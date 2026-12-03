"""DRF API Views for AI Knowledge Base Management, FAQ Assistant, Order Tracking Chat, and AI Search."""

from __future__ import annotations

import logging
import uuid

from django.conf import settings as dj_settings
from django.contrib.auth import get_user_model
from django.db import OperationalError, connection, transaction
from django.db.models import Count, OuterRef, Q, Subquery
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from project_apps.ai_assistant.api.serializers import (
    AIConversationDetailSerializer,
    AIConversationListSerializer,
    AISearchRequestSerializer,
    FAQChatRequestSerializer,
    KnowledgeDocumentCreateSerializer,
    KnowledgeDocumentDetailSerializer,
    KnowledgeDocumentListSerializer,
    KnowledgeDocumentUpdateSerializer,
    OrderChatRequestSerializer,
    UnifiedChatRequestSerializer,
)
from project_apps.ai_assistant.document_processing import (
    create_knowledge_document,
    update_knowledge_document,
)
from project_apps.ai_assistant.exceptions import (
    AIProviderError,
    AIProviderQuotaError,
    AIProviderTimeoutError,
    DocumentProcessingError,
    DocumentValidationError,
    DuplicateDocumentError,
    MalformedModelResponseError,
)
from project_apps.ai_assistant.handoff import build_handoff_payload, format_handoff_message
from project_apps.ai_assistant.models import AIConversation, AIMessage, KnowledgeDocument
from project_apps.ai_assistant.order_agent import handle_order_tracking_chat
from project_apps.ai_assistant.providers import is_valid_gemini_key_format, verify_gemini_connection
from project_apps.ai_assistant.rag_service import answer_faq_question
from project_apps.ai_assistant.search_agent import run_ai_product_search
from project_apps.ai_assistant.unified_agent import handle_unified_chat

logger = logging.getLogger(__name__)
_User = get_user_model()


def _resolve_chat_user(request):
    """
    Resolve authenticated user for AllowAny AI endpoints.
    If the short-lived (15m) access_token cookie was already evicted by the browser
    while a valid non-blacklisted refresh_token cookie exists, resolve the active user
    and return a fresh access_token string so signed-in customers never get treated as guests.
    """
    if request.user and request.user.is_authenticated:
        return request.user, None

    refresh_str = request.COOKIES.get("refresh_token")
    if not refresh_str:
        return None, None

    try:
        token = RefreshToken(refresh_str)
        token.check_blacklist()
        user_id = token.get("user_id")
        if not user_id:
            return None, None
        user = _User.objects.filter(pk=user_id, is_active=True).first()
        if not user:
            return None, None
        return user, str(token.access_token)
    except (TokenError, Exception):
        return None, None


def _attach_access_cookie(response: Response, access_token: str | None) -> Response:
    if access_token:
        response.set_cookie(
            key="access_token",
            value=access_token,
            httponly=True,
            secure=not dj_settings.DEBUG,
            samesite="Lax",
            max_age=60 * 15,
            path="/",
        )
    return response


