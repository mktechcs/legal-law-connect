"""
Cases App - Serializers
Converts Case model instances to/from JSON.
Three serializers, one per role:
  - CaseSerializer             : client (create / edit while PENDING) and all reads
  - CaseAdminUpdateSerializer  : admin (assign any lawyer, change status)
  - CaseLawyerUpdateSerializer : assigned lawyer (status only)
"""
from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import Case

User = get_user_model()

# Values the frontend may send when the client chooses "Let AI decide".
AUTO_CATEGORY_VALUES = {"", "AI", "AUTO", "AUTOMATIC", "LET_AI_DECIDE"}


class CaseSerializer(serializers.ModelSerializer):
    client_username = serializers.CharField(source="client.username", read_only=True)
    assigned_lawyer_username = serializers.CharField(
        source="assigned_lawyer.username", read_only=True, allow_null=True
    )
    # Clients may only pick a verified lawyer.
    assigned_lawyer = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(role="LAWYER", lawyer_profile__is_verified=True),
        required=False,
        allow_null=True,
    )

    class Meta:
        model = Case
        fields = (
            "id",
            "client",
            "client_username",
            "assigned_lawyer",
            "assigned_lawyer_username",
            "title",
            "description",
            "category",
            "classification_confidence",
            "status",
            "city",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "client",
            "client_username",
            "assigned_lawyer_username",
            "classification_confidence",
            "status",
            "created_at",
            "updated_at",
        )

    def to_internal_value(self, data):
        # Treat "", "AI", "auto" ... as "no category chosen" so the AI decides.
        data = data.copy()
        raw = data.get("category")
        if isinstance(raw, str):
            key = raw.strip().upper().replace(" ", "_")
            data["category"] = None if key in AUTO_CATEGORY_VALUES else key
        return super().to_internal_value(data)

    def validate_title(self, value):
        value = value.strip()
        if len(value) < 3:
            raise serializers.ValidationError("Title must be at least 3 characters.")
        return value

    def validate_description(self, value):
        value = value.strip()
        if len(value) < 10:
            raise serializers.ValidationError(
                "Please describe the case in at least 10 characters."
            )
        return value


class CaseAdminUpdateSerializer(CaseSerializer):
    """Admin can assign any lawyer and change the status."""

    assigned_lawyer = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(role="LAWYER"),
        required=False,
        allow_null=True,
    )

    class Meta(CaseSerializer.Meta):
        read_only_fields = tuple(
            f for f in CaseSerializer.Meta.read_only_fields if f != "status"
        )


class CaseLawyerUpdateSerializer(CaseSerializer):
    """The assigned lawyer can only move the case to In Progress / Resolved."""

    assigned_lawyer = serializers.PrimaryKeyRelatedField(read_only=True)

    class Meta(CaseSerializer.Meta):
        read_only_fields = tuple(f for f in CaseSerializer.Meta.fields if f != "status")

    def validate_status(self, value):
        allowed = {Case.Status.IN_PROGRESS, Case.Status.RESOLVED}
        if value not in allowed:
            raise serializers.ValidationError(
                "Lawyers can only mark a case as In Progress or Resolved."
            )
        return value