from django.urls import path

from project_apps.orders.api.views import (
    OrderArchiveView,
    OrderCancelView,
    OrderDetailView,
    OrderInvoiceDownloadView,
    OrderListView,
    OrderReorderView,
    OrderRestoreView,
    OrderReturnRequestView,
    OrderStatusTransitionView,
    OrderSummaryStatsView,
)

app_name = "orders"

urlpatterns = [
    path("", OrderListView.as_view(), name="order-list"),
    path("summary/", OrderSummaryStatsView.as_view(), name="order-summary"),
    path("<uuid:pk>/", OrderDetailView.as_view(), name="order-detail"),
    path("<uuid:pk>/cancel/", OrderCancelView.as_view(), name="order-cancel"),
    path("<uuid:pk>/archive/", OrderArchiveView.as_view(), name="order-archive"),
    path("<uuid:pk>/restore/", OrderRestoreView.as_view(), name="order-restore"),
    path("<uuid:pk>/invoice/", OrderInvoiceDownloadView.as_view(), name="order-invoice"),
    path("<uuid:pk>/reorder/", OrderReorderView.as_view(), name="order-reorder"),
    path("<uuid:pk>/return/", OrderReturnRequestView.as_view(), name="order-return"),
    path("<uuid:pk>/transition/", OrderStatusTransitionView.as_view(), name="order-transition"),
]
