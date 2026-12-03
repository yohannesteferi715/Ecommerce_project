"""
Order service layer
===================
Checkout, cancellation, inventory adjustment, status transitions, and
the Payments integration boundary live here. Views stay thin.

Inventory strategy (B)
----------------------
Deduct ProductVariant.stock inside the checkout transaction after
locking variant rows in primary-key order. Cancellation restores stock
once, guarded by Order.inventory_restored. Reservations are not used,
so stock is never reserved and deducted for the same purchase.

PostgreSQL row-level locks (SELECT FOR UPDATE) are the concurrency
mechanism. Tests that exercise races use TransactionTestCase.

Payments
--------
checkout_cart does not mark an order paid and does not call a provider.
record_verified_payment_result is the only intended entry point for a
future Payments app after it has verified a provider event.
"""

from __future__ import annotations

import hashlib
import json
from decimal import Decimal

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils import timezone

from project_apps.cart.models import Cart, CartItem
from project_apps.orders.exceptions import (
    CartNotEligible,
    CheckoutInProgress,
    EmptyCart,
    IdempotencyConflict,
    InsufficientStock,
    InvalidAddress,
    InvalidQuantity,
    InvalidTransition,
    OrderAlreadyCancelled,
    OrderError,
    OrderNotCancellable,
    OrderNotFound,
    OrderPricingError,
    PaymentResultError,
    ProductUnavailable,
)
from project_apps.orders.models import (
    CheckoutIdempotencyRecord,
    Order,
    OrderItem,
    OrderReturnRequest,
    generate_order_number,
)
from project_apps.orders.pricing import (
    ZERO,
    calculate_line_total,
    calculate_order_totals,
    get_effective_unit_price,
)
from project_apps.products.models import ProductVariant

ORDER_NUMBER_ATTEMPTS = 8

ALLOWED_ORDER_TRANSITIONS: dict[str, set[str]] = {
    Order.Status.PENDING: {Order.Status.CONFIRMED, Order.Status.CANCELLED},
    Order.Status.CONFIRMED: {Order.Status.PROCESSING, Order.Status.CANCELLED},
    Order.Status.PROCESSING: {Order.Status.COMPLETED},
    Order.Status.COMPLETED: set(),
    Order.Status.CANCELLED: set(),
}

ALLOWED_FULFILLMENT_TRANSITIONS: dict[str, set[str]] = {
    Order.FulfillmentStatus.UNFULFILLED: {Order.FulfillmentStatus.PROCESSING},
    Order.FulfillmentStatus.PROCESSING: {Order.FulfillmentStatus.SHIPPED},
    Order.FulfillmentStatus.SHIPPED: {Order.FulfillmentStatus.DELIVERED},
    Order.FulfillmentStatus.DELIVERED: set(),
}

REQUIRED_ADDRESS_FIELDS = ("full_name", "line1", "city", "postal_code", "country")
OPTIONAL_ADDRESS_FIELDS = ("line2", "state", "phone")
ADDRESS_MAX_LENGTH = 255


def canonicalize_shipping_address(address: dict) -> dict[str, str]:
    """Validate and return a stable, stored address snapshot."""
    if not isinstance(address, dict):
        raise InvalidAddress("Shipping address is required.")

    snapshot: dict[str, str] = {}
    for field in REQUIRED_ADDRESS_FIELDS:
        value = address.get(field)
        if not isinstance(value, str) or not value.strip():
            raise InvalidAddress(f"Shipping address field '{field}' is required.")
        cleaned = value.strip()
        if len(cleaned) > ADDRESS_MAX_LENGTH:
            raise InvalidAddress(f"Shipping address field '{field}' is too long.")
        snapshot[field] = cleaned

    for field in OPTIONAL_ADDRESS_FIELDS:
        value = address.get(field)
        if value is None or value == "":
            snapshot[field] = ""
            continue
        if not isinstance(value, str):
            raise InvalidAddress(f"Shipping address field '{field}' must be a string.")
        cleaned = value.strip()
        if len(cleaned) > ADDRESS_MAX_LENGTH:
            raise InvalidAddress(f"Shipping address field '{field}' is too long.")
        snapshot[field] = cleaned

    country = snapshot["country"]
    if len(country) < 2:
        raise InvalidAddress("Country must be at least 2 characters.")

    return snapshot


