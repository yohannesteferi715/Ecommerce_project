"""
URL configuration for config project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.0/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""

from django.contrib import admin
from django.http import JsonResponse
from django.urls import path, include
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularSwaggerView,
    SpectacularRedocView,
)
from project_apps.products.api.views import (
    MyReviewListAPIView,
    MyReviewDetailAPIView,
    ReviewVoteAPIView,
)
from project_apps.ai_assistant.api.views import AISearchAPIView
from project_apps.accounts.api.views import (
    PasswordResetConfirmView,
    PasswordResetRequestView,
    PasswordResetValidateView,
)



def health_check(_request):
    """Lightweight unauthenticated liveness endpoint for Render health checks."""
    return JsonResponse({"status": "ok"})


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health_check, name="health-check"),
    #  app API URLs
    path("api/accounts/", include("project_apps.accounts.api.urls")),
    path("api/auth/password-reset/", PasswordResetRequestView.as_view(), name="auth-password-reset"),
    path("api/auth/password-reset/validate/", PasswordResetValidateView.as_view(), name="auth-password-reset-validate"),
    path("api/auth/password-reset/confirm/", PasswordResetConfirmView.as_view(), name="auth-password-reset-confirm"),
    path("api/products/", include("project_apps.products.api.urls")),
    path("api/cart/", include("project_apps.cart.api.urls")),
    path("api/checkout/", include("project_apps.orders.api.checkout_urls")),
    path("api/orders/", include("project_apps.orders.api.urls")),
    path("api/payments/", include("project_apps.payments.api.urls")),
    path("api/deals/", include("project_apps.deals.api.urls")),
    path("api/admin/deals/", include("project_apps.deals.api.admin_urls")),
    path("api/ai/", include("project_apps.ai_assistant.api.urls")),
    path("api/ai-search/", AISearchAPIView.as_view(), name="ai-search"),
    path("api/my-reviews/", MyReviewListAPIView.as_view(), name="my-reviews-root-list"),
    path("api/my-reviews/<int:pk>/", MyReviewDetailAPIView.as_view(), name="my-reviews-root-detail"),
    path("api/reviews/<int:review_id>/vote/", ReviewVoteAPIView.as_view(), name="review-vote-root"),
    
    
    # Allauth URLs for OAuth callbacks
    path("accounts/", include("allauth.urls")),
    
    
    
    
    # Documentation URLs
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="schema"),
        name="swagger-ui",
    ),
    path("api/redoc/", SpectacularRedocView.as_view(url_name="schema"), name="redoc"),
]
