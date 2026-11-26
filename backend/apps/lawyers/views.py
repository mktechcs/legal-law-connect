"""
Lawyers App - Views
Public list (verified lawyers only), own profile (/me/), owner-only editing,
admin list of all profiles and admin verification.
"""
from django.db import IntegrityError, transaction
from rest_framework import generics, permissions
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response

from .models import LawyerProfile
from .serializers import LawyerProfileSerializer

PROFILE_EXISTS = "A lawyer profile already exists for this account."


def is_admin(user):
    return bool(user.is_staff or user.role == "ADMIN")


def sync_user_city(profile):
    """Keep the account's city equal to the lawyer's professional city."""
    user = profile.user
    if user.city != profile.city:
        user.city = profile.city
        user.save(update_fields=["city", "updated_at"])


class IsAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and is_admin(request.user))


class IsOwnerOrAdmin(permissions.BasePermission):
    """
    Reading: a verified profile is public; an unverified one only for its owner or an admin.
    Writing: the profile owner or an admin only.
    """

    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        user = request.user
        is_owner_or_admin = bool(
            user and user.is_authenticated and (obj.user_id == user.id or is_admin(user))
        )
        if request.method in permissions.SAFE_METHODS:
            return obj.is_verified or is_owner_or_admin
        return is_owner_or_admin


class LawyerListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/lawyers/  -> verified lawyers only (public).
    POST /api/lawyers/  -> Create my lawyer profile (lawyer accounts only, one per account).
    """

    queryset = (
        LawyerProfile.objects.select_related("user")
        .filter(is_verified=True)
        .order_by("-rating", "-experience_years", "id")
    )
    serializer_class = LawyerProfileSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.IsAuthenticated()]
        return [permissions.AllowAny()]

    def perform_create(self, serializer):
        user = self.request.user
        if user.role != "LAWYER":
            raise PermissionDenied("Only lawyer accounts can create a lawyer profile.")
        if LawyerProfile.objects.filter(user=user).exists():
            raise ValidationError({"detail": PROFILE_EXISTS})
        try:
            with transaction.atomic():
                profile = serializer.save(user=user)
        except IntegrityError:
            raise ValidationError({"detail": PROFILE_EXISTS})
        sync_user_city(profile)


class AdminLawyerListView(generics.ListAPIView):
    """GET /api/lawyers/all/ -> every lawyer profile, unverified first (admin only)."""

    queryset = LawyerProfile.objects.select_related("user").order_by("is_verified", "-created_at")
    serializer_class = LawyerProfileSerializer
    permission_classes = [IsAdmin]


class MyLawyerProfileView(generics.RetrieveUpdateAPIView):
    """
    GET   /api/lawyers/me/  -> my own lawyer profile (404 if I have not created one yet).
    PATCH /api/lawyers/me/  -> update my own profile.
    """

    serializer_class = LawyerProfileSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        try:
            return LawyerProfile.objects.select_related("user").get(user=self.request.user)
        except LawyerProfile.DoesNotExist:
            raise NotFound("You have not created a lawyer profile yet.")

    def perform_update(self, serializer):
        sync_user_city(serializer.save())


class LawyerDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET    /api/lawyers/<id>/  -> one lawyer profile (public if verified).
    PUT/PATCH                  -> owner or admin only.
    DELETE                     -> admin only.
    """

    queryset = LawyerProfile.objects.select_related("user").all()
    serializer_class = LawyerProfileSerializer
    permission_classes = [IsOwnerOrAdmin]

    def perform_update(self, serializer):
        sync_user_city(serializer.save())

    def perform_destroy(self, instance):
        if not is_admin(self.request.user):
            raise PermissionDenied("Only an admin can delete a lawyer profile.")
        instance.delete()


class VerifyLawyerView(generics.UpdateAPIView):
    """
    PATCH /api/lawyers/<id>/verify/  -> Toggle a lawyer's verification status (Admin only).
    Body: {"is_verified": true}
    """

    queryset = LawyerProfile.objects.all()
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, *args, **kwargs):
        if not is_admin(request.user):
            return Response({"detail": "Not authorized."}, status=403)

        value = request.data.get("is_verified", True)
        if not isinstance(value, bool):
            return Response({"is_verified": ["Must be true or false."]}, status=400)

        lawyer = self.get_object()
        lawyer.is_verified = value
        lawyer.save(update_fields=["is_verified", "updated_at"])
        return Response(LawyerProfileSerializer(lawyer).data)