"""
Accounts App - Serializers
Registration, profile display, profile update and password change.
"""
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .models import User

# Roles a visitor may pick at registration. ADMIN can never be self-assigned.
SELF_REGISTER_ROLES = (User.Role.CLIENT, User.Role.LAWYER)

PHONE_ALLOWED_CHARS = set("0123456789+-() ")


def clean_unique_email(value, exclude_user=None):
    """Strip the email and make sure no other account uses it (case-insensitive)."""
    value = (value or "").strip()
    if not value:
        return value
    qs = User.objects.filter(email__iexact=value)
    if exclude_user is not None:
        qs = qs.exclude(pk=exclude_user.pk)
    if qs.exists():
        raise serializers.ValidationError("An account with this email already exists.")
    return value


def clean_phone(value):
    """Allow digits, spaces and + - ( ) only, with 7 to 15 digits in total."""
    value = (value or "").strip()
    if not value:
        return value
    if any(ch not in PHONE_ALLOWED_CHARS for ch in value):
        raise serializers.ValidationError("Use digits, spaces and + - ( ) only.")
    digits = sum(ch.isdigit() for ch in value)
    if not 7 <= digits <= 15:
        raise serializers.ValidationError("Enter a valid phone number (7 to 15 digits).")
    return value


class UserRegisterSerializer(serializers.ModelSerializer):
    """
    Handles new user registration.
    Validates password strength and confirms password match.
    """

    password = serializers.CharField(
        write_only=True, required=True, validators=[validate_password]
    )
    password2 = serializers.CharField(write_only=True, required=True)

    class Meta:
        model = User
        fields = (
            "username",
            "email",
            "password",
            "password2",
            "role",
            "phone_number",
            "city",
        )

    def validate_role(self, value):
        if value not in SELF_REGISTER_ROLES:
            raise serializers.ValidationError("You can register only as a Client or a Lawyer.")
        return value

    def validate_email(self, value):
        return clean_unique_email(value)

    def validate_phone_number(self, value):
        return clean_phone(value)

    def validate(self, attrs):
        if attrs["password"] != attrs["password2"]:
            raise serializers.ValidationError(
                {"password": "Password fields didn't match."}
            )
        return attrs

    def create(self, validated_data):
        validated_data.pop("password2")
        user = User.objects.create_user(
            username=validated_data["username"],
            email=validated_data.get("email", ""),
            password=validated_data["password"],
            role=validated_data.get("role", User.Role.CLIENT),
            phone_number=validated_data.get("phone_number", ""),
            city=validated_data.get("city", ""),
        )
        return user


class UserProfileSerializer(serializers.ModelSerializer):
    """
    Returns user profile details (used after login or for /me/ endpoint).
    """

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "first_name",
            "last_name",
            "email",
            "role",
            "phone_number",
            "city",
            "date_joined",
            "is_staff",
        )
        read_only_fields = ("id", "date_joined", "is_staff")


class UserUpdateSerializer(serializers.ModelSerializer):
    """
    What a user may change about their own account.
    Username, role and staff flags are never editable here.
    """

    class Meta:
        model = User
        fields = ("first_name", "last_name", "email", "phone_number", "city")

    def validate_first_name(self, value):
        return (value or "").strip()

    def validate_last_name(self, value):
        return (value or "").strip()

    def validate_email(self, value):
        return clean_unique_email(value, exclude_user=self.instance)

    def validate_phone_number(self, value):
        return clean_phone(value)

    def validate_city(self, value):
        return (value or "").strip()


class ChangePasswordSerializer(serializers.Serializer):
    """Change password: requires the current password and a strong new one."""

    old_password = serializers.CharField(write_only=True, trim_whitespace=False)
    new_password = serializers.CharField(write_only=True, trim_whitespace=False)
    new_password2 = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_old_password(self, value):
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value

    def validate(self, attrs):
        user = self.context["request"].user
        if attrs["new_password"] != attrs["new_password2"]:
            raise serializers.ValidationError({"new_password2": "Password fields didn't match."})
        if attrs["new_password"] == attrs["old_password"]:
            raise serializers.ValidationError(
                {"new_password": "The new password must be different from the current one."}
            )
        try:
            validate_password(attrs["new_password"], user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"new_password": list(exc.messages)})
        return attrs

    def save(self, **kwargs):
        user = self.context["request"].user
        user.set_password(self.validated_data["new_password"])
        user.save(update_fields=["password", "updated_at"])
        return user