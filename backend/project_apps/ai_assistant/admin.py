from django.contrib import admin

from project_apps.ai_assistant.models import (
    AIConversation,
    AIMessage,
    DocumentChunk,
    KnowledgeDocument,
)


@admin.register(KnowledgeDocument)
class KnowledgeDocumentAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "document_type",
        "category",
        "is_active",
        "processing_status",
        "version",
        "chunk_count",
        "updated_at",
    )
    list_filter = ("document_type", "category", "is_active", "processing_status")
    search_fields = ("title", "original_filename", "category")
    readonly_fields = ("id", "content_hash", "version", "chunk_count", "created_at", "updated_at")


@admin.register(DocumentChunk)
class DocumentChunkAdmin(admin.ModelAdmin):
    list_display = ("document", "version", "chunk_index", "section_identifier", "category", "created_at")
    list_filter = ("category", "version")
    search_fields = ("document__title", "section_identifier", "content")


@admin.register(AIConversation)
class AIConversationAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "assistant_type", "title", "created_at", "updated_at")
    list_filter = ("assistant_type",)
    search_fields = ("title", "user__email")


@admin.register(AIMessage)
class AIMessageAdmin(admin.ModelAdmin):
    list_display = ("id", "conversation", "role", "created_at")
    list_filter = ("role",)
