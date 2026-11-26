"""
Recommendations App - Views
GET /api/recommendations/<case_id>/          -> top 5 verified lawyers for the case
GET /api/recommendations/<case_id>/?all=1    -> all verified lawyers, best match first
Weights: Specialization 40%, Location 25%, Experience 20%, Fee 10%, Rating 5%.
"""
from django.db import transaction
from rest_framework import permissions
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.cases.models import Case
from apps.lawyers.models import LawyerProfile

from .models import Recommendation

MAX_EXPERIENCE_YEARS = 20
MAX_FEE = 10000
MAX_RATING = 5.00
TOP_N = 5

W_SPECIALIZATION = 40
W_LOCATION = 25
W_EXPERIENCE = 20
W_FEE = 10
W_RATING = 5


def score_lawyer(case, lawyer):
    """Weighted match score (0-100) between a case and a lawyer."""
    specialization = 100 if (case.category and lawyer.specialization == case.category) else 0
    location = (
        100
        if (case.city and lawyer.city and lawyer.city.strip().lower() == case.city.strip().lower())
        else 0
    )
    experience = min(lawyer.experience_years / MAX_EXPERIENCE_YEARS * 100, 100)
    fee = max(0, 100 - float(lawyer.consultation_fee) / MAX_FEE * 100)
    rating = min(float(lawyer.rating) / MAX_RATING * 100, 100)

    total = (
        specialization * W_SPECIALIZATION
        + location * W_LOCATION
        + experience * W_EXPERIENCE
        + fee * W_FEE
        + rating * W_RATING
    ) / 100
    return round(total, 2)


class RecommendationView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, case_id):
        try:
            case = Case.objects.get(pk=case_id, client=request.user)
        except Case.DoesNotExist:
            return Response({"detail": "Case not found."}, status=404)

        lawyers = LawyerProfile.objects.select_related("user").filter(is_verified=True)
        scored = [(lawyer, score_lawyer(case, lawyer)) for lawyer in lawyers]
        scored.sort(key=lambda pair: pair[1], reverse=True)

        self._save(case, scored)

        if request.query_params.get("all") != "1":
            scored = scored[:TOP_N]

        return Response(
            [
                {
                    "lawyer_id": lawyer.id,        # LawyerProfile id
                    "user_id": lawyer.user_id,     # User id (use this to assign the case)
                    "username": lawyer.user.username,
                    "specialization": lawyer.specialization,
                    "city": lawyer.city,
                    "experience_years": lawyer.experience_years,
                    "consultation_fee": str(lawyer.consultation_fee),
                    "rating": str(lawyer.rating),
                    "bio": lawyer.bio,
                    "score": score,
                }
                for lawyer, score in scored
            ]
        )

    @staticmethod
    def _save(case, scored):
        """Store scores with a few queries instead of one query per lawyer."""
        existing = {r.lawyer_id: r for r in Recommendation.objects.filter(case=case)}
        to_create, to_update = [], []
        for lawyer, score in scored:
            rec = existing.get(lawyer.id)
            if rec is None:
                to_create.append(Recommendation(case=case, lawyer=lawyer, score=score))
            else:
                rec.score = score
                to_update.append(rec)

        with transaction.atomic():
            if to_create:
                Recommendation.objects.bulk_create(to_create)
            if to_update:
                Recommendation.objects.bulk_update(to_update, ["score"])