def _ai_error_response(exc: Exception) -> Response:
    if isinstance(exc, AIProviderTimeoutError):
        return Response(
            {
                "detail": str(exc),
                "code": "ai_timeout",
                "handoff": build_handoff_payload(required=True, reason="service_timeout"),
            },
            status=status.HTTP_504_GATEWAY_TIMEOUT,
        )
    if isinstance(exc, AIProviderQuotaError):
        return Response(
            {
                "detail": str(exc),
                "code": "ai_quota_exceeded",
                "handoff": build_handoff_payload(required=True, reason="service_quota_exhausted"),
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    if isinstance(exc, MalformedModelResponseError):
        return Response(
            {
                "detail": "The AI assistant returned an unexpected response format. Please retry.",
                "code": "malformed_ai_response",
                "handoff": build_handoff_payload(required=True, reason="malformed_model_response"),
            },
            status=status.HTTP_502_BAD_GATEWAY,
        )
    return Response(
        {
            "detail": str(exc) or "Unable to complete AI request right now. Please try again later.",
            "code": "ai_provider_error",
            "handoff": build_handoff_payload(required=True, reason="service_unavailable"),
        },
        status=status.HTTP_503_SERVICE_UNAVAILABLE,
    )


class AdminKnowledgeDocumentListCreateView(APIView):
    """Admin-only listing, search, and ingestion for knowledge base documents."""

    permission_classes = [IsAdminUser]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        qs = KnowledgeDocument.objects.select_related("uploaded_by").all()

        category = request.query_params.get("category")
        if category:
            qs = qs.filter(category__iexact=category.strip())

        doc_type = request.query_params.get("document_type")
        if doc_type:
            qs = qs.filter(document_type=doc_type.strip())

        is_active = request.query_params.get("is_active")
        if is_active is not None and is_active != "":
            qs = qs.filter(is_active=is_active.lower() == "true")

        proc_status = request.query_params.get("processing_status")
        if proc_status:
            qs = qs.filter(processing_status=proc_status.strip())

        search = request.query_params.get("search")
        if search:
            term = search.strip()
            qs = qs.filter(
                Q(title__icontains=term)
                | Q(original_filename__icontains=term)
                | Q(category__icontains=term)
                | Q(raw_content__icontains=term)
            )

        serializer = KnowledgeDocumentListSerializer(qs, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = KnowledgeDocumentCreateSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        try:
            doc = create_knowledge_document(
                title=data["title"],
                category=data.get("category", "general"),
                document_type=data.get("document_type"),
                uploaded_file=data.get("file"),
                raw_content=data.get("raw_content", ""),
                is_active=data.get("is_active", True),
                uploaded_by=request.user,
            )
        except DocumentValidationError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except DuplicateDocumentError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_409_CONFLICT)
        except DocumentProcessingError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        return Response(
            KnowledgeDocumentDetailSerializer(doc).data,
            status=status.HTTP_201_CREATED,
        )


class AdminKnowledgeDocumentDetailView(APIView):
    """Admin-only view/inspect/update/delete for an individual knowledge document."""

    permission_classes = [IsAdminUser]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request, pk):
        doc = get_object_or_404(KnowledgeDocument.objects.select_related("uploaded_by"), pk=pk)
        return Response(KnowledgeDocumentDetailSerializer(doc).data, status=status.HTTP_200_OK)

    def put(self, request, pk):
        return self._update(request, pk)

    def patch(self, request, pk):
        return self._update(request, pk)

    def _update(self, request, pk):
        doc = get_object_or_404(KnowledgeDocument, pk=pk)
        serializer = KnowledgeDocumentUpdateSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        try:
            updated = update_knowledge_document(
                doc,
                title=data.get("title"),
                category=data.get("category"),
                raw_content=data["raw_content"] if "raw_content" in data else None,
                uploaded_file=data.get("file"),
                is_active=data["is_active"] if "is_active" in data else None,
            )
        except DocumentValidationError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except DuplicateDocumentError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_409_CONFLICT)
        except DocumentProcessingError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        return Response(KnowledgeDocumentDetailSerializer(updated).data, status=status.HTTP_200_OK)

    def delete(self, request, pk):
        doc = get_object_or_404(KnowledgeDocument, pk=pk)
        doc.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminKnowledgeDocumentToggleActiveView(APIView):
    """Admin-only endpoint to activate or deactivate a knowledge base document."""

    permission_classes = [IsAdminUser]

    def post(self, request, pk):
        doc = get_object_or_404(KnowledgeDocument, pk=pk)
        if "is_active" in request.data:
            raw_val = request.data["is_active"]
            if isinstance(raw_val, bool):
                doc.is_active = raw_val
            elif isinstance(raw_val, str):
                doc.is_active = raw_val.lower() == "true"
            else:
                doc.is_active = bool(raw_val)
        else:
            doc.is_active = not doc.is_active
        doc.save(update_fields=["is_active", "updated_at"])
        return Response(KnowledgeDocumentListSerializer(doc).data, status=status.HTTP_200_OK)


