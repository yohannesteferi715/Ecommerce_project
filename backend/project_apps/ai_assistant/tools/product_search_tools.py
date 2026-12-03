"""
LangChain Product Search Tool Adapter
=====================================
Wraps `project_apps.products.services.search_products_catalog` (which delegates
directly to the existing `ProductListAPIView` queryset & filter backends) so the
Gemini agent can search products cleanly without writing custom SQL or duplicating logic.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Literal

from langchain_core.tools import StructuredTool
from pydantic import BaseModel, ConfigDict, Field


class ProductSearchInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    search: str | None = Field(
        default=None,
        max_length=120,
        description="Search keywords matching product name, description, category name, or SKU.",
    )
    category: str | None = Field(
        default=None,
        max_length=100,
        description="Category slug or category name (e.g. 'electronics', 'footwear', 'traditional-wear').",
    )
    min_price: float | None = Field(
        default=None,
        ge=0,
        description="Minimum product price threshold in Ethiopian Birr (ETB).",
    )
    max_price: float | None = Field(
        default=None,
        ge=0,
        description="Maximum product price threshold in Ethiopian Birr (ETB).",
    )
    attribute: str | None = Field(
        default=None,
        max_length=100,
        description="Attribute value filter such as color or size (e.g. 'black', 'large').",
    )
    on_sale: bool | None = Field(
        default=None,
        description="Set true to return only currently discounted products.",
    )
    in_stock: bool | None = Field(
        default=None,
        description="Set true to return only products with stock > 0.",
    )
    tags: str | None = Field(
        default=None,
        max_length=100,
        description="Tag ID or tag filter if applicable.",
    )
    ordering: Literal[
        "-created_at",
        "created_at",
        "-views_count",
        "views_count",
        "-sales_count",
        "sales_count",
    ] | None = Field(
        default=None,
        description="Optional sort order supported by catalog API.",
    )
    limit: int = Field(
        default=8,
        ge=1,
        le=20,
        description="Maximum number of matching products to return.",
    )


@dataclass
class ProductSearchRecorder:
    products: list[dict[str, Any]] = field(default_factory=list)
    tool_called: bool = False
    tool_failed: bool = False
    error_message: str | None = None

    def record_results(self, items: list[dict[str, Any]]) -> None:
        self.tool_called = True
        seen_ids = {p.get("id") for p in self.products}
        for item in items:
            pid = item.get("id")
            if pid not in seen_ids:
                seen_ids.add(pid)
                self.products.append(item)


def _resolve_category_param(category_raw: str | None) -> str | None:
    """Resolve friendly category names cleanly to existing active Category slug when possible."""
    if not category_raw or not str(category_raw).strip():
        return None
    cleaned = str(category_raw).strip()
    if cleaned.isdigit():
        return cleaned

    from project_apps.products.models import Category

    matched = (
        Category.objects.filter(is_active=True, slug__iexact=cleaned).first()
        or Category.objects.filter(is_active=True, name__iexact=cleaned).first()
    )
    return matched.slug if matched else cleaned


def build_product_search_tool(
    *,
    request=None,
    recorder: ProductSearchRecorder | None = None,
) -> StructuredTool:
    from project_apps.products.services import search_products_catalog

    active_recorder = recorder if recorder is not None else ProductSearchRecorder()

    def run_product_search(
        search: str | None = None,
        category: str | None = None,
        min_price: float | None = None,
        max_price: float | None = None,
        attribute: str | None = None,
        on_sale: bool | None = None,
        in_stock: bool | None = None,
        tags: str | None = None,
        ordering: str | None = None,
        limit: int = 8,
    ) -> dict[str, Any]:
        try:
            resolved_category = _resolve_category_param(category)
            # If category string didn't resolve to a real Category slug, avoid forcing empty None-category
            # unless it was numeric; fall back gracefully into search keywords if needed.
            effective_category = resolved_category
            effective_search = search
            if resolved_category and not resolved_category.isdigit():
                from project_apps.products.models import Category

                if not Category.objects.filter(is_active=True, slug=resolved_category).exists():
                    effective_category = None
                    effective_search = " ".join(
                        part for part in [search or "", str(category).strip()] if part
                    ).strip()

            results = search_products_catalog(
                search=effective_search,
                category=effective_category,
                min_price=min_price,
                max_price=max_price,
                attribute=attribute,
                on_sale=on_sale,
                in_stock=in_stock,
                tags=tags,
                ordering=ordering,
                limit=limit,
                request=request,
            )
            active_recorder.record_results(results)
            return {
                "count": len(results),
                "currency": "ETB",
                "products": results,
            }
        except Exception:
            active_recorder.tool_called = True
            active_recorder.tool_failed = True
            active_recorder.error_message = "Product search service failed."
            return {
                "count": 0,
                "products": [],
                "error": "Unable to complete catalog search right now.",
            }

    return StructuredTool.from_function(
        func=run_product_search,
        name="product_search",
        description=(
            "Search YoShop's active product catalog using existing catalog filters: "
            "keywords (search), category slug/name, min_price, max_price, attribute (e.g. color/size), "
            "on_sale, in_stock, tags, ordering, and limit."
        ),
        args_schema=ProductSearchInput,
    )
