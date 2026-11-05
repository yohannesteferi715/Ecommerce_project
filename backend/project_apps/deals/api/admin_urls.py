from django.urls import path

from project_apps.deals.api.views import (
    AdminDealListCreateView,
    AdminDealDetailView,
    AdminDealCancelView,
    AdminDealItemCreateView,
    AdminDealItemDetailView,
)

app_name = "admin-deals"

urlpatterns = [
    path("", AdminDealListCreateView.as_view(), name="admin-deal-list-create"),
    path("<int:pk>/", AdminDealDetailView.as_view(), name="admin-deal-detail"),
    path("<int:pk>/cancel/", AdminDealCancelView.as_view(), name="admin-deal-cancel"),
    path("<int:pk>/items/", AdminDealItemCreateView.as_view(), name="admin-deal-item-create"),
    path("<int:pk>/items/<int:item_id>/", AdminDealItemDetailView.as_view(), name="admin-deal-item-detail"),
]
