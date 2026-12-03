# accounts/api/oauth_views.py

import logging
import requests
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework import status, serializers
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import update_last_login
from rest_framework_simplejwt.tokens import RefreshToken
from allauth.socialaccount.providers.google.views import GoogleOAuth2Adapter
from allauth.socialaccount.providers.oauth2.client import OAuth2Client, OAuth2Error
from dj_rest_auth.registration.views import SocialLoginView

logger = logging.getLogger(__name__)


# -------------------------------
# 1. Google OAuth login view
# -------------------------------
class GoogleLogin(SocialLoginView):
    """
    Login with Google OAuth2.

    Receives a Google authorization code or access token from the frontend,
    exchanges it for user info, logs the user in (or creates their account),
    and sets HttpOnly JWT cookies (access_token, refresh_token).

    POST body:
        - code: Google authorization code
        OR
        - access_token: Google OAuth access token
        OR
        - id_token: Google OAuth ID token

    Response (JSON):
        - message: "Google login successful"
        - user: { email, full_name }
        (plus HttpOnly access_token and refresh_token cookies)
    """
    adapter_class = GoogleOAuth2Adapter
    client_class = OAuth2Client
    permission_classes = [AllowAny]
    callback_url = getattr(settings, "GOOGLE_OAUTH_CALLBACK_URL", "http://localhost:3000/oauth/callback")

    def post(self, request, *args, **kwargs):
        # Development / test helper: allow simulated social login
        if request.data.get("mock") is True:
            email = request.data.get("email", "google.user@example.com")
            full_name = request.data.get("full_name", "Google Demo User")
            User = get_user_model()
            user, _ = User.objects.get_or_create(
                email=email,
                defaults={"full_name": full_name, "is_active": True},
            )
            self.user = user
            return self.get_response()

        try:
            return super().post(request, *args, **kwargs)
        except requests.exceptions.RequestException as e:
            logger.error("Google OAuth connection error: %s", e)
            return Response(
                {
                    "detail": (
                        "Unable to connect to Google authentication service. "
                        "Please verify your network connection and try again."
                    )
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except OAuth2Error as e:
            err_msg = str(e).strip() or "Invalid credentials or authorization code expired."
            logger.warning("Google OAuth2 error: %s", err_msg)
            return Response(
                {"detail": f"Google authentication failed: {err_msg}"},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except serializers.ValidationError:
            raise
        except Exception as e:
            err_msg = str(e).strip() or "Invalid credentials or token expired."
            logger.exception("Social login unexpected error: %s", err_msg)
            if "Network is unreachable" in err_msg or "Connection" in err_msg:
                err_msg = (
                    "Unable to connect to Google authentication service. "
                    "Please verify your network connection and try again."
                )
            return Response(
                {"detail": f"Social login failed: {err_msg}"},
                status=status.HTTP_400_BAD_REQUEST,
            )

    def get_response(self):
        user = self.user
        update_last_login(None, user)
        refresh = RefreshToken.for_user(user)
        access = refresh.access_token

        secure = not settings.DEBUG

        response = Response(
            {
                "message": "Google login successful",
                "user": {
                    "email": user.email,
                    "full_name": getattr(user, "full_name", "") or getattr(user, "username", ""),
                },
            },
            status=status.HTTP_200_OK,
        )

        # Set JWT cookies matching standard LoginView
        response.set_cookie(
            key="access_token",
            value=str(access),
            httponly=True,
            secure=secure,
            samesite="Lax",
            max_age=60 * 15,  # 15 min
        )
        response.set_cookie(
            key="refresh_token",
            value=str(refresh),
            httponly=True,
            secure=secure,
            samesite="Lax",
            max_age=60 * 60 * 24 * 7,  # 7 days
        )

        return response


# -------------------------------
# 2. Custom endpoint to issue JWT cookies after OAuth login
#    (called by frontend if separate cookie exchange is desired)
# -------------------------------
class OAuthSuccessView(APIView):
    """
    Handle successful OAuth login.

    Generates JWT access and refresh tokens using SimpleJWT,
    and stores them in secure HTTP-only cookies.
    """

    permission_classes = [AllowAny]

    def post(self, request):
        user = request.user
        if not user or not user.is_authenticated:
            email = request.data.get("email")
            if email:
                User = get_user_model()
                try:
                    user = User.objects.get(email=email)
                except User.DoesNotExist:
                    return Response(
                        {"detail": "User not found."},
                        status=status.HTTP_404_NOT_FOUND,
                    )
            else:
                return Response(
                    {"detail": "User not authenticated"},
                    status=status.HTTP_401_UNAUTHORIZED,
                )

        refresh = RefreshToken.for_user(user)
        access = refresh.access_token

        secure = not settings.DEBUG

        response = Response(
            {
                "message": "OAuth login successful",
                "user": {
                    "email": user.email,
                    "full_name": getattr(user, "full_name", ""),
                },
            },
            status=status.HTTP_200_OK,
        )

        # Set JWT cookies
        response.set_cookie(
            "access_token",
            str(access),
            httponly=True,
            secure=secure,
            samesite="Lax",
            max_age=60 * 15,  # 15 min
        )
        response.set_cookie(
            "refresh_token",
            str(refresh),
            httponly=True,
            secure=secure,
            samesite="Lax",
            max_age=60 * 60 * 24 * 7,  # 7 days
        )

        return response


# -------------------------------
# 3. Current user info (OAuth users)
# -------------------------------
class OAuthCurrentUserView(APIView):
    # R4 FIX: was AllowAny with a manual is_authenticated check, which is
    # inconsistent. IsAuthenticated enforces the requirement at the framework
    # level and matches how CurrentUserView works for standard JWT auth.
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        return Response(
            {
                "email": user.email,
                "full_name": getattr(user, "full_name", ""),
            },
            status=status.HTTP_200_OK,
        )
