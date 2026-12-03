"""Serializers for Admin Knowledge Base Management, FAQ/Order Chat, and AI Product Search."""

from __future__ import annotations

from rest_framework import serializers

from project_apps.ai_assistant.models import (
    AIConversation,
    AIMessage,
    DocumentChunk,
    KnowledgeDocument,
)


class DocumentChunkSerializer(serializers.ModelSerializer):
    class Meta:
        model = DocumentChunk
        fields = [
            "id",
            "version",
            "chunk_index",
            "section_identifier",
            "content",
            "category",
            "metadata",
            "created_at",
        ]
        read_only_fields = fields


class KnowledgeDocumentListSerializer(serializers.ModelSerializer):
    document_id = serializers.UUIDField(source="id", read_only=True)
    uploaded_by_email = serializers.CharField(source="uploaded_by.email", read_only=True, default=None)

    class Meta:
        model = KnowledgeDocument
        fields = [
            "id",
            "document_id",
            "title",
            "document_type",
            "category",
            "original_filename",
            "version",
            "is_active",
            "processing_status",
            "processing_error",
            "chunk_count",
            "uploaded_by_email",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class KnowledgeDocumentDetailSerializer(KnowledgeDocumentListSerializer):
    chunks = serializers.SerializerMethodField()

    class Meta(KnowledgeDocumentListSerializer.Meta):
        fields = KnowledgeDocumentListSerializer.Meta.fields + [
            "raw_content",
            "content_hash",
            "metadata",
            "chunks",
        ]
        read_only_fields = fields

    def get_chunks(self, obj) -> list[dict]:
        chunks = obj.chunks.filter(version=obj.version).order_by("chunk_index")[:50]
        return DocumentChunkSerializer(chunks, many=True).data


class KnowledgeDocumentCreateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=255)
    category = serializers.CharField(max_length=100, required=False, default="general")
    document_type = serializers.ChoiceField(
        choices=KnowledgeDocument.DocumentType.choices,
        required=False,
        allow_null=True,
    )
    file = serializers.FileField(required=False, allow_null=True)
    raw_content = serializers.CharField(required=False, allow_blank=True, default="")
    is_active = serializers.BooleanField(required=False, default=True)


class KnowledgeDocumentUpdateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=255, required=False)
    category = serializers.CharField(max_length=100, required=False)
    file = serializers.FileField(required=False, allow_null=True)
    raw_content = serializers.CharField(required=False, allow_blank=True)
    is_active = serializers.BooleanField(required=False)


class FAQChatRequestSerializer(serializers.Serializer):
    message = serializers.CharField(max_length=2000)
    conversation_id = serializers.UUIDField(required=False, allow_null=True)
    category = serializers.CharField(max_length=100, required=False, allow_blank=True, allow_null=True)
    document_type = serializers.ChoiceField(
        choices=KnowledgeDocument.DocumentType.choices,
        required=False,
        allow_null=True,
    )

    def validate_message(self, value: str) -> str:
        cleaned = (value or "").strip()
        if not cleaned:
            raise serializers.ValidationError("Message cannot be blank.")
        return cleaned


class OrderChatRequestSerializer(serializers.Serializer):
    message = serializers.CharField(max_length=2000)
    conversation_id = serializers.UUIDField(required=False, allow_null=True)

    def validate_message(self, value: str) -> str:
        cleaned = (value or "").strip()
        if not cleaned:
            raise serializers.ValidationError("Message cannot be blank.")
        return cleaned


class UnifiedChatRequestSerializer(serializers.Serializer):
    message = serializers.CharField(max_length=2000)
    conversation_id = serializers.UUIDField(required=False, allow_null=True)

    def validate_message(self, value: str) -> str:
        cleaned = (value or "").strip()
        if not cleaned:
            raise serializers.ValidationError("Message cannot be blank.")
        return cleaned


class AISearchRequestSerializer(serializers.Serializer):
    message = serializers.CharField(max_length=1000)

    def validate_message(self, value: str) -> str:
        cleaned = (value or "").strip()
        if not cleaned:
            raise serializers.ValidationError("Search message cannot be blank.")
        return cleaned


class AIMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = AIMessage
        fields = [
            "id",
            "role",
            "content",
            "sources",
            "tool_executions",
            "structured_data",
            "handoff",
            "created_at",
        ]
        read_only_fields = fields


class AIConversationListSerializer(serializers.ModelSerializer):
    last_message_preview = serializers.SerializerMethodField()
    message_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = AIConversation
        fields = [
            "id",
            "assistant_type",
            "title",
            "message_count",
            "last_message_preview",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_last_message_preview(self, obj) -> str:
        annotated = getattr(obj, "last_message_text", None)
        if annotated is not None:
            return str(annotated)[:120]
        prefetched = getattr(obj, "_prefetched_messages", None)
        if prefetched:
            return prefetched[-1].content[:120]
        last = obj.messages.order_by("-created_at").first()
        return last.content[:120] if last else ""


class AIConversationDetailSerializer(serializers.ModelSerializer):
    messages = AIMessageSerializer(many=True, read_only=True)

    class Meta:
        model = AIConversation
        fields = [
            "id",
            "assistant_type",
            "title",
            "messages",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields
