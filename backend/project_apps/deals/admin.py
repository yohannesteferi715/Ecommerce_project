from django.contrib import admin
from project_apps.deals.models import Deal, DealItem


class DealItemInline(admin.TabularInline):
    model = DealItem
    extra = 1
    raw_id_fields = ["variant"]


@admin.register(Deal)
class DealAdmin(admin.ModelAdmin):
    list_display = ["name", "status", "dynamic_status", "start_date", "end_date", "is_featured", "created_at"]
    list_filter = ["status", "is_featured", "start_date", "end_date"]
    search_fields = ["name", "description"]
    inlines = [DealItemInline]


@admin.register(DealItem)
class DealItemAdmin(admin.ModelAdmin):
    list_display = ["deal", "variant", "deal_price", "quantity_limit", "quantity_sold", "remaining_quantity", "is_sold_out"]
    list_filter = ["deal__status"]
    search_fields = ["deal__name", "variant__sku", "variant__product__name"]
    raw_id_fields = ["deal", "variant"]
