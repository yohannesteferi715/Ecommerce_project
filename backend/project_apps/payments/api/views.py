"""
Payment API Views
=================
DRF Endpoints for Payment Initialization, Verification, Status, and Webhook Receipt.
"""

from __future__ import annotations

import logging
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from project_apps.payments.api.serializers import (
    InitializePaymentSerializer,
    PaymentDetailSerializer,
)
from project_apps.payments.exceptions import (
    ChapaAPIError,
    ChapaConnectionError,
    ChapaVerificationMismatchError,
    OrderNotEligibleForPayment,
    PaymentConfigurationError,
    PaymentNotFoundError,
    PaymentValidationError,
    WebhookSignatureVerificationError,
)
from project_apps.payments.models import Payment
from project_apps.payments.services.payment_orchestrator import default_payment_orchestrator

logger = logging.getLogger(__name__)


class InitializePaymentView(APIView):
    """
    Initialize Chapa API v2 Hosted Checkout for an eligible order.
    POST /api/payments/initialize/
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = InitializePaymentSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        order_id = serializer.validated_data["order_id"]
        return_url = serializer.validated_data.get("return_url")
        idempotency_key = serializer.validated_data.get("idempotency_key") or request.headers.get("Idempotency-Key")

        try:
            payment = default_payment_orchestrator.initialize_order_payment(
                order_id=order_id,
                user=request.user,
                return_url=return_url,
                idempotency_key=idempotency_key,
            )
        except PaymentNotFoundError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        except OrderNotEligibleForPayment as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_409_CONFLICT)
        except PaymentValidationError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except PaymentConfigurationError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        except ChapaConnectionError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_504_GATEWAY_TIMEOUT)
        except ChapaAPIError as exc:
            return Response(
                {"detail": str(exc), "gateway_error": exc.data},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        return Response(
            {
                "success": True,
                "message": "Payment initialized successfully",
                "data": PaymentDetailSerializer(payment).data,
            },
            status=status.HTTP_201_CREATED,
        )


class VerifyPaymentView(APIView):
    """
    Verify payment status server-side directly with Chapa.
    GET /api/payments/<uuid:pk>/verify/
    POST /api/payments/<uuid:pk>/verify/
    """
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        return self._verify(request, pk)

    def post(self, request, pk):
        return self._verify(request, pk)

    def _verify(self, request, pk):
        try:
            payment = Payment.objects.select_related("order", "user").get(pk=pk)
        except Payment.DoesNotExist:
            return Response({"detail": "Payment not found."}, status=status.HTTP_404_NOT_FOUND)

        is_staff = getattr(request.user, "is_staff", False) or getattr(request.user, "is_superuser", False)
        if payment.user_id != request.user.id and not is_staff:
            return Response({"detail": "Access denied."}, status=status.HTTP_403_FORBIDDEN)

        try:
            updated_payment = default_payment_orchestrator.verify_and_sync_payment(payment)
        except ChapaVerificationMismatchError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_409_CONFLICT)
        except ChapaConnectionError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_504_GATEWAY_TIMEOUT)
        except ChapaAPIError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        return Response(
            {
                "success": True,
                "message": "Payment verified",
                "data": PaymentDetailSerializer(updated_payment).data,
            },
            status=status.HTTP_200_OK,
        )


class PaymentStatusView(APIView):
    """
    Retrieve stored payment and order status.
    GET /api/payments/<uuid:pk>/status/
    """
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        try:
            payment = Payment.objects.select_related("order", "user").get(pk=pk)
        except Payment.DoesNotExist:
            return Response({"detail": "Payment not found."}, status=status.HTTP_404_NOT_FOUND)

        is_staff = getattr(request.user, "is_staff", False) or getattr(request.user, "is_superuser", False)
        if payment.user_id != request.user.id and not is_staff:
            return Response({"detail": "Access denied."}, status=status.HTTP_403_FORBIDDEN)

        # If payment is pending and check_gateway query param is passed, verify
        if payment.status == Payment.Status.PENDING and request.query_params.get("verify") == "true":
            try:
                payment = default_payment_orchestrator.verify_and_sync_payment(payment)
            except Exception as exc:
                logger.warning("Auto-verification check failed for %s: %s", payment.merchant_reference, exc)

        return Response(
            {
                "success": True,
                "data": PaymentDetailSerializer(payment).data,
            },
            status=status.HTTP_200_OK,
        )


class PaymentByReferenceView(APIView):
    """
    Lookup payment status using merchant_reference (used by customer return flow).
    Supports merchant_reference and fallback lookup by chapa_reference.
    GET /api/payments/by-reference/<str:merchant_reference>/
    """
    permission_classes = [IsAuthenticated]

    def get(self, request, merchant_reference):
        payment = Payment.objects.select_related("order", "user").filter(
            merchant_reference=merchant_reference
        ).first()

        if not payment:
            payment = Payment.objects.select_related("order", "user").filter(
                chapa_reference=merchant_reference
            ).first()

        if not payment:
            return Response({"detail": "Payment not found."}, status=status.HTTP_404_NOT_FOUND)

        is_staff = getattr(request.user, "is_staff", False) or getattr(request.user, "is_superuser", False)
        if payment.user_id != request.user.id and not is_staff:
            return Response({"detail": "Access denied."}, status=status.HTTP_403_FORBIDDEN)

        # Trigger verify if pending
        if payment.status == Payment.Status.PENDING:
            try:
                payment = default_payment_orchestrator.verify_and_sync_payment(payment)
            except Exception as exc:
                logger.warning("Verification on return failed for %s: %s", merchant_reference, exc)

        return Response(
            {
                "success": True,
                "data": PaymentDetailSerializer(payment).data,
            },
            status=status.HTTP_200_OK,
        )


class ChapaWebhookView(APIView):
    """
    Chapa API v2 Webhook receiver.
    POST /api/payments/chapa/webhook/
    """
    permission_classes = [AllowAny]
    authentication_classes = []  # No session/JWT required, authenticated via HMAC signature

    def post(self, request):
        raw_body = request.body
        headers = request.headers

        try:
            success, message, payment = default_payment_orchestrator.process_webhook_delivery(
                raw_body=raw_body,
                headers=headers,
            )
        except WebhookSignatureVerificationError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_401_UNAUTHORIZED)
        except PaymentValidationError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as exc:
            logger.error("Internal error processing Chapa webhook: %s", exc)
            return Response(
                {"error": "Webhook processing failed."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response(
            {"message": message, "success": True},
            status=status.HTTP_200_OK,
        )
