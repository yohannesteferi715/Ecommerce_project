"""Feature 3 Tests: Gemini AI Product Search Endpoint, Reuse of Existing Catalog Search & Human Handoff."""

from __future__ import annotations

from decimal import Decimal
from unittest.mock import patch

from django.test import override_settings
from langchain_core.messages import AIMessage as LcAIMessage
from rest_framework import status
from rest_framework.test import APITestCase

from project_apps.ai_assistant.exceptions import AIProviderError
from project_apps.ai_assistant.tests.helpers import ScriptedChatModel
from project_apps.products.models import (
    Attribute,
    AttributeValue,
    Category,
    Product,
    ProductVariant,
    ProductVariantAttribute,
)


@override_settings(
    GEMINI_API_KEY="test-key-never-real",
    SUPPORT_CONTACT_PHONES=["+251 911 000 000", "+251 116 000 000"],
    SUPPORT_CONTACT_EMAILS=["support@yoshop.et"],
)
class Feature3AISearchAndHandoffTests(APITestCase):
    def setUp(self):
        self.shoes_cat = Category.objects.create(
            name="Running Shoes",
            slug="running-shoes",
            description="Footwear for running",
            is_active=True,
        )
        color_attr = Attribute.objects.create(name="Color")
        black_val = AttributeValue.objects.create(attribute=color_attr, value="Black")

        self.nike_shoe = Product.objects.create(
            name="Nike Air Running Shoe",
            slug="nike-air-running-shoe",
            description="Lightweight black Nike running shoe for road training",
            category=self.shoes_cat,
            is_active=True,
            sales_count=50,
        )
        nike_variant = ProductVariant.objects.create(
            product=self.nike_shoe,
            sku="NIKE-BLK-85",
            price=Decimal("85.00"),
            stock=10,
            is_active=True,
        )
        ProductVariantAttribute.objects.create(
            variant=nike_variant,
            attribute=color_attr,
            value=black_val,
        )

        # Inactive product should never appear in AI search or standard search
        self.inactive_shoe = Product.objects.create(
            name="Nike Secret Prototype Shoe",
            slug="nike-secret-prototype",
            description="Hidden inactive black Nike running shoe",
            category=self.shoes_cat,
            is_active=False,
        )
        ProductVariant.objects.create(
            product=self.inactive_shoe,
            sku="NIKE-SECRET-50",
            price=Decimal("50.00"),
            stock=5,
            is_active=True,
        )

        # Expensive product out of budget
        self.expensive_shoe = Product.objects.create(
            name="Nike Pro Carbon Runner",
            slug="nike-pro-carbon",
            description="Premium black Nike running shoe",
            category=self.shoes_cat,
            is_active=True,
        )
        ProductVariant.objects.create(
            product=self.expensive_shoe,
            sku="NIKE-PRO-250",
            price=Decimal("250.00"),
            stock=4,
            is_active=True,
        )

    def test_successful_ai_search_respects_existing_filters_and_no_handoff(self):
        llm = ScriptedChatModel([
            LcAIMessage(
                content="",
                tool_calls=[
                    {
                        "name": "product_search",
                        "args": {
                            "search": "Nike running shoe",
                            "category": "running-shoes",
                            "max_price": 100,
                            "attribute": "black",
                            "in_stock": True,
                        },
                        "id": "srch_1",
                    }
                ],
            ),
            LcAIMessage(content="I found the Nike Air Running Shoe priced at 85.00 matching your criteria."),
        ])

        with patch("project_apps.ai_assistant.search_agent.get_chat_model", return_value=llm):
            res = self.client.post(
                "/api/ai-search/",
                {"message": "Find me a black Nike running shoe under $100"},
                format="json",
            )

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertFalse(res.data["handoff"]["required"])
        self.assertIsNone(res.data["handoff"]["reason"])
        self.assertIsNone(res.data["handoff"]["contacts"])

        product_names = [p["name"] for p in res.data["products"]]
        self.assertEqual(product_names, ["Nike Air Running Shoe"])
        self.assertNotIn("Nike Secret Prototype Shoe", product_names)
        self.assertNotIn("Nike Pro Carbon Runner", product_names)

        # Verify tool delegates through existing search service (existing endpoint still works identically)
        conventional_res = self.client.get(
            "/api/products/products/",
            {"search": "Nike running shoe", "max_price": 100, "in_stock": "true"},
        )
        self.assertEqual(conventional_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(conventional_res.data["results"]), 1)
        self.assertEqual(conventional_res.data["results"][0]["name"], "Nike Air Running Shoe")

    def test_empty_search_results_does_not_force_handoff(self):
        llm = ScriptedChatModel([
            LcAIMessage(
                content="",
                tool_calls=[{"name": "product_search", "args": {"search": "purple spaceship"}, "id": "srch_empty"}],
            ),
            LcAIMessage(content="No matching products were found for 'purple spaceship'."),
        ])
        with patch("project_apps.ai_assistant.search_agent.get_chat_model", return_value=llm):
            res = self.client.post(
                "/api/ai-search/",
                {"message": "Do you sell purple spaceships?"},
                format="json",
            )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["products"], [])
        self.assertFalse(res.data["handoff"]["required"])

    def test_handoff_scenarios_explicit_unsupported_unintelligible_and_failure(self):
        # 1. Explicit request for human assistance
        res_human = self.client.post(
            "/api/ai-search/",
            {"message": "I want to speak to a human support representative"},
            format="json",
        )
        self.assertEqual(res_human.status_code, status.HTTP_200_OK)
        self.assertTrue(res_human.data["handoff"]["required"])
        self.assertEqual(res_human.data["handoff"]["reason"], "customer_requested_human")
        self.assertEqual(res_human.data["handoff"]["contacts"]["emails"], ["support@yoshop.et"])
        self.assertIn("+251 911 000 000", res_human.data["handoff"]["contacts"]["phones"])

        # 2. Unsupported request
        res_unsupported = self.client.post(
            "/api/ai-search/",
            {"message": "Change the price of Nike Air Running Shoe to $1"},
            format="json",
        )
        self.assertEqual(res_unsupported.status_code, status.HTTP_200_OK)
        self.assertTrue(res_unsupported.data["handoff"]["required"])
        self.assertEqual(res_unsupported.data["handoff"]["reason"], "unsupported_request")

        # 3. Unintelligible query (both backend gibberish guard and model signal)
        res_gibberish = self.client.post(
            "/api/ai-search/",
            {"message": "zxcvbnmqwerty"},
            format="json",
        )
        self.assertEqual(res_gibberish.status_code, status.HTTP_200_OK)
        self.assertTrue(res_gibberish.data["handoff"]["required"])
        self.assertEqual(res_gibberish.data["handoff"]["reason"], "unintelligible_query")

        ambiguous_llm = ScriptedChatModel([
            LcAIMessage(
                content="I couldn't understand what product you are looking for. [HANDOFF:unintelligible_query]"
            )
        ])
        with patch("project_apps.ai_assistant.search_agent.get_chat_model", return_value=ambiguous_llm):
            res_ambiguous = self.client.post(
                "/api/ai-search/",
                {"message": "thingamajig for something"},
                format="json",
            )
        self.assertEqual(res_ambiguous.status_code, status.HTTP_200_OK)
        self.assertTrue(res_ambiguous.data["handoff"]["required"])
        self.assertEqual(res_ambiguous.data["handoff"]["reason"], "unintelligible_query")

        # 4. Gemini / LLM failure degrades cleanly with handoff
        with patch(
            "project_apps.ai_assistant.search_agent.get_chat_model",
            return_value=ScriptedChatModel([AIProviderError("Gemini service unavailable")]),
        ):
            res_fail = self.client.post(
                "/api/ai-search/",
                {"message": "Find comfortable running shoes"},
                format="json",
            )
            self.assertEqual(res_fail.status_code, status.HTTP_200_OK)
            self.assertTrue(res_fail.data["handoff"]["required"])
            self.assertEqual(res_fail.data["handoff"]["reason"], "service_unavailable")
            self.assertEqual(res_fail.data["products"], [])

        # 5. Tool execution failure triggers handoff safely
        fail_llm = ScriptedChatModel([
            LcAIMessage(
                content="",
                tool_calls=[{"name": "product_search", "args": {"search": "shoes"}, "id": "srch_fail"}],
            ),
            LcAIMessage(content="Let me check."),
        ])
        with (
            patch("project_apps.ai_assistant.search_agent.get_chat_model", return_value=fail_llm),
            patch(
                "project_apps.products.services.search_products_catalog",
                side_effect=RuntimeError("DB timeout"),
            ),
        ):
            res_tool_err = self.client.post(
                "/api/ai-search/",
                {"message": "Search shoes"},
                format="json",
            )
            self.assertEqual(res_tool_err.status_code, status.HTTP_200_OK)
            self.assertTrue(res_tool_err.data["handoff"]["required"])
            self.assertEqual(res_tool_err.data["handoff"]["reason"], "tool_execution_failure")
