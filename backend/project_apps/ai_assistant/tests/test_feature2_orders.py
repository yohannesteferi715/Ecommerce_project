"""Feature 2 Tests: Order Tracking LangChain Tools, Security/IDOR Prevention, Multi-Round Agent & API."""

from __future__ import annotations

from datetime import date, timedelta
from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import override_settings
from langchain_core.messages import AIMessage as LcAIMessage
from rest_framework import status
from rest_framework.test import APITestCase

from project_apps.ai_assistant.exceptions import (
    AIProviderTimeoutError,
    MalformedModelResponseError,
)
from project_apps.ai_assistant.models import AIConversation
from project_apps.ai_assistant.order_agent import handle_order_tracking_chat
from project_apps.ai_assistant.tests.helpers import ScriptedChatModel
from project_apps.ai_assistant.tools.order_tools import build_customer_order_tools
from project_apps.orders.models import Order, OrderItem

User = get_user_model()

SAMPLE_ADDR = {
    "full_name": "Abebe Bikila",
    "line1": "Bole Street 12",
    "city": "Addis Ababa",
    "postal_code": "1000",
    "country": "ET",
    "phone": "+251911223344",
}


def _create_order(
    *,
    user,
    order_number: str,
    status_val: str = Order.Status.CONFIRMED,
    payment_status: str = Order.PaymentStatus.PAID,
    fulfillment_status: str = Order.FulfillmentStatus.UNFULFILLED,
    total: str = "1500.00",
    tracking_number: str = "",
    carrier_name: str = "",
    tracking_url: str = "",
    estimated_delivery_date: date | None = None,
) -> Order:
    order = Order.objects.create(
        user=user,
        status=status_val,
        payment_status=payment_status,
        fulfillment_status=fulfillment_status,
        subtotal=Decimal(total),
        shipping_fee=Decimal("0.00"),
        discount_amount=Decimal("0.00"),
        tax_amount=Decimal("0.00"),
        total=Decimal(total),
        shipping_address=SAMPLE_ADDR,
        tracking_number=tracking_number,
        carrier_name=carrier_name,
        tracking_url=tracking_url,
        estimated_delivery_date=estimated_delivery_date,
    )
    # Override auto-generated order_number for readable assertions
    Order.objects.filter(pk=order.pk).update(order_number=order_number)
    order.refresh_from_db()
    OrderItem.objects.create(
        order=order,
        product_name="Ethiopian Yirgacheffe Coffee",
        sku=f"SKU-{order_number}",
        unit_price=Decimal(total),
        quantity=1,
        line_total=Decimal(total),
    )
    return order