class FAQChatAPIView(APIView):
    """Authenticated customer endpoint for RAG-powered FAQ and store policy Q&A."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai_chat"

    def post(self, request):
        serializer = FAQChatRequestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        conv_id = str(data["conversation_id"]) if data.get("conversation_id") else None
        chat_user, fresh_access_token = _resolve_chat_user(request)
        try:
            result = answer_faq_question(
                user=chat_user or request.user,
                message=data["message"],
                conversation_id=conv_id,
                category=data.get("category") or None,
                document_type=data.get("document_type") or None,
            )
        except PermissionError:
            return Response(
                {"detail": "Conversation not found."},
                status=status.HTTP_404_NOT_FOUND,
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except AIProviderError as exc:
            return _ai_error_response(exc)

        return _attach_access_cookie(Response(result, status=status.HTTP_200_OK), fresh_access_token)


class OrderTrackingChatAPIView(APIView):
    """
    POST /api/ai/orders/chat/
    Authenticated customer endpoint for AI order tracking via LangChain tool calling.
    """

    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai_chat"

    def post(self, request):
        serializer = OrderChatRequestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        conv_id = str(data["conversation_id"]) if data.get("conversation_id") else None
        try:
            result = handle_order_tracking_chat(
                user=request.user,
                message=data["message"],
                conversation_id=conv_id,
            )
        except PermissionError:
            return Response(
                {"detail": "Conversation not found."},
                status=status.HTTP_404_NOT_FOUND,
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except AIProviderError as exc:
            resp = _ai_error_response(exc)
            resp.data["fallback"] = {
                "orders_url": "/orders",
                "message": "You can also view all your orders directly on the My Orders page.",
            }
            return resp

        return Response(result, status=status.HTTP_200_OK)


def _fast_delete_user_conversations(user_id: int, conv_id=None) -> int:
    """
    Delete conversation(s) and their messages owned strictly by `user_id` in one
    PostgreSQL atomic CTE round-trip (relying on deferrable FK constraints),
    avoiding multi-step ORM cascade queries over remote Neon.
    """
    conv_table = AIConversation._meta.db_table
    msg_table = AIMessage._meta.db_table

    with transaction.atomic():
        with connection.cursor() as cursor:
            if conv_id is not None:
                try:
                    normalized_id = str(uuid.UUID(str(conv_id)))
                except (ValueError, TypeError):
                    return 0
                cursor.execute(
                    f"""
                    WITH target AS (
                        SELECT id FROM {conv_table} WHERE user_id = %s AND id = %s
                    ),
                    del_msgs AS (
                        DELETE FROM {msg_table} WHERE conversation_id IN (SELECT id FROM target)
                    ),
                    del_convs AS (
                        DELETE FROM {conv_table} WHERE id IN (SELECT id FROM target)
                        RETURNING id
                    )
                    SELECT COUNT(*) FROM del_convs;
                    """,
                    [user_id, normalized_id],
                )
            else:
                cursor.execute(
                    f"""
                    WITH target AS (
                        SELECT id FROM {conv_table} WHERE user_id = %s
                    ),
                    del_msgs AS (
                        DELETE FROM {msg_table} WHERE conversation_id IN (SELECT id FROM target)
                    ),
                    del_convs AS (
                        DELETE FROM {conv_table} WHERE id IN (SELECT id FROM target)
                        RETURNING id
                    )
                    SELECT COUNT(*) FROM del_convs;
                    """,
                    [user_id],
                )
            row = cursor.fetchone()
            return int(row[0]) if row else 0


class ConversationListView(APIView):
    """List authenticated customer's persisted AI conversations."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        def _fetch():
            latest_msg_subquery = Subquery(
                AIMessage.objects.filter(conversation=OuterRef("pk"))
                .order_by("-created_at")
                .values("content")[:1]
            )
            qs = AIConversation.objects.filter(user=request.user).annotate(
                message_count=Count("messages"),
                last_message_text=latest_msg_subquery,
            )
            assistant_type = request.query_params.get("assistant_type")
            if assistant_type:
                qs = qs.filter(assistant_type=assistant_type.strip())
            return AIConversationListSerializer(list(qs[:30]), many=True).data

        try:
            payload = _fetch()
        except OperationalError:
            connection.close()
            payload = _fetch()

        return Response(payload, status=status.HTTP_200_OK)

    def delete(self, request):
        """Delete all persisted conversations belonging strictly to request.user."""
        deleted_count = _fast_delete_user_conversations(request.user.id)
        return Response({"deleted": deleted_count}, status=status.HTTP_200_OK)


