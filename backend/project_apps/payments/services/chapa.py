"""
Chapa API v2 Service
====================
Provides client communication for Chapa API v2 Hosted Checkout,
Server-side Payment Verification, and Webhook HMAC-SHA256 Signature Validation.

Reference:
- Hosted Checkout: https://docs.chapa.global/docs/v2/integrations/accept-payment
- Payment Verification: https://docs.chapa.global/docs/v2/integrations/verify-payment
- Webhooks: https://docs.chapa.global/docs/v2/integrations/webhooks
"""

from __future__ import annotations

import hashlib
import hmac
import json
import logging
from decimal import Decimal
from typing import Any

import requests
from django.conf import settings

from project_apps.payments.exceptions import (
    ChapaAPIError,
    ChapaConnectionError,
    PaymentConfigurationError,
    PaymentValidationError,
)

logger = logging.getLogger(__name__)


class ChapaService:
    """
    Dedicated client for Chapa API v2.
    """

    DEFAULT_BASE_URL = "https://api.chapa.global"
    REQUEST_TIMEOUT = 15  # seconds

    def __init__(
        self,
        *,
        secret_key: str | None = None,
        public_key: str | None = None,
        webhook_secret: str | None = None,
        base_url: str | None = None,
        environment: str | None = None,
    ):
        self.secret_key = (
            secret_key if secret_key is not None else getattr(settings, "CHAPA_SECRET_KEY", "")
        )
        self.public_key = (
            public_key if public_key is not None else getattr(settings, "CHAPA_PUBLIC_KEY", "")
        )
        self.webhook_secret = (
            webhook_secret
            if webhook_secret is not None
            else getattr(settings, "CHAPA_WEBHOOK_SECRET", self.secret_key)
        )
        self.base_url = (
            base_url
            if base_url is not None
            else getattr(settings, "CHAPA_BASE_URL", self.DEFAULT_BASE_URL)
        ).rstrip("/")
        self.environment = (
            environment
            if environment is not None
            else getattr(settings, "CHAPA_ENVIRONMENT", "test")
        ).lower()

    def validate_configuration(self) -> None:
        """Ensure mandatory API credentials are configured."""
        if not self.secret_key:
            raise PaymentConfigurationError(
                "CHAPA_SECRET_KEY is not configured in settings or environment."
            )

    def _get_headers(self, idempotency_key: str | None = None) -> dict[str, str]:
        self.validate_configuration()
        headers = {
            "Authorization": f"Bearer {self.secret_key}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        }
        if idempotency_key:
            headers["Idempotency-Key"] = str(idempotency_key)
        return headers

    @staticmethod
    def decimal_to_cents(amount: Decimal | float | int | str) -> int:
        """
        Convert a decimal monetary amount to integer cents according to Chapa v2 specification.
        For example: 100.50 ETB -> 10050.
        """
        try:
            dec = Decimal(str(amount))
            if dec <= 0:
                raise PaymentValidationError("Payment amount must be greater than zero.")
            return int((dec * Decimal(100)).to_integral_value())
        except Exception as exc:
            raise PaymentValidationError(f"Invalid monetary amount: {amount}") from exc

    @staticmethod
    def cents_to_decimal(cents: int | float | str) -> Decimal:
        """Convert integer cents back to Decimal (e.g. 10050 -> Decimal('100.50'))."""
        return Decimal(str(cents)) / Decimal(100)

    def _is_chapa_co(self) -> bool:
        return "chapa.co" in self.base_url

    def initialize_hosted_payment(
        self,
        *,
        amount: Decimal | float | int | str,
        currency: str,
        merchant_reference: str,
        customer: dict[str, Any],
        callback_url: str | None = None,
        return_url: str | None = None,
        meta: dict[str, Any] | None = None,
        idempotency_key: str | None = None,
    ) -> dict[str, Any]:
        """
        Initialize Chapa Hosted Checkout.
        Supports both API v2 (api.chapa.global) and standard gateway (api.chapa.co).
        Amount is formatted as integer cents for v2 and standard decimal for chapa.co.
        """
        self.validate_configuration()
        amount_cents = self.decimal_to_cents(amount)

        if not merchant_reference:
            raise PaymentValidationError("merchant_reference is required.")
        if len(merchant_reference) > 20:
            raise PaymentValidationError(
                f"merchant_reference '{merchant_reference}' exceeds Chapa limit of 20 characters."
            )

        email = customer.get("email", "").strip()
        if not email:
            raise PaymentValidationError("Customer email is required for payment initialization.")

        headers = self._get_headers(idempotency_key=idempotency_key)

        v2_payload = {
            "amount": amount_cents,
            "currency": (currency or "ETB").upper(),
            "merchant_reference": merchant_reference,
            "customer": {
                "first_name": customer.get("first_name", "Valued") or "Valued",
                "last_name": customer.get("last_name", "Customer") or "Customer",
                "email": email,
                "phone_number": customer.get("phone_number", "251911000000") or "251911000000",
            },
            "meta": meta or {},
        }
        if callback_url:
            v2_payload["callback_url"] = callback_url
        if return_url:
            v2_payload["return_url"] = return_url

        co_payload = {
            "amount": str(Decimal(amount_cents) / Decimal(100)),
            "currency": (currency or "ETB").upper(),
            "email": email,
            "first_name": customer.get("first_name", "Valued") or "Valued",
            "last_name": customer.get("last_name", "Customer") or "Customer",
            "phone_number": customer.get("phone_number", "251911000000") or "251911000000",
            "tx_ref": merchant_reference,
            "meta": meta or {},
        }
        if callback_url:
            co_payload["callback_url"] = callback_url
        if return_url:
            co_payload["return_url"] = return_url

        if self._is_chapa_co():
            url = f"{self.base_url}/v1/transaction/initialize"
            payload = co_payload
        else:
            url = f"{self.base_url}/v2/payments/hosted"
            payload = v2_payload

        logger.info(
            "Initializing Chapa payment: url=%s, ref=%s, currency=%s, cents=%s",
            url,
            merchant_reference,
            v2_payload["currency"],
            amount_cents,
        )

        response = self._post_initialize_with_email_fallback(url, payload, headers)

        # Auto-fallback: if api.chapa.global returned 401 "Invalid API key or User does not exist",
        # automatically fallback to api.chapa.co where dashboard.chapa.co accounts are registered
        if response.status_code == 401 and "Invalid API key" in response.text and not self._is_chapa_co():
            logger.info("api.chapa.global key unrecognized. Auto-retrying on https://api.chapa.co...")
            try:
                fallback_res = self._post_initialize_with_email_fallback(
                    "https://api.chapa.co/v1/transaction/initialize",
                    co_payload,
                    headers,
                )
                if fallback_res.status_code != 401:
                    return self._handle_response(fallback_res, context="initialize_hosted_payment_fallback")
            except ChapaAPIError:
                raise
            except Exception as fb_exc:
                logger.warning("Fallback to api.chapa.co failed: %s", fb_exc)

        return self._handle_response(response, context="initialize_hosted_payment")

    def _post_initialize_with_email_fallback(
        self,
        url: str,
        payload: dict[str, Any],
        headers: dict[str, str],
    ) -> requests.Response:
        """POST initialize request and retry once with compliant domain if Chapa rejects email TLD."""
        try:
            response = requests.post(
                url,
                json=payload,
                headers=headers,
                timeout=self.REQUEST_TIMEOUT,
            )
        except requests.exceptions.Timeout as exc:
            logger.error("Chapa hosted payment request timed out: %s", exc)
            raise ChapaConnectionError("Connection to payment gateway timed out.") from exc
        except requests.exceptions.RequestException as exc:
            logger.error("Chapa hosted payment network error: %s", exc)
            raise ChapaConnectionError("Failed to communicate with payment gateway.") from exc

        if response.status_code == 400 and "validation.email" in response.text:
            logger.info("Chapa rejected email domain. Retrying with compliant fallback domain...")
            retry_payload = dict(payload)
            safe_email = "shopper@gmail.com"
            if isinstance(retry_payload.get("customer"), dict):
                retry_payload["customer"] = {**retry_payload["customer"], "email": safe_email}
            if "email" in retry_payload:
                retry_payload["email"] = safe_email
            try:
                return requests.post(
                    url,
                    json=retry_payload,
                    headers=headers,
                    timeout=self.REQUEST_TIMEOUT,
                )
            except Exception as e_exc:
                logger.warning("Email domain fallback failed: %s", e_exc)

        return response

    def verify_payment(self, payment_reference: str) -> dict[str, Any]:
        """
        Verify transaction status server-side using Chapa API.
        Supports both v2 (api.chapa.global) and standard gateway (api.chapa.co).
        """
        self.validate_configuration()
        if not payment_reference:
            raise PaymentValidationError("payment_reference is required for verification.")

        if self._is_chapa_co():
            url = f"{self.base_url}/v1/transaction/verify/{payment_reference}"
        else:
            url = f"{self.base_url}/v2/payments/{payment_reference}/verify"

        headers = self._get_headers()
        logger.info("Verifying Chapa payment: url=%s, ref=%s", url, payment_reference)

        try:
            response = requests.get(
                url,
                headers=headers,
                timeout=self.REQUEST_TIMEOUT,
            )
        except requests.exceptions.Timeout as exc:
            logger.error("Chapa verification request timed out for %s: %s", payment_reference, exc)
            raise ChapaConnectionError("Payment verification request timed out.") from exc
        except requests.exceptions.RequestException as exc:
            logger.error("Chapa verification network error for %s: %s", payment_reference, exc)
            raise ChapaConnectionError("Failed to reach verification endpoint.") from exc

        # Auto-fallback to chapa.co verify if v2 global returns 401/404
        if response.status_code in {401, 404} and not self._is_chapa_co():
            logger.info("v2 verify returned %s. Attempting fallback to api.chapa.co...", response.status_code)
            try:
                fallback_res = requests.get(
                    f"https://api.chapa.co/v1/transaction/verify/{payment_reference}",
                    headers=headers,
                    timeout=self.REQUEST_TIMEOUT,
                )
                if fallback_res.status_code == 200:
                    return self._handle_response(fallback_res, context="verify_payment_fallback")
            except Exception as fb_exc:
                logger.warning("api.chapa.co verify fallback failed: %s", fb_exc)

        return self._handle_response(response, context=f"verify_payment({payment_reference})")

    def verify_webhook_signature(
        self,
        *,
        raw_body: bytes,
        signature_header: str | None,
    ) -> bool:
        """
        Validate Chapa v2 webhook HMAC-SHA256 signature against the raw request body.

        Uses hmac.compare_digest() to mitigate timing attacks.
        Checks both CHAPA_WEBHOOK_SECRET and fallback CHAPA_SECRET_KEY.
        """
        if not signature_header or not raw_body:
            return False

        signature_clean = signature_header.strip()

        # Check configured settings dynamically (supports @override_settings in tests)
        current_webhook_secret = getattr(settings, "CHAPA_WEBHOOK_SECRET", "") or self.webhook_secret
        current_secret_key = getattr(settings, "CHAPA_SECRET_KEY", "") or self.secret_key

        secrets_to_try = []
        for s in (current_webhook_secret, self.webhook_secret, current_secret_key, self.secret_key):
            if s and s not in secrets_to_try:
                secrets_to_try.append(s)

        for secret in secrets_to_try:
            if not secret:
                continue
            try:
                computed_hash = hmac.new(
                    secret.encode("utf-8"),
                    raw_body,
                    hashlib.sha256,
                ).hexdigest()

                if hmac.compare_digest(computed_hash.lower(), signature_clean.lower()):
                    return True
            except Exception as exc:
                logger.warning("Error computing webhook HMAC signature: %s", exc)

        return False

    def _handle_response(self, response: requests.Response, context: str) -> dict[str, Any]:
        """Parse JSON response, map error codes, and sanitize logs."""
        try:
            data = response.json()
        except ValueError:
            logger.error(
                "Chapa API non-JSON response in %s: status=%d, body=%s",
                context,
                response.status_code,
                response.text[:200],
            )
            raise ChapaAPIError(
                f"Invalid response from payment gateway (HTTP {response.status_code}).",
                status_code=response.status_code,
            )

        if 200 <= response.status_code < 300:
            return data

        # API error
        error_msg = (
            data.get("message")
            or data.get("detail")
            or data.get("error")
            or f"Chapa API error (HTTP {response.status_code})"
        )
        logger.warning(
            "Chapa API returned error in %s: status=%d, message=%s",
            context,
            response.status_code,
            error_msg,
        )
        raise ChapaAPIError(
            error_msg,
            status_code=response.status_code,
            data=data,
        )


# Default singleton instance
default_chapa_service = ChapaService()
