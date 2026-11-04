from django.urls import path

from project_apps.payments.api.views import (
    ChapaWebhookView,
    InitializePaymentView,
    PaymentByReferenceView,
    PaymentStatusView,
    VerifyPaymentView,
)

app_name = "payments"

urlpatterns = [
    path("initialize/", InitializePaymentView.as_view(), name="initialize"),
    path("<uuid:pk>/verify/", VerifyPaymentView.as_view(), name="verify"),
    path("<uuid:pk>/status/", PaymentStatusView.as_view(), name="status"),
    path(
        "by-reference/<str:merchant_reference>/",
        PaymentByReferenceView.as_view(),
        name="by_reference",
    ),
    path("chapa/webhook/", ChapaWebhookView.as_view(), name="chapa_webhook"),
]
