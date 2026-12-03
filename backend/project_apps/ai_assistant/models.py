"""
AI Assistant Models
===================
KnowledgeDocument  — Uploaded policy/FAQ sources managed by administrators
DocumentChunk      — Cleaned text chunks with pgvector embeddings for semantic search
AIConversation     — Customer-scoped persistent chat sessions
AIMessage          — Customer/assistant messages, verified source citations, tool logs
"""

from __future__ import annotations

import uuid

from django.conf import settings
from django.db import models
from pgvector.django import HnswIndex, VectorField


def get_embedding_dimensions() -> int:
    return int(getattr(settings, "GEMINI_EMBEDDING_DIMENSION", 768) or 768)


class KnowledgeDocument(models.Model):
    class DocumentType(models.TextChoices):
        PDF = "pdf", "PDF Document"
        TXT = "txt", "Plain Text"
        MARKDOWN = "markdown", "Markdown"
        MANUAL_FAQ = "manual_faq", "Manual FAQ Entry"

    class ProcessingStatus(models.TextChoices):
        PENDING = "pending", "Pending"
        PROCESSING = "processing", "Processing"
        READY = "ready", "Ready"
        FAILED = "failed", "Failed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=255)
    document_type = models.CharField(
        max_length=20,
        choices=DocumentType.choices,
        default=DocumentType.MANUAL_FAQ,
        db_index=True,
    )
    category = models.CharField(max_length=100, default="general", db_index=True)
    original_filename = models.CharField(max_length=255, blank=True, default="")
    source_file = models.FileField(
        upload_to="ai_knowledge_base/",
        null=True,
        blank=True,
    )
    raw_content = models.TextField(blank=True, default="")
    content_hash = models.CharField(max_length=64, blank=True, default="", db_index=True)
    version = models.PositiveIntegerField(default=1)
    is_active = models.BooleanField(default=True, db_index=True)
    processing_status = models.CharField(
        max_length=20,
        choices=ProcessingStatus.choices,
        default=ProcessingStatus.PENDING,
        db_index=True,
    )
    processing_error = models.TextField(blank=True, default="")
    chunk_count = models.PositiveIntegerField(default=0)
    metadata = models.JSONField(default=dict, blank=True)
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="uploaded_kb_documents",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at", "-created_at"]
        indexes = [
            models.Index(fields=["is_active", "processing_status"]),
            models.Index(fields=["category", "is_active"]),
        ]

    def __str__(self) -> str:
        return f"{self.title} ({self.document_type}, v{self.version}, {self.processing_status})"


class DocumentChunk(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    document = models.ForeignKey(
        KnowledgeDocument,
        on_delete=models.CASCADE,
        related_name="chunks",
    )
    version = models.PositiveIntegerField(default=1)
    chunk_index = models.PositiveIntegerField()
    section_identifier = models.CharField(max_length=160, blank=True, default="")
    content = models.TextField()
    content_hash = models.CharField(max_length=64, db_index=True)
    category = models.CharField(max_length=100, default="general", db_index=True)
    metadata = models.JSONField(default=dict, blank=True)
    embedding = VectorField(dimensions=get_embedding_dimensions())
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["document_id", "chunk_index"]
        constraints = [
            models.UniqueConstraint(
                fields=["document", "version", "chunk_index"],
                name="ai_unique_doc_version_chunk",
            ),
        ]
        indexes = [
            HnswIndex(
                name="ai_docchunk_embedding_hnsw_idx",
                fields=["embedding"],
                m=16,
                ef_construction=64,
                opclasses=["vector_cosine_ops"],
            ),
            models.Index(fields=["document", "version"]),
        ]

    def __str__(self) -> str:
        return f"{self.document.title} [{self.section_identifier or f'chunk-{self.chunk_index}'}]"


class AIConversation(models.Model):
    class AssistantType(models.TextChoices):
        FAQ = "faq", "FAQ & Policy Assistant"
        ORDERS = "orders", "Order Tracking Assistant"
        SEARCH = "search", "AI Product Search"
        GENERAL = "general", "General Assistant"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="ai_conversations",
    )
    assistant_type = models.CharField(
        max_length=20,
        choices=AssistantType.choices,
        default=AssistantType.GENERAL,
        db_index=True,
    )
    title = models.CharField(max_length=255, blank=True, default="New conversation")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]
        indexes = [
            models.Index(fields=["user", "-updated_at"]),
            models.Index(fields=["user", "assistant_type"]),
        ]

    def __str__(self) -> str:
        return f"AIConversation({self.id}, user={self.user_id}, type={self.assistant_type})"


class AIMessage(models.Model):
    class Role(models.TextChoices):
        USER = "user", "User"
        ASSISTANT = "assistant", "Assistant"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    conversation = models.ForeignKey(
        AIConversation,
        on_delete=models.CASCADE,
        related_name="messages",
    )
    role = models.CharField(max_length=20, choices=Role.choices)
    content = models.TextField()
    sources = models.JSONField(default=list, blank=True)
    tool_executions = models.JSONField(default=list, blank=True)
    structured_data = models.JSONField(default=dict, blank=True)
    handoff = models.JSONField(null=True, blank=True)
    request_id = models.CharField(max_length=64, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]
        indexes = [
            models.Index(fields=["conversation", "created_at"]),
        ]

    def __str__(self) -> str:
        return f"AIMessage({self.role}, conv={self.conversation_id})"
