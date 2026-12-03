"""
LangChain Order Tracking Agent Orchestration
============================================
Handles customer natural-language order queries using multi-round LangChain tool calling
with strict customer authorization, bounded tool execution rounds, safe error handling,
conversation persistence, and non-PII observability logging.
"""

from __future__ import annotations

import json
import logging
import time
import uuid
from typing import Any

from django.conf import settings
from django.db import transaction
from langchain_core.messages import AIMessage as LcAIMessage
from langchain_core.messages import HumanMessage, SystemMessage, ToolMessage
from pydantic import ValidationError

from project_apps.ai_assistant.exceptions import (
    AIProviderError,
    MalformedModelResponseError,
)
from project_apps.ai_assistant.handoff import (
    build_handoff_payload,
    format_handoff_message,
    is_explicit_human_request,
    is_unintelligible_query,
    is_unsupported_request,
)
from project_apps.ai_assistant.models import AIConversation, AIMessage
from project_apps.ai_assistant.providers import (
    classify_provider_exception,
    extract_text_from_ai_message,
    get_chat_model,
)
from project_apps.ai_assistant.rag_service import get_or_create_user_conversation
from project_apps.ai_assistant.tools.order_tools import (
    OrderToolExecutionRecorder,
    build_customer_order_tools,
)

logger = logging.getLogger(__name__)

ORDER_AGENT_SYSTEM_PROMPT = """You are YoShop's Order Tracking Assistant.
You help the currently authenticated customer check their orders, order statuses, estimated delivery dates, and shipping tracking information.

STRICT RULES:
1. ALWAYS use the provided order tracking tools to read real order data from the database. NEVER guess, recall from memory without re-verifying, or fabricate any order ID, status, payment state, tracking number, tracking URL, carrier, or estimated delivery date.
2. Customers can ONLY access their own orders. You do NOT have a user_id parameter — tools automatically enforce ownership. If a tool reports an order was not found for this account, politely tell the customer you could not find that order in their account.
3. For follow-up questions (like "When will it arrive?"), resolve the order reference from conversation context and STILL call the relevant tool (e.g., `get_tracking_information` or `get_order_details`) to verify live status and ownership.
4. For requests involving multiple orders (e.g. "latest three orders and their tracking information"), call `get_latest_orders` first and then call `get_tracking_information` for those returned order IDs.
5. NEVER invent tracking URLs, shipping carriers, or delivery dates when the tool shows they are null/unavailable. State honestly when an order has not shipped yet or lacks tracking details.
6. Keep your answer concise and clear — structured order cards will also be displayed alongside your response. Format any monetary amounts in Ethiopian Birr (`ETB`, never `$` or `USD`)."""


def _invoke_tool_with_validation(tool_map: dict[str, Any], tool_name: str, raw_args: Any) -> dict[str, Any]:
    tool = tool_map.get(tool_name)
    if tool is None:
        return {"found": False, "error": f"Unknown tool '{tool_name}'."}

    args_dict = raw_args if isinstance(raw_args, dict) else {}
    try:
        validated = tool.args_schema(**args_dict) if getattr(tool, "args_schema", None) else args_dict
        validated_kwargs = validated.model_dump() if hasattr(validated, "model_dump") else dict(args_dict)
    except ValidationError:
        return {"found": False, "error": f"Invalid arguments supplied for {tool_name}."}

    result = tool.func(**validated_kwargs)
    if not isinstance(result, dict):
        return {"found": False, "error": "Tool returned invalid response format."}
    return result


