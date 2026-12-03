"""
LangChain Order Tracking Tools
==============================
Thin, schema-validated LangChain StructuredTool adapters wrapping
`project_apps.orders.services`. The authenticated Django user is bound securely
from request context inside `build_customer_order_tools(user)` and is NEVER
present in any tool input schema or overridable by the LLM.
"""

from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Any

from langchain_core.tools import StructuredTool
from pydantic import BaseModel, ConfigDict, Field, field_validator

from project_apps.orders.exceptions import OrderError, OrderNotFound
from project_apps.orders.services import (
    get_customer_latest_orders,
    get_customer_order_details,
    get_customer_order_status,
    get_customer_pending_orders,
    get_customer_tracking_information,
)

TOOL_PROGRESS_LABELS = {
    "get_order_details": "Checking order details...",
    "get_order_status": "Checking order status...",
    "get_latest_orders": "Checking your orders...",
    "get_tracking_information": "Retrieving tracking information...",
    "get_pending_orders": "Checking pending orders...",
}


class OrderIdentifierInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    order_id: str = Field(
        ...,
        min_length=1,
        max_length=64,
        description="The customer's order number (e.g. 'ORD-20261108-1A2B3C4D' or '1025') or order UUID.",
    )

    @field_validator("order_id")
    @classmethod
    def clean_order_id(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("order_id cannot be blank.")
        return cleaned


class LatestOrdersInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    limit: int = Field(
        default=5,
        ge=1,
        le=10,
        description="Maximum number of recent orders to return (1 to 10).",
    )


class PendingOrdersInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    limit: int = Field(
        default=10,
        ge=1,
        le=20,
        description="Maximum number of pending/in-progress orders to return (1 to 20).",
    )


@dataclass
class OrderToolExecutionRecorder:
    """Captures sanitized tool telemetry and verified structured order payloads per request."""

    executions: list[dict[str, Any]] = field(default_factory=list)
    orders_by_uuid: dict[str, dict[str, Any]] = field(default_factory=dict)

    def _merge_order_card(self, card: dict[str, Any]) -> None:
        uuid_key = str(card.get("order_uuid") or card.get("order_id") or "")
        if not uuid_key:
            return
        existing = self.orders_by_uuid.get(uuid_key, {})
        merged = {**existing}
        for k, v in card.items():
            if v is not None or k not in merged:
                merged[k] = v
        self.orders_by_uuid[uuid_key] = merged

    def record(
        self,
        *,
        tool_name: str,
        args: dict[str, Any],
        status: str,
        duration_ms: int,
        summary: str,
        payload: dict[str, Any] | None = None,
    ) -> None:
        safe_args = {
            str(k): str(v)[:80]
            for k, v in (args or {}).items()
            if k in ("order_id", "limit")
        }
        self.executions.append(
            {
                "tool_name": tool_name,
                "label": TOOL_PROGRESS_LABELS.get(tool_name, "Checking your orders..."),
                "arguments": safe_args,
                "status": status,
                "duration_ms": duration_ms,
                "summary": summary[:200],
            }
        )
        if status == "success" and isinstance(payload, dict):
            if "orders" in payload and isinstance(payload["orders"], list):
                for item in payload["orders"]:
                    if isinstance(item, dict):
                        self._merge_order_card(item)
            elif payload.get("order_id") or payload.get("order_uuid"):
                self._merge_order_card(payload)

    def get_structured_orders(self) -> list[dict[str, Any]]:
        return list(self.orders_by_uuid.values())


def build_customer_order_tools(
    user,
    recorder: OrderToolExecutionRecorder | None = None,
) -> list[StructuredTool]:
    """
    Create the 5 customer-scoped LangChain order tracking tools bound to `user`.
    Every invocation strictly queries orders belonging to `user` via Django services.
    """
    active_recorder = recorder if recorder is not None else OrderToolExecutionRecorder()

    def _execute_safe(tool_name: str, args: dict[str, Any], fn) -> dict[str, Any]:
        t0 = time.monotonic()
        try:
            result = fn()
            duration_ms = int((time.monotonic() - t0) * 1000)
            summary = result.get("shipping_message") or (
                f"Retrieved {result['count']} order(s)."
                if "count" in result
                else f"Retrieved data for order {result.get('order_id', '')}."
            )
            active_recorder.record(
                tool_name=tool_name,
                args=args,
                status="success",
                duration_ms=duration_ms,
                summary=summary,
                payload=result,
            )
            return {"found": True, **result}
        except OrderNotFound as exc:
            duration_ms = int((time.monotonic() - t0) * 1000)
            msg = str(exc) or "No matching order was found for your account."
            active_recorder.record(
                tool_name=tool_name,
                args=args,
                status="not_found",
                duration_ms=duration_ms,
                summary=msg,
            )
            return {"found": False, "error": msg}
        except OrderError as exc:
            duration_ms = int((time.monotonic() - t0) * 1000)
            msg = str(exc) or "Unable to retrieve that order."
            active_recorder.record(
                tool_name=tool_name,
                args=args,
                status="error",
                duration_ms=duration_ms,
                summary=msg,
            )
            return {"found": False, "error": msg}
        except Exception:
            duration_ms = int((time.monotonic() - t0) * 1000)
            msg = "Temporary error while retrieving order data."
            active_recorder.record(
                tool_name=tool_name,
                args=args,
                status="error",
                duration_ms=duration_ms,
                summary=msg,
            )
            return {"found": False, "error": msg}

    def run_get_order_details(order_id: str) -> dict[str, Any]:
        return _execute_safe(
            "get_order_details",
            {"order_id": order_id},
            lambda: get_customer_order_details(order_id=order_id, user=user),
        )

    def run_get_order_status(order_id: str) -> dict[str, Any]:
        return _execute_safe(
            "get_order_status",
            {"order_id": order_id},
            lambda: get_customer_order_status(order_id=order_id, user=user),
        )

    def run_get_latest_orders(limit: int = 5) -> dict[str, Any]:
        return _execute_safe(
            "get_latest_orders",
            {"limit": limit},
            lambda: get_customer_latest_orders(user=user, limit=limit),
        )

    def run_get_tracking_information(order_id: str) -> dict[str, Any]:
        return _execute_safe(
            "get_tracking_information",
            {"order_id": order_id},
            lambda: get_customer_tracking_information(order_id=order_id, user=user),
        )

    def run_get_pending_orders(limit: int = 10) -> dict[str, Any]:
        return _execute_safe(
            "get_pending_orders",
            {"limit": limit},
            lambda: get_customer_pending_orders(user=user, limit=limit),
        )

    return [
        StructuredTool.from_function(
            func=run_get_order_details,
            name="get_order_details",
            description=(
                "Retrieve full details (order date, order status, total amount, payment status, "
                "shipping status, estimated delivery date, tracking number if available, items) "
                "for one specific order belonging to the authenticated customer."
            ),
            args_schema=OrderIdentifierInput,
        ),
        StructuredTool.from_function(
            func=run_get_order_status,
            name="get_order_status",
            description=(
                "Retrieve current order status, payment status, shipping/fulfillment status, "
                "and last updated timestamp for a specific order belonging to the customer."
            ),
            args_schema=OrderIdentifierInput,
        ),
        StructuredTool.from_function(
            func=run_get_latest_orders,
            name="get_latest_orders",
            description=(
                "Retrieve the authenticated customer's most recent orders with order ID, date, "
                "status, total amount, and estimated delivery date."
            ),
            args_schema=LatestOrdersInput,
        ),
        StructuredTool.from_function(
            func=run_get_tracking_information,
            name="get_tracking_information",
            description=(
                "Retrieve shipping and carrier tracking details (tracking number, carrier name, "
                "shipping status, estimated delivery date, and verified tracking URL when available) "
                "for a specific customer order."
            ),
            args_schema=OrderIdentifierInput,
        ),
        StructuredTool.from_function(
            func=run_get_pending_orders,
            name="get_pending_orders",
            description=(
                "Retrieve the customer's active/pending orders that have not yet reached a "
                "completed or cancelled state."
            ),
            args_schema=PendingOrdersInput,
        ),
    ]