def checkout_fingerprint(*, cart_id, shipping_address: dict) -> str:
    payload = {
        "cart_id": cart_id,
        "shipping_address": canonicalize_shipping_address(shipping_address),
    }
    encoded = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode()
    return hashlib.sha256(encoded).hexdigest()


def _load_order_for_response(order_id) -> Order:
    return (
        Order.objects.select_related("user", "cart")
        .prefetch_related("items")
        .get(pk=order_id)
    )


def _claim_idempotency(*, user, key: str, fingerprint: str) -> CheckoutIdempotencyRecord | Order:
    """
    Insert a claim row, or lock the existing one.

    Returns an Order when this key already succeeded. Returns a
    CheckoutIdempotencyRecord when this transaction owns an in-progress claim.
    """
    try:
        # Isolate the expected unique-key race in a savepoint. Without this,
        # catching IntegrityError leaves the outer checkout transaction unusable.
        with transaction.atomic():
            return CheckoutIdempotencyRecord.objects.create(
                user=user,
                key=key,
                request_fingerprint=fingerprint,
                status=CheckoutIdempotencyRecord.Status.IN_PROGRESS,
            )
    except IntegrityError:
        try:
            record = CheckoutIdempotencyRecord.objects.select_for_update().get(
                user=user, key=key
            )
        except CheckoutIdempotencyRecord.DoesNotExist:
            with transaction.atomic():
                return CheckoutIdempotencyRecord.objects.create(
                    user=user,
                    key=key,
                    request_fingerprint=fingerprint,
                    status=CheckoutIdempotencyRecord.Status.IN_PROGRESS,
                )

        if record.request_fingerprint != fingerprint:
            raise IdempotencyConflict(
                "This idempotency key was already used with different checkout data."
            )
        if record.status == CheckoutIdempotencyRecord.Status.SUCCEEDED and record.order_id:
            return _load_order_for_response(record.order_id)
        if record.status == CheckoutIdempotencyRecord.Status.IN_PROGRESS:
            # Another committed in-progress row should not exist because the
            # claim and the order share one transaction. Treat as a conflict.
            raise CheckoutInProgress(
                "A checkout with this idempotency key is already in progress."
            )
        raise OrderError("Unable to claim checkout idempotency key.")


def _lock_cart(*, user, cart_id) -> Cart:
    qs = Cart.objects.select_for_update().filter(user=user)
    if cart_id is not None:
        qs = qs.filter(pk=cart_id)
    else:
        qs = qs.filter(status=Cart.Status.ACTIVE)

    cart = qs.first()
    if cart is None:
        raise CartNotEligible("Cart not found or does not belong to you.")
    if cart.status != Cart.Status.ACTIVE:
        raise CartNotEligible("This cart is not eligible for checkout.")
    return cart


def _lock_cart_items(cart: Cart) -> list[CartItem]:
    items = list(
        CartItem.objects.select_for_update()
        .select_related("variant", "variant__product")
        .filter(cart=cart)
        .order_by("pk")
    )
    if not items:
        raise EmptyCart("Cannot checkout an empty cart.")
    return items


def _variant_attribute_snapshot(variant: ProductVariant) -> list[dict]:
    rows = variant.variant_attributes.select_related("attribute", "value").all()
    return [
        {"attribute": row.attribute.name, "value": row.value.value}
        for row in rows
    ]


def _deduct_stock(locked_variants: dict[int, ProductVariant], items: list[CartItem]) -> None:
    for item in items:
        variant = locked_variants[item.variant_id]
        if item.quantity < 1:
            raise InvalidQuantity(f"Invalid quantity for SKU {variant.sku}.")
        if variant.stock < item.quantity:
            raise InsufficientStock(
                f"Insufficient stock for SKU {variant.sku}."
            )
        updated = ProductVariant.objects.filter(
            pk=variant.pk,
            stock__gte=item.quantity,
        ).update(stock=F("stock") - item.quantity)
        if updated != 1:
            raise InsufficientStock(
                f"Insufficient stock for SKU {variant.sku}."
            )
        variant.stock -= item.quantity


def _create_order_with_number(**fields) -> Order:
    last_error = None
    for _ in range(ORDER_NUMBER_ATTEMPTS):
        try:
            # A savepoint lets us retry only the rare order-number collision
            # without poisoning checkout's enclosing transaction.
            with transaction.atomic():
                return Order.objects.create(
                    order_number=generate_order_number(),
                    **fields,
                )
        except IntegrityError as exc:
            last_error = exc
    raise OrderError("Could not allocate a unique order number.") from last_error