@override_settings(
    GEMINI_API_KEY="test-key-never-real",
    AI_MAX_TOOL_ROUNDS=3,
    SUPPORT_CONTACT_PHONES=["+251 911 000 000"],
    SUPPORT_CONTACT_EMAILS=["support@yoshop.et"],
)
class Feature2OrderTrackingTests(APITestCase):
    def setUp(self):
        self.alice = User.objects.create_user(
            email="alice@yoshop.test",
            password="StrongPass!123",
            full_name="Alice Customer",
        )
        self.bob = User.objects.create_user(
            email="bob@yoshop.test",
            password="StrongPass!123",
            full_name="Bob Customer",
        )

        self.alice_shipped = _create_order(
            user=self.alice,
            order_number="ORD-1025",
            status_val=Order.Status.PROCESSING,
            fulfillment_status=Order.FulfillmentStatus.SHIPPED,
            tracking_number="ETH-TRK-9988",
            carrier_name="EthioPost Express",
            tracking_url="https://track.ethiopost.example/ETH-TRK-9988",
            estimated_delivery_date=date.today() + timedelta(days=2),
        )
        self.alice_pending = _create_order(
            user=self.alice,
            order_number="ORD-1026",
            status_val=Order.Status.PENDING,
            payment_status=Order.PaymentStatus.UNPAID,
            fulfillment_status=Order.FulfillmentStatus.UNFULFILLED,
        )
        self.alice_completed = _create_order(
            user=self.alice,
            order_number="ORD-1020",
            status_val=Order.Status.COMPLETED,
            fulfillment_status=Order.FulfillmentStatus.DELIVERED,
        )
        self.bob_order = _create_order(
            user=self.bob,
            order_number="ORD-9999",
            status_val=Order.Status.PROCESSING,
            fulfillment_status=Order.FulfillmentStatus.SHIPPED,
            tracking_number="SECRET-BOB-TRACKING",
            carrier_name="DHL",
            tracking_url="https://dhl.example/SECRET-BOB-TRACKING",
        )

    def test_all_five_tools_and_cross_customer_idor_protection(self):
        alice_tools = {t.name: t for t in build_customer_order_tools(self.alice)}
        self.assertEqual(
            set(alice_tools.keys()),
            {
                "get_order_details",
                "get_order_status",
                "get_latest_orders",
                "get_tracking_information",
                "get_pending_orders",
            },
        )
        # Ensure NO tool schema permits passing user_id
        for tool in alice_tools.values():
            self.assertNotIn("user_id", tool.args_schema.model_fields)

        # 1. Existing own order details
        d_res = alice_tools["get_order_details"].invoke({"order_id": "#1025"})
        self.assertTrue(d_res["found"])
        self.assertEqual(d_res["order_id"], "ORD-1025")
        self.assertEqual(d_res["tracking_number"], "ETH-TRK-9988")

        # 2. Order status
        s_res = alice_tools["get_order_status"].invoke({"order_id": "ORD-1025"})
        self.assertTrue(s_res["found"])
        self.assertEqual(s_res["shipping_status"], "shipped")

        # 3. Latest orders
        l_res = alice_tools["get_latest_orders"].invoke({"limit": 2})
        self.assertTrue(l_res["found"])
        self.assertEqual(l_res["count"], 2)
        returned_ids = {o["order_id"] for o in l_res["orders"]}
        self.assertNotIn("ORD-9999", returned_ids)

        # 4. Tracking available vs missing tracking (never fabricated!)
        t_shipped = alice_tools["get_tracking_information"].invoke({"order_id": "ORD-1025"})
        self.assertTrue(t_shipped["found"])
        self.assertTrue(t_shipped["tracking_available"])
        self.assertEqual(t_shipped["tracking_url"], "https://track.ethiopost.example/ETH-TRK-9988")

        t_pending = alice_tools["get_tracking_information"].invoke({"order_id": "ORD-1026"})
        self.assertTrue(t_pending["found"])
        self.assertFalse(t_pending["tracking_available"])
        self.assertIsNone(t_pending["tracking_number"])
        self.assertIsNone(t_pending["tracking_url"])
        self.assertIn("not been shipped", t_pending["shipping_message"].lower())

        # 5. Pending orders exclude completed/cancelled
        p_res = alice_tools["get_pending_orders"].invoke({"limit": 10})
        self.assertTrue(p_res["found"])
        pending_ids = {o["order_id"] for o in p_res["orders"]}
        self.assertIn("ORD-1025", pending_ids)
        self.assertIn("ORD-1026", pending_ids)
        self.assertNotIn("ORD-1020", pending_ids)
        self.assertNotIn("ORD-9999", pending_ids)

        # 6. Cross-customer order access attempts strictly denied
        for order_ref in ("ORD-9999", str(self.bob_order.id), "9999", "ORD-DOES-NOT-EXIST"):
            for tool_name in ("get_order_details", "get_order_status", "get_tracking_information"):
                cross_res = alice_tools[tool_name].invoke({"order_id": order_ref})
                self.assertFalse(cross_res["found"])
                self.assertNotIn("SECRET-BOB-TRACKING", str(cross_res))

        # 7. Tool argument schema rejects unknown/forbidden fields such as user_id
        with self.assertRaises(Exception):
            alice_tools["get_order_details"].args_schema(order_id="ORD-1025", user_id=self.bob.id)

    def test_multi_tool_agent_and_followup_conversation(self):
        llm = ScriptedChatModel([
            # Turn 1, Round 1: fetch latest 2 orders
            LcAIMessage(
                content="",
                tool_calls=[{"name": "get_latest_orders", "args": {"limit": 2}, "id": "call_1"}],
            ),
            # Turn 1, Round 2: fetch tracking info for both returned orders
            LcAIMessage(
                content="",
                tool_calls=[
                    {"name": "get_tracking_information", "args": {"order_id": "ORD-1025"}, "id": "call_2"},
                    {"name": "get_tracking_information", "args": {"order_id": "ORD-1026"}, "id": "call_3"},
                ],
            ),
            # Turn 1 final answer
            LcAIMessage(content="Here are your latest orders: ORD-1025 is shipped with EthioPost Express (ETH-TRK-9988), and ORD-1026 has not shipped yet."),
            # Turn 2 follow-up: asks "When will ORD-1025 arrive?"
            LcAIMessage(
                content="",
                tool_calls=[{"name": "get_order_details", "args": {"order_id": "ORD-1025"}, "id": "call_4"}],
            ),
            LcAIMessage(content="Order ORD-1025 is estimated to arrive in 2 days."),
        ])

        res1 = handle_order_tracking_chat(
            user=self.alice,
            message="Show me my latest two orders and their tracking info",
            llm_client=llm,
        )
        self.assertEqual(len(res1["tool_executions"]), 3)
        self.assertGreaterEqual(len(res1["orders"]), 2)
        self.assertEqual(res1["sources"], [])
        conv_id = res1["conversation_id"]

        res2 = handle_order_tracking_chat(
            user=self.alice,
            message="When will ORD-1025 arrive?",
            conversation_id=conv_id,
            llm_client=llm,
        )
        self.assertEqual(res2["conversation_id"], conv_id)
        self.assertEqual(len(res2["tool_executions"]), 1)
        self.assertEqual(res2["tool_executions"][0]["tool_name"], "get_order_details")

    def test_max_tool_rounds_exceeded_stops_safely(self):
        infinite_tool_loop_llm = ScriptedChatModel([
            LcAIMessage(content="", tool_calls=[{"name": "get_latest_orders", "args": {"limit": 1}, "id": f"c{i}"}])
            for i in range(6)
        ])
        res = handle_order_tracking_chat(
            user=self.alice,
            message="Keep checking my orders forever",
            llm_client=infinite_tool_loop_llm,
        )
        # Bounded at AI_MAX_TOOL_ROUNDS=3
        self.assertEqual(len(res["tool_executions"]), 3)
        self.assertTrue(res["message"])

    def test_malformed_model_response_and_timeout_handling(self):
        self.client.force_authenticate(user=self.alice)

        with patch(
            "project_apps.ai_assistant.order_agent.get_chat_model",
            return_value=ScriptedChatModel([LcAIMessage(content="   ")]),
        ):
            res_malformed = self.client.post(
                "/api/ai/orders/chat/",
                {"message": "Where is my order?"},
                format="json",
            )
            self.assertEqual(res_malformed.status_code, status.HTTP_502_BAD_GATEWAY)
            self.assertEqual(res_malformed.data["fallback"]["orders_url"], "/orders")

        with patch(
            "project_apps.ai_assistant.order_agent.get_chat_model",
            return_value=ScriptedChatModel([AIProviderTimeoutError("Timeout connecting to Gemini")]),
        ):
            res_timeout = self.client.post(
                "/api/ai/orders/chat/",
                {"message": "Check order ORD-1025"},
                format="json",
            )
            self.assertEqual(res_timeout.status_code, status.HTTP_504_GATEWAY_TIMEOUT)
            self.assertEqual(res_timeout.data["fallback"]["orders_url"], "/orders")

    def test_orders_chat_api_auth_validation_and_safe_logging(self):
        # Unauthenticated rejected
        res_unauth = self.client.post(
            "/api/ai/orders/chat/",
            {"message": "Where is my order?"},
            format="json",
        )
        self.assertEqual(res_unauth.status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=self.alice)
        # Blank message rejected
        res_blank = self.client.post(
            "/api/ai/orders/chat/",
            {"message": "   "},
            format="json",
        )
        self.assertEqual(res_blank.status_code, status.HTTP_400_BAD_REQUEST)

        # Customer passes spoofed user_id in request body; must remain ignored
        llm = ScriptedChatModel([
            LcAIMessage(content="", tool_calls=[{"name": "get_order_details", "args": {"order_id": "ORD-9999"}, "id": "x1"}]),
            LcAIMessage(content="I couldn't find order ORD-9999 under your account."),
        ])
        with (
            patch("project_apps.ai_assistant.order_agent.get_chat_model", return_value=llm),
            self.assertLogs("project_apps.ai_assistant", level="INFO") as log_ctx,
        ):
            res = self.client.post(
                "/api/ai/orders/chat/",
                {"message": "Show order ORD-9999", "user_id": self.bob.id},
                format="json",
            )
            self.assertEqual(res.status_code, status.HTTP_200_OK)
            self.assertEqual(res.data["orders"], [])
            combined_logs = "\n".join(log_ctx.output)
            self.assertIn("order_agent_metrics", combined_logs)
            self.assertNotIn("alice@yoshop.test", combined_logs)
            self.assertNotIn("Bole Street 12", combined_logs)
            self.assertNotIn("test-key-never-real", combined_logs)

        # Conversation ownership across customers on /api/ai/orders/chat/
        conv = AIConversation.objects.filter(user=self.alice).first()
        self.client.force_authenticate(user=self.bob)
        res_hijack = self.client.post(
            "/api/ai/orders/chat/",
            {"message": "Check order ORD-1025", "conversation_id": str(conv.id)},
            format="json",
        )
        self.assertEqual(res_hijack.status_code, status.HTTP_404_NOT_FOUND)
