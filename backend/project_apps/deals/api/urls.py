from django.urls import path

from project_apps.deals.api.views import (
    DealListView,
    FeaturedDealListView,
    DealDetailView,
    DealItemListView,
    AdminDealListCreateView,
    AdminDealDetailView,
    AdminDealCancelView,
    AdminDealItemCreateView,
    AdminDealItemDetailView,
)

app_name = "deals"

urlpatterns = [
    # Public endpoints
    path("", DealListView.as_view(), name="deal-list"),
    path("featured/", FeaturedDealListView.as_view(), name="featured-deal-list"),
    path("<int:pk>/", DealDetailView.as_view(), name="deal-detail"),
    path("<int:pk>/items/", DealItemListView.as_view(), name="deal-item-list"),

    # Admin endpoints accessible under /api/deals/admin/
    path("admin/", AdminDealListCreateView.as_view(), name="admin-deal-list-create"),
    path("admin/<int:pk>/", AdminDealDetailView.as_view(), name="admin-deal-detail"),
    path("admin/<int:pk>/cancel/", AdminDealCancelView.as_view(), name="admin-deal-cancel"),
    path("admin/<int:pk>/items/", AdminDealItemCreateView.as_view(), name="admin-deal-item-create"),
    path("admin/<int:pk>/items/<int:item_id>/", AdminDealItemDetailView.as_view(), name="admin-deal-item-detail"),
]