def checkout_cart(
    *,
    user,
    shipping_address: dict,
    idempotency_key: str,
    cart_id=None,
) -> Order:
    """
    Convert the customer's active (or specified) cart into an Order.

    All database writes happen in one transaction. No payment provider,
    email, or other network I/O is performed.
    """
    if not idempotency_key or not isinstance(idempotency_key, str):
        raise OrderError("An idempotency key is required.")
    key = idempotency_key.strip()
    if not (8 <= len(key) <= 128):
        raise OrderError("Idempotency key must be between 8 and 128 characters.")

    address = canonicalize_shipping_address(shipping_address)
    fingerprint = checkout_fingerprint(cart_id=cart_id, shipping_address=address)

    with transaction.atomic():
        claimed = _claim_idempotency(user=user, key=key, fingerprint=fingerprint)
        if isinstance(claimed, Order):
            return claimed

        cart = _lock_cart(user=user, cart_id=cart_id)
        items = _lock_cart_items(cart)

        variant_ids = sorted({item.variant_id for item in items})
        locked_variants = {
            v.pk: v
            for v in ProductVariant.objects.select_for_update()
            .select_related("product")
            .filter(pk__in=variant_ids)
            .order_by("pk")
        }

        # Lock active candidate deal items to prevent overselling deal quotas under concurrency
        from project_apps.deals.models import Deal, DealItem
        from project_apps.deals.pricing import resolve_variant_price
        from django.db.models.functions import Greatest

        now = timezone.now()
        list(
            DealItem.objects.select_for_update()
            .select_related("deal")
            .filter(
                variant_id__in=variant_ids,
                deal__status__in=[Deal.DealStatus.SCHEDULED, Deal.DealStatus.ACTIVE],
                deal__start_date__lte=now,
                deal__end_date__gte=now,
            )
            .order_by("id")
        )

        priced_lines: list[dict] = []
        line_totals: list[Decimal] = []
        deal_sold_increments: dict[int, int] = {}
        for item in items:
            variant = locked_variants.get(item.variant_id)
            if variant is None:
                raise ProductUnavailable("A product in the cart is no longer available.")
            if not variant.is_active or not variant.product.is_active:
                raise ProductUnavailable(
                    f"Product '{variant.product.name}' is not available."
                )
            if item.quantity < 1:
                raise InvalidQuantity("Cart item quantity must be at least 1.")

            resolved = resolve_variant_price(variant, now=now, quantity_needed=item.quantity)
            unit_price = resolved.final_price
            line_total = calculate_line_total(unit_price, item.quantity)
            line_totals.append(line_total)

            if resolved.applied_promotion == "deal" and resolved.deal_item_id:
                deal_sold_increments[resolved.deal_item_id] = (
                    deal_sold_increments.get(resolved.deal_item_id, 0) + item.quantity
                )

            priced_lines.append(
                {
                    "variant": variant,
                    "quantity": item.quantity,
                    "unit_price": unit_price,
                    "original_price": resolved.regular_price,
                    "applied_promotion": resolved.applied_promotion,
                    "deal_id": resolved.deal_id,
                    "promotion_metadata": resolved.to_dict(),
                    "line_total": line_total,
                    "product_name": variant.product.name,
                    "sku": variant.sku,
                    "variant_attributes": _variant_attribute_snapshot(variant),
                }
            )

        try:
            totals = calculate_order_totals(
                line_totals,
                shipping_fee=ZERO,
                tax_amount=ZERO,
                discount_amount=ZERO,
            )
        except ValueError as exc:
            raise OrderPricingError(str(exc)) from exc

        _deduct_stock(locked_variants, items)

        # Update consumed deal quota allocations
        for deal_item_id, qty in deal_sold_increments.items():
            DealItem.objects.filter(pk=deal_item_id).update(
                quantity_sold=F("quantity_sold") + qty
            )

        currency = getattr(settings, "DEFAULT_CURRENCY", "ETB")
        order = _create_order_with_number(
            user=user,
            cart=cart,
            status=Order.Status.PENDING,
            payment_status=Order.PaymentStatus.UNPAID,
            fulfillment_status=Order.FulfillmentStatus.UNFULFILLED,
            subtotal=totals.subtotal,
            shipping_fee=totals.shipping_fee,
            discount_amount=totals.discount_amount,
            tax_amount=totals.tax_amount,
            total=totals.total,
            currency=currency,
            shipping_address=address,
        )

        OrderItem.objects.bulk_create(
            [
                OrderItem(
                    order=order,
                    variant=line["variant"],
                    product_name=line["product_name"],
                    sku=line["sku"],
                    variant_attributes=line["variant_attributes"],
                    unit_price=line["unit_price"],
                    quantity=line["quantity"],
                    line_total=line["line_total"],
                    original_price=line["original_price"],
                    applied_promotion=line["applied_promotion"],
                    deal_id=line["deal_id"],
                    promotion_metadata=line["promotion_metadata"],
                )
                for line in priced_lines
            ]
        )

        cart.status = Cart.Status.CHECKED_OUT
        cart.save(update_fields=["status", "updated_at"])

        claimed.status = CheckoutIdempotencyRecord.Status.SUCCEEDED
        claimed.order = order
        claimed.save(update_fields=["status", "order", "updated_at"])

        return _load_order_for_response(order.pk)


