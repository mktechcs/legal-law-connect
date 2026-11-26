"""
Lawyers App - Serializers
Converts LawyerProfile model instances to/from JSON.
"""
from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import LawyerProfile

User = get_user_model()

MAX_EXPERIENCE_YEARS = 70
MAX_FEE = 1_000_000
MAX_BIO_LENGTH = 1500


class LawyerPublicUserSerializer(serializers.ModelSerializer):
    """The public lawyer list is open to everyone, so it shows only the name.
    Email, phone number and staff flags stay private."""

    class Meta:
        model = User
        fields = ("id", "username", "first_name", "last_name")


class LawyerProfileSerializer(serializers.ModelSerializer):
    """
    Full lawyer profile representation.
    Rating, verification and the owner are controlled by the server, never by the client.
    """

    user_detail = LawyerPublicUserSerializer(source="user", read_only=True)

    class Meta:
        model = LawyerProfile
        fields = (
            "id",
            "user",
            "user_detail",
            "specialization",
            "city",
            "experience_years",
            "consultation_fee",
            "rating",
            "bio",
            "is_verified",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "user", "rating", "is_verified", "created_at", "updated_at")

    def validate_city(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("City is required.")
        return value

    def validate_experience_years(self, value):
        if value > MAX_EXPERIENCE_YEARS:
            raise serializers.ValidationError(
                f"Experience cannot be more than {MAX_EXPERIENCE_YEARS} years."
            )
        return value

    def validate_consultation_fee(self, value):
        if value < 0:
            raise serializers.ValidationError("Fee cannot be negative.")
        if value > MAX_FEE:
            raise serializers.ValidationError(f"Fee cannot be more than {MAX_FEE:,}.")
        return value

    def validate_bio(self, value):
        value = (value or "").strip()
        if len(value) > MAX_BIO_LENGTH:
            raise serializers.ValidationError(
                f"Bio can have at most {MAX_BIO_LENGTH} characters."
            )
        return value