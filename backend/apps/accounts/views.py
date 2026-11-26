"""
Accounts App - Views
Registration, login (JWT), own profile (read/update), password change, admin user list.
"""
from rest_framework import generics, permissions
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import User
from .serializers import (
    ChangePasswordSerializer,
    UserProfileSerializer,
    UserRegisterSerializer,
    UserUpdateSerializer,
)


class RegisterView(generics.CreateAPIView):
    """
    POST /api/accounts/register/
    Creates a new Client or Lawyer account and returns JWT tokens.
    """

    queryset = User.objects.all()
    serializer_class = UserRegisterSerializer
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "user": UserProfileSerializer(user).data,
                "refresh": str(refresh),
                "access": str(refresh.access_token),
            }
        )


class LoginView(TokenObtainPairView):
    """
    POST /api/accounts/login/
    Authenticates a user with username + password, returns JWT tokens.
    Uses SimpleJWT's built-in view directly.
    """

    permission_classes = [permissions.AllowAny]
    authentication_classes = []


class MeView(APIView):
    """
    GET   /api/accounts/me/  -> the logged-in user's profile.
    PATCH /api/accounts/me/  -> update own name, email, phone and city.
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(UserProfileSerializer(request.user).data)

    def patch(self, request):
        serializer = UserUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(UserProfileSerializer(request.user).data)


class PasswordChangeThrottle(UserRateThrottle):
    """Slows down anyone trying to guess the current password."""

    scope = "password_change"
    rate = "5/min"


class ChangePasswordView(APIView):
    """
    POST /api/accounts/change-password/
    Body: {"old_password": "...", "new_password": "...", "new_password2": "..."}
    """

    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [PasswordChangeThrottle]

    def post(self, request):
        serializer = ChangePasswordSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"detail": "Password changed successfully."})


class AdminUserListView(generics.ListAPIView):
    """
    GET /api/accounts/users/  -> List all users (Admin only).
    """

    serializer_class = UserProfileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if not (user.role == "ADMIN" or user.is_staff):
            return User.objects.none()
        return User.objects.all().order_by("-date_joined")