def _restore_inventory(order: Order) -> None:
    if order.inventory_restored:
        return

    items = list(order.items.exclude(variant_id=None).order_by("variant_id"))
    variant_ids = sorted({item.variant_id for item in items})
    if variant_ids:
        list(
            ProductVariant.objects.select_for_update()
            .filter(pk__in=variant_ids)
            .order_by("pk")
        )
        for item in items:
            ProductVariant.objects.filter(pk=item.variant_id).update(
                stock=F("stock") + item.quantity
            )
            if item.deal_id:
                from project_apps.deals.models import DealItem
                from django.db.models.functions import Greatest

                DealItem.objects.filter(
                    deal_id=item.deal_id,
                    variant_id=item.variant_id,
                ).update(
                    quantity_sold=Greatest(0, F("quantity_sold") - item.quantity)
                )

    order.inventory_restored = True


def _apply_status(order: Order, new_status: str) -> None:
    allowed = ALLOWED_ORDER_TRANSITIONS.get(order.status, set())
    if new_status not in allowed:
        raise InvalidTransition(
            f"Cannot transition order from '{order.status}' to '{new_status}'."
        )
    order.status = new_status


def transition_order_status(*, order_id, user, new_status: str) -> Order:
    """Allow staff to apply explicit order-status transitions."""
    with transaction.atomic():
        try:
            order = Order.objects.select_for_update().get(pk=order_id)
        except Order.DoesNotExist:
            raise OrderNotFound("Order not found.")
        if not user.is_staff:
            raise OrderNotFound("Order not found.")
        if (
            new_status == Order.Status.CANCELLED
            and order.fulfillment_status == Order.FulfillmentStatus.DELIVERED
        ):
            raise InvalidTransition("A delivered order cannot be cancelled.")
        _apply_status(order, new_status)
        order.save(update_fields=["status", "updated_at"])
        return order


def transition_fulfillment_status(*, order_id, user, new_status: str) -> Order:
    with transaction.atomic():
        try:
            order = Order.objects.select_for_update().get(pk=order_id)
        except Order.DoesNotExist:
            raise OrderNotFound("Order not found.")
        if not user.is_staff:
            raise OrderNotFound("Order not found.")
        if order.status == Order.Status.CANCELLED:
            raise InvalidTransition("Cannot fulfill or deliver a cancelled order.")
        if (
            new_status == Order.FulfillmentStatus.DELIVERED
            and order.status == Order.Status.CANCELLED
        ):
            raise InvalidTransition("A cancelled order cannot be delivered.")
        allowed = ALLOWED_FULFILLMENT_TRANSITIONS.get(order.fulfillment_status, set())
        if new_status not in allowed:
            raise InvalidTransition(
                f"Cannot transition fulfillment from "
                f"'{order.fulfillment_status}' to '{new_status}'."
            )
        order.fulfillment_status = new_status
        if (
            new_status == Order.FulfillmentStatus.PROCESSING
            and order.status == Order.Status.CONFIRMED
        ):
            _apply_status(order, Order.Status.PROCESSING)
        if (
            new_status == Order.FulfillmentStatus.DELIVERED
            and order.status == Order.Status.PROCESSING
        ):
            _apply_status(order, Order.Status.COMPLETED)
        order.save(update_fields=["status", "fulfillment_status", "updated_at"])
        return order


