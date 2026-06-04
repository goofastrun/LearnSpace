"""
MVC – Controller layer: Auth & User views
Handles /api/auth/* and /api/users/* endpoints.
"""
from django.contrib.auth import get_user_model
from django.db.models import Count, Sum, Q
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.exceptions import TokenError

from apps.users.serializers import (
    RegisterSerializer, UserSerializer,
    UserUpdateSerializer, AdminUserUpdateSerializer,
)
from apps.bookings.models import Booking
from apps.courses.models import Course

User = get_user_model()


# ── Permissions ────────────────────────────────────────────
class IsAdmin(IsAuthenticated):
    def has_permission(self, request, view):
        return super().has_permission(request, view) and request.user.role == "admin"


class IsAdminOrInstructor(IsAuthenticated):
    def has_permission(self, request, view):
        return super().has_permission(request, view) and request.user.role in {"admin", "instructor"}


# ── Auth Controllers ───────────────────────────────────────
class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        user = serializer.save()
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email    = request.data.get("email", "").strip()
        password = request.data.get("password", "")

        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            return Response({"detail": "Invalid email or password"}, status=status.HTTP_401_UNAUTHORIZED)

        if not user.check_password(password):
            return Response({"detail": "Invalid email or password"}, status=status.HTTP_401_UNAUTHORIZED)

        if not user.is_active:
            return Response({"detail": "Account is disabled"}, status=status.HTTP_403_FORBIDDEN)

        refresh = RefreshToken.for_user(user)
        return Response({
            "access_token":  str(refresh.access_token),
            "refresh_token": str(refresh),
            "token_type":    "bearer",
        })


class RefreshView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        token_str = request.data.get("refresh_token", "")
        try:
            refresh = RefreshToken(token_str)
            return Response({
                "access_token":  str(refresh.access_token),
                "refresh_token": str(refresh),
                "token_type":    "bearer",
            })
        except TokenError as e:
            return Response({"detail": str(e)}, status=status.HTTP_401_UNAUTHORIZED)


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        token_str = request.data.get("refresh_token", "")
        try:
            RefreshToken(token_str).blacklist()
        except Exception:
            pass
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        serializer = UserUpdateSerializer(request.user, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(UserSerializer(request.user).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ── Admin User Controllers ────────────────────────────────
class UserListView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        users = User.objects.all().order_by("-created_at")
        return Response(UserSerializer(users, many=True).data)


class DashboardStatsView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        from django.db.models import DecimalField
        from django.db.models.functions import Coalesce
        total_courses  = Course.objects.count()
        total_bookings = Booking.objects.count()
        total_students = User.objects.filter(role="student").count()
        total_revenue  = Booking.objects.filter(status="confirmed").aggregate(
            total=Coalesce(Sum("amount_paid"), 0, output_field=DecimalField())
        )["total"]
        pending   = Booking.objects.filter(status="pending").count()
        confirmed = Booking.objects.filter(status="confirmed").count()

        return Response({
            "total_courses":    total_courses,
            "total_bookings":   total_bookings,
            "total_students":   total_students,
            "total_revenue":    total_revenue,
            "pending_bookings": pending,
            "confirmed_bookings": confirmed,
        })


class UserDetailView(APIView):
    permission_classes = [IsAdmin]

    def _get_user(self, pk):
        try:
            return User.objects.get(pk=pk)
        except User.DoesNotExist:
            return None

    def get(self, request, pk):
        user = self._get_user(pk)
        if not user:
            return Response({"detail": "User not found"}, status=404)
        return Response(UserSerializer(user).data)

    def patch(self, request, pk):
        user = self._get_user(pk)
        if not user:
            return Response({"detail": "User not found"}, status=404)
        serializer = AdminUserUpdateSerializer(user, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(UserSerializer(user).data)
        return Response(serializer.errors, status=400)

    def delete(self, request, pk):
        user = self._get_user(pk)
        if not user:
            return Response({"detail": "User not found"}, status=404)
        if str(user.id) == str(request.user.id):
            return Response({"detail": "Cannot delete yourself"}, status=400)
        user.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