def handle_order_tracking_chat(
    *,
    user,
    message: str,
    conversation_id: str | None = None,
    llm_client: Any = None,
) -> dict[str, Any]:
    """
    Orchestrate multi-round LangChain order tracking conversation for `user`.
    """
    request_id = uuid.uuid4().hex[:12]
    cleaned_message = (message or "").strip()
    if not cleaned_message:
        raise ValueError("Message cannot be empty.")

    conversation = get_or_create_user_conversation(
        user=user,
        conversation_id=conversation_id,
        assistant_type=AIConversation.AssistantType.ORDERS,
        first_message=cleaned_message,
    )

    if (
        is_explicit_human_request(cleaned_message)
        or is_unsupported_request(cleaned_message)
        or is_unintelligible_query(cleaned_message)
    ):
        if is_explicit_human_request(cleaned_message):
            reason = "customer_requested_human"
            prefix = "I'd be happy to connect you with our human support team for assistance with your order."
        elif is_unsupported_request(cleaned_message):
            reason = "unsupported_request"
            prefix = (
                "I can only help check and track your YoShop orders, and cannot perform that request. "
                "Please contact our support team for further assistance."
            )
        else:
            reason = "unintelligible_query"
            prefix = (
                "I'm sorry, I couldn't understand your order question. Could you rephrase or share "
                "an order ID, or contact our support team for assistance?"
            )
        handoff_data = build_handoff_payload(required=True, reason=reason)
        handoff_text = format_handoff_message(prefix)
        with transaction.atomic():
            AIMessage.objects.create(
                conversation=conversation,
                role=AIMessage.Role.USER,
                content=cleaned_message,
                request_id=request_id,
            )
            assistant_msg = AIMessage.objects.create(
                conversation=conversation,
                role=AIMessage.Role.ASSISTANT,
                content=handoff_text,
                sources=[],
                tool_executions=[],
                handoff=handoff_data,
                request_id=request_id,
            )
            conversation.save(update_fields=["updated_at"])
        return {
            "conversation_id": str(conversation.id),
            "message_id": str(assistant_msg.id),
            "message": handoff_text,
            "sources": [],
            "tool_executions": [],
            "orders": [],
            "handoff": handoff_data,
            "fallback": {"orders_url": "/orders"},
        }

    history_limit = max(1, int(getattr(settings, "AI_HISTORY_LIMIT", 10) or 10))
    recent_messages = list(
        conversation.messages.order_by("-created_at")[:history_limit]
    )
    recent_messages.reverse()

    recorder = OrderToolExecutionRecorder()
    tools = build_customer_order_tools(user=user, recorder=recorder)
    tool_map = {t.name: t for t in tools}

    base_llm = llm_client or get_chat_model(temperature=0.0)
    bound_llm = base_llm.bind_tools(tools) if hasattr(base_llm, "bind_tools") else base_llm

    lc_messages: list[Any] = [SystemMessage(content=ORDER_AGENT_SYSTEM_PROMPT)]
    for hist in recent_messages:
        if hist.role == AIMessage.Role.USER:
            lc_messages.append(HumanMessage(content=hist.content))
        else:
            lc_messages.append(LcAIMessage(content=hist.content))
    lc_messages.append(HumanMessage(content=cleaned_message))

    max_rounds = max(1, int(getattr(settings, "AI_MAX_TOOL_ROUNDS", 4) or 4))
    rounds_used = 0
    llm_duration_ms = 0
    provider_error_name: str | None = None
    final_text: str | None = None

    try:
        for _ in range(max_rounds + 1):
            t_llm = time.monotonic()
            ai_response = bound_llm.invoke(lc_messages)
            llm_duration_ms += int((time.monotonic() - t_llm) * 1000)

            tool_calls = getattr(ai_response, "tool_calls", None) or []
            if not isinstance(tool_calls, list):
                raise MalformedModelResponseError("Model returned malformed tool calls payload.")

            if not tool_calls:
                final_text = extract_text_from_ai_message(ai_response)
                break

            if rounds_used >= max_rounds:
                # Exceeded configurable max tool rounds: stop safely without infinite loop
                logger.warning(
                    "order_agent_max_rounds_exceeded request_id=%s max_rounds=%d",
                    request_id,
                    max_rounds,
                )
                structured_so_far = recorder.get_structured_orders()
                if structured_so_far:
                    final_text = (
                        f"I gathered details for {len(structured_so_far)} order(s) shown below. "
                        "If you need more specific updates, please click any order card or ask a narrower question."
                    )
                else:
                    final_text = (
                        "I reached the maximum lookup steps while checking your orders. "
                        "Please view your full order list directly on the Orders page or contact support."
                    )
                break

            rounds_used += 1
            lc_messages.append(ai_response)
            for idx, tc in enumerate(tool_calls):
                if not isinstance(tc, dict) or not tc.get("name"):
                    raise MalformedModelResponseError("Malformed tool call entry.")
                tc_name = str(tc["name"])
                tc_id = str(tc.get("id") or f"call_{rounds_used}_{idx}")
                tc_args = tc.get("args", {})
                tool_result = _invoke_tool_with_validation(tool_map, tc_name, tc_args)
                lc_messages.append(
                    ToolMessage(
                        content=json.dumps(tool_result, default=str),
                        tool_call_id=tc_id,
                    )
                )
    except MalformedModelResponseError as exc:
        provider_error_name = type(exc).__name__
        raise
    except AIProviderError as exc:
        provider_error_name = type(exc).__name__
        raise
    except Exception as exc:
        classified = classify_provider_exception(exc)
        provider_error_name = type(exc).__name__
        logger.warning(
            "order_agent_provider_failure request_id=%s error_type=%s",
            request_id,
            provider_error_name,
        )
        raise classified from exc
    finally:
        total_calls = len(recorder.executions)
        tool_names = [e["tool_name"] for e in recorder.executions]
        success_count = sum(1 for e in recorder.executions if e["status"] == "success")
        failure_count = total_calls - success_count
        tool_duration_ms = sum(int(e["duration_ms"]) for e in recorder.executions)
        logger.info(
            "order_agent_metrics request_id=%s total_tool_calls=%d tool_names=%s "
            "tool_success=%d tool_failure=%d tool_duration_ms=%d llm_duration_ms=%d "
            "rounds=%d provider_error=%s",
            request_id,
            total_calls,
            ",".join(tool_names) or "none",
            success_count,
            failure_count,
            tool_duration_ms,
            llm_duration_ms,
            rounds_used,
            provider_error_name or "none",
        )

    if not final_text:
        raise MalformedModelResponseError("Order assistant failed to produce a final message.")

    structured_orders = recorder.get_structured_orders()
    tool_executions = recorder.executions
    handoff_data = build_handoff_payload(required=False)

    with transaction.atomic():
        AIMessage.objects.create(
            conversation=conversation,
            role=AIMessage.Role.USER,
            content=cleaned_message,
            request_id=request_id,
        )
        assistant_msg = AIMessage.objects.create(
            conversation=conversation,
            role=AIMessage.Role.ASSISTANT,
            content=final_text,
            sources=[],
            tool_executions=tool_executions,
            structured_data={"orders": structured_orders},
            request_id=request_id,
        )
        conversation.save(update_fields=["updated_at"])

    return {
        "conversation_id": str(conversation.id),
        "message_id": str(assistant_msg.id),
        "message": final_text,
        "sources": [],
        "tool_executions": tool_executions,
        "orders": structured_orders,
        "handoff": handoff_data,
        "fallback": {"orders_url": "/orders"},
    }