def cancel_order(*, order_id, user, reason: str = "") -> Order:
    """
    Cancel an eligible order and restore deducted stock once.

    Does not contact a payment provider. If payment_status is paid,
    it stays paid; a future Payments app should request a refund after
    commit via its own workflow.
    """
    reason = (reason or "").strip()[:500]

    with transaction.atomic():
        try:
            order = (
                Order.objects.select_for_update()
                .prefetch_related("items")
                .get(pk=order_id)
            )
        except Order.DoesNotExist:
            raise OrderNotFound("Order not found.")

        if order.user_id != user.pk and not getattr(user, "is_staff", False):
            raise OrderNotFound("Order not found.")

        if order.status == Order.Status.CANCELLED:
            raise OrderAlreadyCancelled("This order is already cancelled.")

        if not order.is_cancellable:
            raise OrderNotCancellable(
                "This order can no longer be cancelled."
            )

        _apply_status(order, Order.Status.CANCELLED)
        _restore_inventory(order)
        order.cancellation_reason = reason
        order.cancelled_at = timezone.now()
        order.save(
            update_fields=[
                "status",
                "inventory_restored",
                "cancellation_reason",
                "cancelled_at",
                "updated_at",
            ]
        )
        return _load_order_for_response(order.pk)


def record_verified_payment_result(
    *,
    order_id,
    result: str,
) -> Order:
    """
    Payments integration point.

    Call this only after a future Payments app has verified a provider
    event (webhook signature, captured charge, etc.). Customers must
    never hit this function through a public serializer.

    result:
      paid     — payment_status=paid; pending orders become confirmed
      failed   — payment_status=failed; order remains unless already cancelled
      refunded — payment_status=refunded; fulfillment/order status unchanged
      pending  — payment_status=pending (authorization started)

    A failed payment does not delete the order. A refund does not imply
    the goods were never delivered.
    """
    allowed = {
        Order.PaymentStatus.PAID,
        Order.PaymentStatus.FAILED,
        Order.PaymentStatus.REFUNDED,
        Order.PaymentStatus.PENDING,
    }
    if result not in allowed:
        raise PaymentResultError(f"Unknown payment result '{result}'.")

    with transaction.atomic():
        try:
            order = Order.objects.select_for_update().get(pk=order_id)
        except Order.DoesNotExist:
            raise OrderNotFound("Order not found.")

        if (
            result == Order.PaymentStatus.PAID
            and order.payment_status == Order.PaymentStatus.PAID
        ):
            return order

        order.payment_status = result
        update_fields = ["payment_status", "updated_at"]

        if result == Order.PaymentStatus.PAID and order.status == Order.Status.PENDING:
            _apply_status(order, Order.Status.CONFIRMED)
            update_fields.append("status")

        order.save(update_fields=update_fields)
        return order


def archive_order(*, order_id, user) -> Order:
    """
    Archive an order for the user. Hides it from default active order history.
    Does not modify financial, payment, invoice, or fulfillment records.
    """
    with transaction.atomic():
        try:
            order = Order.objects.select_for_update().get(pk=order_id)
        except Order.DoesNotExist:
            raise OrderNotFound("Order not found.")

        if order.user_id != user.pk and not getattr(user, "is_staff", False):
            raise OrderNotFound("Order not found.")

        if not order.is_archived:
            order.is_archived = True
            order.archived_at = timezone.now()
            order.save(update_fields=["is_archived", "archived_at", "updated_at"])

        return order


def restore_order(*, order_id, user) -> Order:
    """
    Restore an archived order back to the active order history view.
    """
    with transaction.atomic():
        try:
            order = Order.objects.select_for_update().get(pk=order_id)
        except Order.DoesNotExist:
            raise OrderNotFound("Order not found.")

        if order.user_id != user.pk and not getattr(user, "is_staff", False):
            raise OrderNotFound("Order not found.")

        if order.is_archived:
            order.is_archived = False
            order.archived_at = None
            order.save(update_fields=["is_archived", "archived_at", "updated_at"])

        return order


