from django.urls import path

from project_apps.ai_assistant.api.views import (
    AIHealthCheckAPIView,
    AdminKnowledgeDocumentDetailView,
    AdminKnowledgeDocumentListCreateView,
    AdminKnowledgeDocumentToggleActiveView,
    ConversationDetailView,
    ConversationListView,
    FAQChatAPIView,
    OrderTrackingChatAPIView,
    UnifiedAssistantChatAPIView,
)

app_name = "ai_assistant"

urlpatterns = [
    # Unified Customer Assistant + Health Check
    path("chat/", UnifiedAssistantChatAPIView.as_view(), name="unified-chat"),
    path("health/", AIHealthCheckAPIView.as_view(), name="ai-health"),
    # Admin Knowledge Base Management
    path("admin/documents/", AdminKnowledgeDocumentListCreateView.as_view(), name="admin-kb-list-create"),
    path("admin/documents/<uuid:pk>/", AdminKnowledgeDocumentDetailView.as_view(), name="admin-kb-detail"),
    path(
        "admin/documents/<uuid:pk>/toggle-active/",
        AdminKnowledgeDocumentToggleActiveView.as_view(),
        name="admin-kb-toggle-active",
    ),
    # Customer FAQ & Policy RAG Chat
    path("faq/chat/", FAQChatAPIView.as_view(), name="faq-chat"),
    # Customer Order Tracking Chat (PDF Feature 2 exact endpoint)
    path("orders/chat/", OrderTrackingChatAPIView.as_view(), name="orders-chat"),
    # Customer Conversation Persistence & History
    path("conversations/", ConversationListView.as_view(), name="conversation-list"),
    path("conversations/<uuid:pk>/", ConversationDetailView.as_view(), name="conversation-detail"),
]
