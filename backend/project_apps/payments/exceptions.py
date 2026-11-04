"""
Payment exceptions
==================
Domain and gateway-level exceptions for payment processing and verification.
"""


class PaymentError(Exception):
    """Base class for all payment-related exceptions."""
    pass


class PaymentConfigurationError(PaymentError):
    """Raised when payment gateway credentials or settings are missing or invalid."""
    pass


class PaymentValidationError(PaymentError):
    """Raised when payment input data or parameters fail validation."""
    pass


class PaymentNotFoundError(PaymentError):
    """Raised when a payment record is not found."""
    pass


class OrderNotEligibleForPayment(PaymentError):
    """Raised when an order is already paid, cancelled, or otherwise ineligible."""
    pass


class ChapaAPIError(PaymentError):
    """
    Raised when Chapa API returns an error status code or error payload.
    Stores status_code and response data for debugging without exposing secrets.
    """

    def __init__(self, message: str, status_code: int = 500, data: dict = None):
        super().__init__(message)
        self.status_code = status_code
        self.data = data or {}


class ChapaConnectionError(PaymentError):
    """Raised when network, DNS, or socket connection to Chapa fails or times out."""
    pass


class ChapaVerificationMismatchError(PaymentError):
    """Raised when verified payment amount, currency, or references do not match expectations."""
    pass


class WebhookSignatureVerificationError(PaymentError):
    """Raised when an incoming webhook lacks a valid cryptographic HMAC signature."""
    pass


class DuplicateWebhookError(PaymentError):
    """Raised when a webhook delivery with the same raw payload hash has already been received."""
    pass
