from django.contrib.auth import authenticate, get_user_model
from django.conf import settings
from django.db.models import Count, Q, Sum, Max, DecimalField
from django.db.models.functions import Coalesce

from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView


from rest_framework_simplejwt.tokens import RefreshToken, TokenError

from project_apps.accounts.api.serializers import UserRegistrationSerializer


class UserRegistrationView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = UserRegistrationSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()

            refresh = RefreshToken.for_user(user)
            access_token = refresh.access_token
            secure = not settings.DEBUG

            user_data = {
                "id": user.id,
                "email": user.email,
                "full_name": user.full_name,
                "is_staff": user.is_staff,
                "is_superuser": user.is_superuser,
            }

            response = Response(
                {
                    "message": "Registration successful",
                    "user": user_data,
                    "email": user.email,
                    "full_name": user.full_name,
                },
                status=status.HTTP_201_CREATED,
            )
            response.set_cookie(
                key="access_token",
                value=str(access_token),
                httponly=True,
                secure=secure,
                samesite="Lax",
                max_age=60 * 15,
                path="/",
            )
            response.set_cookie(
                key="refresh_token",
                value=str(refresh),
                httponly=True,
                secure=secure,
                samesite="Lax",
                max_age=60 * 60 * 24 * 7,
                path="/",
            )
            return response
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = request.data.get("email")
        password = request.data.get("password")

        if not email or not password:
            return Response(
                {"detail": "Email and password are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = authenticate(request, username=email, password=password)

        if user is None:
            return Response(
                {"detail": "Invalid credentials."}, status=status.HTTP_401_UNAUTHORIZED
            )
        if not user.is_active:
            return Response(
                {"detail": "Account is inactive."}, status=status.HTTP_403_FORBIDDEN
            )

        refresh = RefreshToken.for_user(user)
        access_token = refresh.access_token
        secure = not settings.DEBUG

        response = Response(
            {
                "message": "Login successful",
                "user": {
                    "email": user.email,
                    "full_name": user.full_name,
                    "is_staff": user.is_staff,
                    "is_superuser": user.is_superuser,
                },
            },
            status=status.HTTP_200_OK,
        )
        response.set_cookie(
            key="access_token",
            value=str(access_token),
            httponly=True,
            secure=secure,
            samesite="Lax",
            max_age=60 * 15,
            path="/",
        )
        response.set_cookie(
            key="refresh_token",
            value=str(refresh),
            httponly=True,
            secure=secure,
            samesite="Lax",
            max_age=60 * 60 * 24 * 7,
            path="/",
        )
        return response


class CurrentUserView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        return Response({
            "email": user.email,
            "full_name": user.full_name,
            "is_staff": user.is_staff,
            "is_superuser": user.is_superuser,
        })


class AdminUserListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not request.user.is_staff:
            return Response({"detail": "Admin permission required."}, status=status.HTTP_403_FORBIDDEN)

        User = get_user_model()
        users = (
            User.objects.annotate(
                total_orders=Count("orders", distinct=True),
                completed_orders=Count(
                    "orders",
                    filter=Q(orders__status="completed"),
                    distinct=True,
                ),
                cancelled_orders=Count(
                    "orders",
                    filter=Q(orders__status="cancelled"),
                    distinct=True,
                ),
                pending_orders=Count(
                    "orders",
                    filter=Q(orders__status="pending"),
                    distinct=True,
                ),
                confirmed_orders=Count(
                    "orders",
                    filter=Q(orders__status__in=["confirmed", "processing"]),
                    distinct=True,
                ),
                total_spent=Coalesce(
                    Sum(
                        "orders__total",
                        filter=~Q(orders__status="cancelled"),
                    ),
                    0,
                    output_field=DecimalField(),
                ),
                last_order_at=Max("orders__created_at"),
            ).order_by("-id")
        )

        data = [
            {
                "id": u.id,
                "email": u.email,
                "full_name": u.full_name,
                "is_active": u.is_active,
                "is_staff": u.is_staff,
                "is_superuser": u.is_superuser,
                "last_login": u.last_login,
                "activity": {
                    "total_orders": u.total_orders,
                    "completed_orders": u.completed_orders,
                    "cancelled_orders": u.cancelled_orders,
                    "pending_orders": u.pending_orders,
                    "confirmed_orders": u.confirmed_orders,
                    "total_spent": str(u.total_spent),
                    "currency": "ETB",
                    "last_order_at": u.last_order_at,
                },
            }
            for u in users
        ]
        return Response(data, status=status.HTTP_200_OK)

    def post(self, request):
        """
        Endpoint to add a new staff member.
        Only staff administrators can create new staff accounts.
        """
        if not request.user.is_staff:
            return Response({"detail": "Admin permission required."}, status=status.HTTP_403_FORBIDDEN)

        email = (request.data.get("email") or "").strip().lower()
        full_name = (request.data.get("full_name") or "").strip()
        password = request.data.get("password")
        is_staff = request.data.get("is_staff", True)
        is_superuser = request.data.get("is_superuser", False)

        errors = {}
        if not email:
            errors["email"] = "Email address is required."
        elif "@" not in email or "." not in email:
            errors["email"] = "Please enter a valid email address."

        if not full_name:
            errors["full_name"] = "Full name is required."

        if not password:
            errors["password"] = "Password is required."
        elif len(password) < 8:
            errors["password"] = "Password must be at least 8 characters long."

        User = get_user_model()
        if email and User.objects.filter(email__iexact=email).exists():
            errors["email"] = "A user with this email address already exists."

        # Only superusers can grant superuser status
        if is_superuser and not request.user.is_superuser:
            errors["is_superuser"] = "Only superusers can grant superuser privileges."

        if errors:
            return Response(errors, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.create_user(
            email=email,
            full_name=full_name,
            password=password,
            is_staff=bool(is_staff),
            is_superuser=bool(is_superuser and request.user.is_superuser),
            is_active=True,
        )

        return Response(
            {
                "message": "Staff member created successfully.",
                "user": {
                    "id": user.id,
                    "email": user.email,
                    "full_name": user.full_name,
                    "is_active": user.is_active,
                    "is_staff": user.is_staff,
                    "is_superuser": user.is_superuser,
                    "last_login": user.last_login,
                    "activity": {
                        "total_orders": 0,
                        "completed_orders": 0,
                        "cancelled_orders": 0,
                        "pending_orders": 0,
                        "confirmed_orders": 0,
                        "total_spent": "0.00",
                        "currency": "ETB",
                        "last_order_at": None,
                    },
                },
            },
            status=status.HTTP_201_CREATED,
        )


class AdminUserDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        if not request.user.is_staff:
            return Response({"detail": "Admin permission required."}, status=status.HTTP_403_FORBIDDEN)

        User = get_user_model()
        try:
            target_user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({"detail": "User not found."}, status=status.HTTP_404_NOT_FOUND)

        # Safety check: Prevent revoking one's own staff status
        if target_user.id == request.user.id and "is_staff" in request.data and not request.data["is_staff"]:
            return Response(
                {"detail": "You cannot revoke your own staff privileges."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if "is_active" in request.data:
            target_user.is_active = bool(request.data["is_active"])

        if "is_staff" in request.data:
            target_user.is_staff = bool(request.data["is_staff"])

        if "is_superuser" in request.data:
            if not request.user.is_superuser:
                return Response(
                    {"detail": "Only superusers can modify superuser status."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            target_user.is_superuser = bool(request.data["is_superuser"])

        if "full_name" in request.data:
            full_name = str(request.data["full_name"]).strip()
            if full_name:
                target_user.full_name = full_name

        target_user.save()

        return Response(
            {
                "id": target_user.id,
                "email": target_user.email,
                "full_name": target_user.full_name,
                "is_active": target_user.is_active,
                "is_staff": target_user.is_staff,
                "is_superuser": target_user.is_superuser,
                "last_login": target_user.last_login,
            },
            status=status.HTTP_200_OK,
        )


class AdminUserActivityDetailView(APIView):
    """
    Returns full detailed activity overview for a specific customer or user,
    including order breakdown, cancellation statistics, and recent order history.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        if not request.user.is_staff:
            return Response({"detail": "Admin permission required."}, status=status.HTTP_403_FORBIDDEN)

        User = get_user_model()
        try:
            target_user = (
                User.objects.filter(pk=pk)
                .annotate(
                    total_orders=Count("orders", distinct=True),
                    completed_orders=Count(
                        "orders",
                        filter=Q(orders__status="completed"),
                        distinct=True,
                    ),
                    cancelled_orders=Count(
                        "orders",
                        filter=Q(orders__status="cancelled"),
                        distinct=True,
                    ),
                    pending_orders=Count(
                        "orders",
                        filter=Q(orders__status="pending"),
                        distinct=True,
                    ),
                    confirmed_orders=Count(
                        "orders",
                        filter=Q(orders__status__in=["confirmed", "processing"]),
                        distinct=True,
                    ),
                    total_spent=Coalesce(
                        Sum(
                            "orders__total",
                            filter=~Q(orders__status="cancelled"),
                        ),
                        0,
                        output_field=DecimalField(),
                    ),
                    last_order_at=Max("orders__created_at"),
                )
                .first()
            )
        except Exception:
            target_user = None

        if not target_user:
            return Response({"detail": "User not found."}, status=status.HTTP_404_NOT_FOUND)

        # Calculate cancellation rate and average order value
        total_orders = target_user.total_orders
        cancelled_orders = target_user.cancelled_orders
        valid_orders = total_orders - cancelled_orders
        cancellation_rate = (
            round((cancelled_orders / total_orders) * 100, 1) if total_orders > 0 else 0.0
        )
        total_spent = float(target_user.total_spent)
        avg_order_value = (
            round(total_spent / valid_orders, 2) if valid_orders > 0 else 0.0
        )

        from project_apps.orders.models import Order
        recent_orders = (
            Order.objects.filter(user=target_user)
            .prefetch_related("items")
            .order_by("-created_at")[:20]
        )

        orders_data = [
            {
                "id": str(o.id),
                "order_number": o.order_number,
                "created_at": o.created_at,
                "status": o.status,
                "payment_status": o.payment_status,
                "fulfillment_status": o.fulfillment_status,
                "total": str(o.total),
                "currency": o.currency,
                "item_count": o.items.count(),
            }
            for o in recent_orders
        ]

        return Response(
            {
                "user": {
                    "id": target_user.id,
                    "email": target_user.email,
                    "full_name": target_user.full_name,
                    "is_active": target_user.is_active,
                    "is_staff": target_user.is_staff,
                    "is_superuser": target_user.is_superuser,
                    "last_login": target_user.last_login,
                },
                "stats": {
                    "total_orders": total_orders,
                    "completed_orders": target_user.completed_orders,
                    "cancelled_orders": cancelled_orders,
                    "pending_orders": target_user.pending_orders,
                    "confirmed_orders": target_user.confirmed_orders,
                    "total_spent": str(target_user.total_spent),
                    "currency": "ETB",
                    "cancellation_rate": cancellation_rate,
                    "avg_order_value": avg_order_value,
                    "last_order_at": target_user.last_order_at,
                },
                "recent_orders": orders_data,
            },
            status=status.HTTP_200_OK,
        )


class RefreshTokenView(APIView):
    """
    Refresh the access token using the refresh_token stored in the HttpOnly cookie.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        refresh_token_str = request.COOKIES.get("refresh_token")
        if not refresh_token_str:
            return Response(
                {"detail": "No refresh token found."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        try:
            token = RefreshToken(refresh_token_str)

            # B7 FIX: derive the new refresh token from the validated token itself,
            # not from request.user (which is AnonymousUser at this point because
            # the old access token is expired and cookie auth returns None).
            if settings.SIMPLE_JWT.get("ROTATE_REFRESH_TOKENS", True):
                try:
                    token.blacklist()
                except AttributeError:
                    pass
                # Build a new refresh token for the user encoded in the old token
                User = get_user_model()
                user = User.objects.get(pk=token['user_id'])
                new_refresh = RefreshToken.for_user(user)
            else:
                new_refresh = token

            access_token = new_refresh.access_token
            secure = not settings.DEBUG

            response = Response({"message": "Token refreshed"}, status=status.HTTP_200_OK)
            response.set_cookie(
                "access_token",
                str(access_token),
                httponly=True,
                secure=secure,
                samesite="Lax",
                max_age=60 * 15,
                path="/",
            )
            response.set_cookie(
                "refresh_token",
                str(new_refresh),
                httponly=True,
                secure=secure,
                samesite="Lax",
                max_age=60 * 60 * 24 * 7,
                path="/",
            )
            return response

        except TokenError:
            return Response(
                {"detail": "Invalid or expired refresh token."},
                status=status.HTTP_401_UNAUTHORIZED,
            )


class LogoutView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        # AllowAny ensures logout succeeds and deletes cookies even if
        # the current access token is expired.
        refresh_token_str = request.COOKIES.get("refresh_token")

        response = Response({"message": "Logged out successfully"}, status=status.HTTP_200_OK)
        response.delete_cookie("access_token", path="/", samesite="Lax")
        response.delete_cookie("refresh_token", path="/", samesite="Lax")

        if refresh_token_str:
            try:
                token = RefreshToken(refresh_token_str)
                token.blacklist()
            except (TokenError, AttributeError):
                pass

        return response
