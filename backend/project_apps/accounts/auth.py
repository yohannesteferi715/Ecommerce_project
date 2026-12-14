from django.conf import settings
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.exceptions import TokenError


def get_auth_cookie_options() -> tuple[bool, str]:
    """Return (secure, samesite) attributes for HttpOnly JWT cookies."""
    secure = getattr(settings, "AUTH_COOKIE_SECURE", not settings.DEBUG)
    samesite = getattr(
        settings,
        "AUTH_COOKIE_SAMESITE",
        "None" if secure else "Lax",
    )
    return secure, samesite


def set_auth_cookies(response, access_token=None, refresh_token=None):
    """Attach HttpOnly JWT access and/or refresh cookies using environment-aware flags."""
    secure, samesite = get_auth_cookie_options()
    if access_token is not None:
        response.set_cookie(
            key="access_token",
            value=str(access_token),
            httponly=True,
            secure=secure,
            samesite=samesite,
            max_age=60 * 15,
            path="/",
        )
    if refresh_token is not None:
        response.set_cookie(
            key="refresh_token",
            value=str(refresh_token),
            httponly=True,
            secure=secure,
            samesite=samesite,
            max_age=60 * 60 * 24 * 7,
            path="/",
        )
    return response


def clear_auth_cookies(response):
    """Clear JWT auth cookies using the same SameSite/path attributes used when setting them."""
    _secure, samesite = get_auth_cookie_options()
    for cookie_name in ("access_token", "refresh_token"):
        response.delete_cookie(
            cookie_name,
            path="/",
            samesite=samesite,
        )
    return response


class CookieJWTAuthentication(JWTAuthentication):
    def authenticate(self, request):
        access_token = request.COOKIES.get("access_token")

        if not access_token:
            return None  # Missing or cleared cookie → move to next auth class or 401

        try:
            validated_token = self.get_validated_token(access_token)
            user = self.get_user(validated_token)
            return (user, validated_token)
        except TokenError:
            raise AuthenticationFailed("Invalid or expired token")
        
        
        