class ConversationDetailView(APIView):
    """Retrieve or delete a conversation strictly owned by request.user."""

    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        try:
            normalized_id = uuid.UUID(str(pk))
        except (ValueError, TypeError):
            return Response({"detail": "Conversation not found."}, status=status.HTTP_404_NOT_FOUND)

        def _fetch():
            return (
                AIConversation.objects.filter(pk=normalized_id, user=request.user)
                .prefetch_related("messages")
                .first()
            )

        try:
            conv = _fetch()
        except OperationalError:
            connection.close()
            conv = _fetch()

        if not conv:
            return Response({"detail": "Conversation not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(AIConversationDetailSerializer(conv).data, status=status.HTTP_200_OK)

    def delete(self, request, pk):
        deleted_count = _fast_delete_user_conversations(request.user.id, conv_id=pk)
        if deleted_count == 0:
            return Response({"detail": "Conversation not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(status=status.HTTP_204_NO_CONTENT)


class AISearchAPIView(APIView):
    """
    POST /api/ai-search/
    Gemini-powered natural-language product search delegating to existing catalog service
    with backend-enforced human handoff state.
    """

    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai_search"

    def post(self, request):
        serializer = AISearchRequestSerializer(data=request.data)
        if not serializer.is_valid():
            handoff = build_handoff_payload(required=True, reason="invalid_search_query")
            return Response(
                {
                    "message": format_handoff_message(
                        "Please enter a product search description so I can look through our catalog."
                    ),
                    "products": [],
                    "handoff": handoff,
                    "errors": serializer.errors,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            result = run_ai_product_search(
                message=serializer.validated_data["message"],
                request=request,
            )
        except ValueError as exc:
            return Response(
                {
                    "message": str(exc),
                    "products": [],
                    "handoff": build_handoff_payload(required=True, reason="invalid_search_query"),
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(result, status=status.HTTP_200_OK)


class UnifiedAssistantChatAPIView(APIView):
    """
    POST /api/ai/chat/
    Unified customer AI assistant exposing FAQ RAG, customer-scoped Order Tracking,
    and AI Product Search as independent LangChain tools through one interface.
    """

    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai_chat"

    def post(self, request):
        serializer = UnifiedChatRequestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        conv_id = str(data["conversation_id"]) if data.get("conversation_id") else None
        chat_user, fresh_access_token = _resolve_chat_user(request)
        try:
            result = handle_unified_chat(
                user=chat_user,
                message=data["message"],
                conversation_id=conv_id,
                request=request,
            )
        except PermissionError:
            return Response(
                {"detail": "Conversation not found."},
                status=status.HTTP_404_NOT_FOUND,
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except AIProviderError as exc:
            return _ai_error_response(exc)

        return _attach_access_cookie(Response(result, status=status.HTTP_200_OK), fresh_access_token)


class AIHealthCheckAPIView(APIView):
    """
    GET /api/ai/health/
    Returns safe configuration/status flags (no secrets). Admins may append ?verify=true
    to execute a live Gemini ping.
    """

    permission_classes = [AllowAny]

    def get(self, request):
        from django.conf import settings as dj_settings

        api_key = (getattr(dj_settings, "GEMINI_API_KEY", "") or "").strip().strip('"').strip("'")
        ready_docs = KnowledgeDocument.objects.filter(
            is_active=True,
            processing_status=KnowledgeDocument.ProcessingStatus.READY,
        ).count()
        payload = {
            "configured": bool(api_key),
            "key_format_valid": is_valid_gemini_key_format(api_key),
            "llm_model": getattr(dj_settings, "GEMINI_LLM_MODEL", "gemini-3.5-flash-lite"),
            "embedding_model": getattr(dj_settings, "GEMINI_EMBEDDING_MODEL", "gemini-embedding-2"),
            "ready_documents_count": ready_docs,
        }
        if request.query_params.get("verify") == "true" and request.user.is_staff:
            payload.update(verify_gemini_connection())
        return Response(payload, status=status.HTTP_200_OK)