def reorder_items(*, order_id, user) -> dict:
    """
    Add previously purchased available products from an order into the user's active cart.
    Respects current product prices, availability, and remaining stock.
    Does not auto-charge or reuse payment transactions.
    """
    from project_apps.cart.services import add_item, get_cart_or_none

    try:
        order = Order.objects.prefetch_related("items__variant__product").get(pk=order_id)
    except Order.DoesNotExist:
        raise OrderNotFound("Order not found.")

    if order.user_id != user.pk and not getattr(user, "is_staff", False):
        raise OrderNotFound("Order not found.")

    added_items = []
    unavailable_items = []

    for item in order.items.all():
        variant = item.variant
        if not variant:
            unavailable_items.append({
                "product_name": item.product_name,
                "sku": item.sku,
                "reason": "This variant is no longer available in our catalog.",
            })
            continue

        if not variant.is_active or not variant.product.is_active:
            unavailable_items.append({
                "product_name": item.product_name,
                "sku": item.sku,
                "reason": "This product is currently inactive or discontinued.",
            })
            continue

        if variant.stock <= 0:
            unavailable_items.append({
                "product_name": item.product_name,
                "sku": item.sku,
                "reason": "This product is currently out of stock.",
            })
            continue

        qty_to_add = min(item.quantity, variant.stock)
        try:
            add_item(user=user, variant_id=variant.pk, quantity=qty_to_add)
            added_items.append({
                "variant_id": variant.pk,
                "product_name": item.product_name,
                "quantity": qty_to_add,
                "unit_price": str(variant.price),
            })
        except Exception as exc:
            unavailable_items.append({
                "product_name": item.product_name,
                "sku": item.sku,
                "reason": str(exc),
            })

    cart = get_cart_or_none(user)
    cart_item_count = sum(ci.quantity for ci in cart.items.all()) if cart else 0

    if added_items and unavailable_items:
        message = f"Added {len(added_items)} item(s) to your cart. {len(unavailable_items)} item(s) were unavailable."
    elif added_items:
        message = f"Added {len(added_items)} item(s) to your cart."
    else:
        message = "None of the items in this order are currently available for purchase."

    return {
        "added_items": added_items,
        "unavailable_items": unavailable_items,
        "cart_item_count": cart_item_count,
        "message": message,
    }


def request_order_return(*, order_id, user, reason: str, details: str = "") -> OrderReturnRequest:
    """
    Submit a return request for eligible delivered products.
    """
    try:
        order = Order.objects.get(pk=order_id)
    except Order.DoesNotExist:
        raise OrderNotFound("Order not found.")

    if order.user_id != user.pk and not getattr(user, "is_staff", False):
        raise OrderNotFound("Order not found.")

    if not order.is_return_eligible:
        raise OrderError("Only delivered, non-cancelled orders are eligible for return requests.")

    # Check for existing pending or approved return request
    existing = order.return_requests.filter(
        status__in=[OrderReturnRequest.Status.PENDING, OrderReturnRequest.Status.APPROVED]
    ).first()
    if existing:
        raise OrderError("A return request for this order is already in progress.")

    valid_reasons = {r[0] for r in OrderReturnRequest.Reason.choices}
    if reason not in valid_reasons:
        raise OrderError(f"Invalid return reason '{reason}'.")

    return OrderReturnRequest.objects.create(
        order=order,
        user=user,
        reason=reason,
        details=details.strip()[:1000] if details else "",
        status=OrderReturnRequest.Status.PENDING,
    )


def _is_verified_tracking_url(url: str | None) -> bool:
    """Return True only when url is a valid HTTP(S) tracking URL."""
    if not url or not isinstance(url, str):
        return False
    from urllib.parse import urlparse

    parsed = urlparse(url.strip())
    return parsed.scheme in ("http", "https") and bool(parsed.netloc)


def _resolve_customer_order(*, order_id: str, user) -> Order:
    """
    Resolve an order strictly scoped to `user`.
    Supports UUID primary keys or exact order_number (case-insensitive, with or without '#').
    Never exposes another customer's order even if its ID or order_number is provided.
    """
    if not user or not getattr(user, "is_authenticated", False):
        raise OrderNotFound("No matching order was found for your account.")

    cleaned = (str(order_id or "")).strip()
    if cleaned.startswith("#"):
        cleaned = cleaned[1:].strip()
    if not cleaned:
        raise OrderNotFound("An order ID or order number is required.")

    base_qs = Order.objects.filter(user=user).prefetch_related("items")

    # Try UUID lookup first (only valid UUIDs match cleanly without DB error)
    import uuid as _uuid

    try:
        parsed_uuid = _uuid.UUID(cleaned)
        order = base_qs.filter(pk=parsed_uuid).first()
        if order:
            return order
    except (ValueError, AttributeError):
        pass

    # Exact case-insensitive order_number match (e.g. ORD-20261108-1A2B3C4D or ORD-1025)
    order = base_qs.filter(order_number__iexact=cleaned).first()
    if order:
        return order

    # Support shorthand numeric/suffix references (e.g., "1025" matching "ORD-1025" or "...-1025")
    # strictly within the authenticated user's own orders when unambiguous.
    suffix_matches = list(base_qs.filter(order_number__iendswith=f"-{cleaned}")[:2])
    if len(suffix_matches) == 1:
        return suffix_matches[0]

    raise OrderNotFound("No matching order was found for your account.")


