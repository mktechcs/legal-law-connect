"""
Cases App - Views
List/create/edit legal cases, AI classification endpoint, and admin stats.
"""
import logging
from decimal import Decimal

from django.db.models import Count
from rest_framework import generics, permissions
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import SAFE_METHODS
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView

from .classifier import ClassifierUnavailable, classify_case_text
from .models import Case
from .serializers import (
    CaseAdminUpdateSerializer,
    CaseLawyerUpdateSerializer,
    CaseSerializer,
)

logger = logging.getLogger(__name__)

MIN_TEXT_LENGTH = 10
MAX_TEXT_LENGTH = 5000


def is_admin(user):
    return bool(user.is_staff or user.role == "ADMIN")


def is_lawyer(user):
    return user.role == "LAWYER"


def ai_fields(text):
    """Run the classifier. Returns Case fields, or None if it fails
    (so a classifier problem never blocks case submission)."""
    try:
        result = classify_case_text(text)
    except Exception:
        logger.exception("AI classification failed; case saved without AI category.")
        return None
    return {
        "category": result["category"],
        "classification_confidence": Decimal(str(result["confidence_percent"])),
    }


def category_fields(validated, instance=None):
    """Single place for the category rules, used by create and edit:
    - category chosen manually  -> keep it, no AI confidence
    - 'Let AI decide' / empty   -> classify the description
    - description edited, category not sent -> re-classify
    """
    has_key = "category" in validated
    if validated.get("category"):
        return {"classification_confidence": None}

    description = validated.get("description") or (instance.description if instance else "")
    wants_ai = instance is None or has_key
    description_changed = (
        instance is not None
        and not has_key
        and "description" in validated
        and validated["description"] != instance.description
    )
    if not (wants_ai or description_changed):
        return {}

    result = ai_fields(description)
    if result:
        return result
    return {"category": None, "classification_confidence": None} if wants_ai else {}


class CaseQuerysetMixin:
    """Admin sees all cases, lawyer sees assigned cases, client sees own cases."""

    def get_queryset(self):
        user = self.request.user
        qs = Case.objects.select_related("client", "assigned_lawyer").order_by("-created_at")
        if is_admin(user):
            return qs
        if is_lawyer(user):
            return qs.filter(assigned_lawyer=user)
        return qs.filter(client=user)


class CaseListCreateView(CaseQuerysetMixin, generics.ListCreateAPIView):
    """
    GET  /api/cases/  -> List my cases.
    POST /api/cases/  -> Submit a case. If category is empty / 'AI', the BERT model decides.
    """

    serializer_class = CaseSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        data = serializer.validated_data
        extra = category_fields(data)
        if data.get("assigned_lawyer"):
            extra["status"] = Case.Status.ASSIGNED
        serializer.save(client=self.request.user, **extra)


class CaseDetailView(CaseQuerysetMixin, generics.RetrieveUpdateAPIView):
    """
    GET   /api/cases/<id>/  -> Retrieve a case.
    PATCH /api/cases/<id>/  -> Client: edit while PENDING and no lawyer assigned.
                               Lawyer: update status. Admin: assign lawyer / status.
    """

    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_class(self):
        user = self.request.user
        if self.request.method in SAFE_METHODS:
            return CaseSerializer
        if is_admin(user):
            return CaseAdminUpdateSerializer
        if is_lawyer(user):
            return CaseLawyerUpdateSerializer
        return CaseSerializer

    def perform_update(self, serializer):
        user, case, data = self.request.user, serializer.instance, serializer.validated_data

        if is_lawyer(user):
            serializer.save()
            return

        locked = case.status != Case.Status.PENDING or case.assigned_lawyer_id
        if not is_admin(user) and locked:
            raise PermissionDenied(
                "This case can no longer be edited because a lawyer has been assigned."
            )

        extra = category_fields(data, case)
        if (
            data.get("assigned_lawyer")
            and "status" not in data
            and case.status == Case.Status.PENDING
        ):
            extra["status"] = Case.Status.ASSIGNED
        serializer.save(**extra)


class ClassifyThrottle(UserRateThrottle):
    scope = "classify"
    rate = "30/min"  # classification is CPU heavy


class ClassifyCaseView(APIView):
    """
    POST /api/cases/classify/  -> Classify case text into a category.
    Body: {"text": "case description here"}
    """

    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [ClassifyThrottle]

    def post(self, request):
        text = request.data.get("text", "")
        if not isinstance(text, str) or len(text.strip()) < MIN_TEXT_LENGTH:
            return Response(
                {"error": f"Please describe the case in at least {MIN_TEXT_LENGTH} characters."},
                status=400,
            )
        if len(text) > MAX_TEXT_LENGTH:
            return Response(
                {"error": f"Text is too long (maximum {MAX_TEXT_LENGTH} characters)."},
                status=400,
            )
        try:
            result = classify_case_text(text)
        except ClassifierUnavailable:
            logger.exception("Classifier model is not available")
            return Response(
                {"error": "AI classifier is not available right now. Please choose the category manually."},
                status=503,
            )
        except Exception:
            logger.exception("Classification failed")
            return Response(
                {"error": "Classification failed. Please try again or choose the category manually."},
                status=500,
            )
        return Response(result)


class CaseStatsView(APIView):
    """GET /api/cases/stats/  -> Admin dashboard stats (total, by category, by status)."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if not is_admin(request.user):
            return Response({"detail": "Not authorized."}, status=403)

        by_category = {
            (row["category"] or "UNCATEGORIZED"): row["count"]
            for row in Case.objects.values("category").annotate(count=Count("id"))
        }
        by_status = {
            row["status"]: row["count"]
            for row in Case.objects.values("status").annotate(count=Count("id"))
        }
        return Response(
            {
                "total_cases": Case.objects.count(),
                "by_category": by_category,
                "by_status": by_status,
            }
        )