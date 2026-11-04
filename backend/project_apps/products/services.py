from django.db import models
from django.db.models import Avg, Count, Q
from project_apps.products.models import ProductReview, Product


def is_verified_purchase(user, product) -> bool:
    """
    Checks if a user has purchased the given product in a qualifying completed or delivered order.
    Never trusts client input; checks actual database order records.
    """
    if not user or not user.is_authenticated or not product:
        return False

    from project_apps.orders.models import Order
    return Order.objects.filter(
        user=user,
        items__variant__product=product,
    ).filter(
        Q(status=Order.Status.COMPLETED) | Q(fulfillment_status=Order.FulfillmentStatus.DELIVERED)
    ).exclude(
        status=Order.Status.CANCELLED
    ).exists()


def check_user_review_eligibility(user, product) -> dict:
    """
    Determines whether the given user is eligible to submit a review for a product:
    1. The customer is authenticated.
    2. The product exists and is active.
    3. The customer has not already reviewed this product.
    4. The customer has purchased the product.
    5. The order has been completed or delivered.
    """
    if not user or not user.is_authenticated:
        return {
            'can_review': False,
            'reason': 'AUTHENTICATION_REQUIRED',
            'message': 'Please sign in to share your review.',
            'existing_review_id': None,
            'existing_review': None,
        }

    if not product or not product.is_active:
        return {
            'can_review': False,
            'reason': 'PRODUCT_UNAVAILABLE',
            'message': 'This product is no longer available for reviews.',
            'existing_review_id': None,
            'existing_review': None,
        }

    # Check if the user has already submitted a review
    existing_review = ProductReview.objects.filter(user=user, product=product).first()
    if existing_review:
        return {
            'can_review': False,
            'reason': 'ALREADY_REVIEWED',
            'message': 'You have already submitted a review for this product.',
            'existing_review_id': existing_review.id,
            'existing_review': {
                'id': existing_review.id,
                'rating': existing_review.rating,
                'title': existing_review.title,
                'comment': existing_review.comment,
                'status': existing_review.status,
                'created_at': existing_review.created_at,
            },
        }

    # Check order purchase history
    from project_apps.orders.models import Order
    user_orders = Order.objects.filter(
        user=user,
        items__variant__product=product,
    ).exclude(
        status=Order.Status.CANCELLED
    )

    if not user_orders.exists():
        return {
            'can_review': False,
            'reason': 'NOT_PURCHASED',
            'message': 'Verified purchase required. You can only review products you have purchased.',
            'existing_review_id': None,
            'existing_review': None,
        }

    completed_or_delivered = user_orders.filter(
        Q(status=Order.Status.COMPLETED) | Q(fulfillment_status=Order.FulfillmentStatus.DELIVERED)
    ).exists()

    if not completed_or_delivered:
        return {
            'can_review': False,
            'reason': 'ORDER_IN_PROGRESS',
            'message': 'Your order has not been completed or delivered yet. You can review once delivered.',
            'existing_review_id': None,
            'existing_review': None,
        }

    return {
        'can_review': True,
        'reason': None,
        'message': 'You are eligible to review this product.',
        'existing_review_id': None,
        'existing_review': None,
    }


def calculate_product_rating_summary(product) -> dict:
    """
    Calculates aggregate rating statistics for approved reviews only:
    - Average rating (rounded to 1 decimal place)
    - Total approved reviews count
    - Rating breakdown count per star (1-5)
    - Rating breakdown percentage per star (1-5)
    """
    approved_reviews = ProductReview.objects.filter(
        product=product,
        status=ProductReview.ReviewStatus.APPROVED,
    )

    total_reviews = approved_reviews.count()

    if total_reviews == 0:
        return {
            'average_rating': 0.0,
            'total_reviews': 0,
            'rating_distribution': {
                '5': 0,
                '4': 0,
                '3': 0,
                '2': 0,
                '1': 0,
            },
            'rating_percentages': {
                '5': 0.0,
                '4': 0.0,
                '3': 0.0,
                '2': 0.0,
                '1': 0.0,
            },
        }

    agg = approved_reviews.aggregate(avg=Avg('rating'))
    raw_avg = agg.get('avg')
    average_rating = round(float(raw_avg), 1) if raw_avg is not None else 0.0

    distribution = {'5': 0, '4': 0, '3': 0, '2': 0, '1': 0}
    counts_qs = (
        approved_reviews.values('rating')
        .annotate(c=Count('id'))
        .order_by('rating')
    )
    for row in counts_qs:
        r_str = str(row['rating'])
        if r_str in distribution:
            distribution[r_str] = row['c']

    percentages = {
        star: round((count / total_reviews) * 100, 1)
        for star, count in distribution.items()
    }

    return {
        'average_rating': average_rating,
        'total_reviews': total_reviews,
        'rating_distribution': distribution,
        'rating_percentages': percentages,
    }