def _serialize_order_tracking_snapshot(order: Order) -> dict:
    """Build sanitized tracking metadata without inventing carrier/URL/ETA values."""
    tracking_number = (order.tracking_number or "").strip() or None
    carrier_name = (order.carrier_name or "").strip() or None
    raw_url = (order.tracking_url or "").strip()
    tracking_url = raw_url if _is_verified_tracking_url(raw_url) else None
    eta = order.estimated_delivery_date.isoformat() if order.estimated_delivery_date else None

    if order.status == Order.Status.CANCELLED:
        shipping_message = "This order has been cancelled."
    elif order.fulfillment_status == Order.FulfillmentStatus.DELIVERED:
        shipping_message = "This order has been delivered."
    elif order.fulfillment_status == Order.FulfillmentStatus.SHIPPED:
        shipping_message = (
            "Your order has been shipped."
            if tracking_number
            else "Your order has been shipped, though a carrier tracking number is not available yet."
        )
    elif order.fulfillment_status == Order.FulfillmentStatus.PROCESSING:
        shipping_message = "Your order is being prepared for shipment and has not been shipped yet."
    else:
        shipping_message = "Your order has not been shipped yet."

    return {
        "order_id": order.order_number,
        "order_uuid": str(order.id),
        "shipping_status": order.fulfillment_status,
        "shipping_status_display": order.get_fulfillment_status_display(),
        "tracking_number": tracking_number,
        "carrier_name": carrier_name,
        "estimated_delivery_date": eta,
        "tracking_url": tracking_url,
        "tracking_available": bool(tracking_number or tracking_url),
        "shipping_message": shipping_message,
    }


def get_customer_order_details(*, order_id: str, user) -> dict:
    """Retrieve detailed information for a specific order owned by `user`."""
    order = _resolve_customer_order(order_id=order_id, user=user)
    tracking = _serialize_order_tracking_snapshot(order)
    items = [
        {
            "product_name": item.product_name,
            "quantity": item.quantity,
            "unit_price": str(item.unit_price),
            "line_total": str(item.line_total),
        }
        for item in order.items.all()[:10]
    ]
    return {
        "order_id": order.order_number,
        "order_uuid": str(order.id),
        "order_date": order.created_at.isoformat(),
        "order_status": order.status,
        "order_status_display": order.get_status_display(),
        "total_amount": str(order.total),
        "currency": order.currency,
        "payment_status": order.payment_status,
        "payment_status_display": order.get_payment_status_display(),
        "shipping_status": tracking["shipping_status"],
        "shipping_status_display": tracking["shipping_status_display"],
        "estimated_delivery_date": tracking["estimated_delivery_date"],
        "tracking_number": tracking["tracking_number"],
        "carrier_name": tracking["carrier_name"],
        "tracking_url": tracking["tracking_url"],
        "tracking_available": tracking["tracking_available"],
        "shipping_message": tracking["shipping_message"],
        "last_updated": order.updated_at.isoformat(),
        "item_count": sum(i.quantity for i in order.items.all()),
        "items": items,
    }


def get_customer_order_status(*, order_id: str, user) -> dict:
    """Retrieve current status and fulfillment stage for a customer's order."""
    order = _resolve_customer_order(order_id=order_id, user=user)
    return {
        "order_id": order.order_number,
        "order_uuid": str(order.id),
        "current_status": order.status,
        "current_status_display": order.get_status_display(),
        "payment_status": order.payment_status,
        "payment_status_display": order.get_payment_status_display(),
        "shipping_status": order.fulfillment_status,
        "shipping_status_display": order.get_fulfillment_status_display(),
        "last_updated": order.updated_at.isoformat(),
    }


def get_customer_latest_orders(*, user, limit: int = 5) -> dict:
    """Retrieve the authenticated customer's most recent orders (active first, fallback to archived)."""
    if not user or not getattr(user, "is_authenticated", False):
        raise OrderNotFound("Authentication required to access your orders.")

    safe_limit = max(1, min(int(limit or 5), 10))
    orders = list(
        Order.objects.filter(user=user, is_archived=False)
        .prefetch_related("items")
        .order_by("-created_at")[:safe_limit]
    )
    if not orders:
        orders = list(
            Order.objects.filter(user=user)
            .prefetch_related("items")
            .order_by("-created_at")[:safe_limit]
        )
    results = []
    for order in orders:
        tracking = _serialize_order_tracking_snapshot(order)
        results.append(
            {
                "order_id": order.order_number,
                "order_uuid": str(order.id),
                "order_date": order.created_at.isoformat(),
                "status": order.status,
                "status_display": order.get_status_display(),
                "payment_status": order.payment_status,
                "shipping_status": order.fulfillment_status,
                "shipping_status_display": order.get_fulfillment_status_display(),
                "total_amount": str(order.total),
                "currency": order.currency,
                "estimated_delivery_date": tracking["estimated_delivery_date"],
                "tracking_number": tracking["tracking_number"],
                "tracking_url": tracking["tracking_url"],
                "is_archived": order.is_archived,
                "item_count": sum(i.quantity for i in order.items.all()),
            }
        )
    return {
        "count": len(results),
        "orders": results,
    }


def get_customer_tracking_information(*, order_id: str, user) -> dict:
    """Retrieve shipping and tracking information for an order belonging to `user`."""
    order = _resolve_customer_order(order_id=order_id, user=user)
    return _serialize_order_tracking_snapshot(order)


def get_customer_pending_orders(*, user, limit: int = 10) -> dict:
    """Retrieve orders belonging to `user` that have not reached completed or cancelled status."""
    if not user or not getattr(user, "is_authenticated", False):
        raise OrderNotFound("Authentication required to access your orders.")

    safe_limit = max(1, min(int(limit or 10), 20))
    orders = list(
        Order.objects.filter(user=user)
        .exclude(status__in=[Order.Status.COMPLETED, Order.Status.CANCELLED])
        .prefetch_related("items")
        .order_by("-created_at")[:safe_limit]
    )
    results = [
        {
            "order_id": order.order_number,
            "order_uuid": str(order.id),
            "order_date": order.created_at.isoformat(),
            "current_status": order.status,
            "current_status_display": order.get_status_display(),
            "payment_status": order.payment_status,
            "shipping_status": order.fulfillment_status,
            "shipping_status_display": order.get_fulfillment_status_display(),
            "total_amount": str(order.total),
            "currency": order.currency,
            "estimated_delivery_date": (
                order.estimated_delivery_date.isoformat()
                if order.estimated_delivery_date
                else None
            ),
            "tracking_number": (order.tracking_number or "").strip() or None,
        }
        for order in orders
    ]
    return {
        "count": len(results),
        "orders": results,
    }


def update_order_tracking(
    *,
    order_id,
    user,
    tracking_number: str | None = None,
    carrier_name: str | None = None,
    tracking_url: str | None = None,
    estimated_delivery_date=None,
) -> Order:
    """Staff-only update for verified shipping tracking details."""
    if not getattr(user, "is_staff", False):
        raise OrderError("Only staff can update order tracking details.")

    with transaction.atomic():
        try:
            order = Order.objects.select_for_update().get(pk=order_id)
        except Order.DoesNotExist:
            raise OrderNotFound("Order not found.")

        update_fields = ["updated_at"]
        if tracking_number is not None:
            order.tracking_number = tracking_number.strip()[:120]
            update_fields.append("tracking_number")
        if carrier_name is not None:
            order.carrier_name = carrier_name.strip()[:120]
            update_fields.append("carrier_name")
        if tracking_url is not None:
            cleaned_url = tracking_url.strip()[:500]
            if cleaned_url and not _is_verified_tracking_url(cleaned_url):
                raise OrderError("Tracking URL must begin with http:// or https://.")
            order.tracking_url = cleaned_url
            update_fields.append("tracking_url")
        if estimated_delivery_date is not None:
            order.estimated_delivery_date = estimated_delivery_date or None
            update_fields.append("estimated_delivery_date")

        order.save(update_fields=update_fields)
        return _load_order_for_response(order.pk)

