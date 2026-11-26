"""
Recommendations App - Stores AI matching results.
Each recommendation links a Case to a ranked LawyerProfile with a score.
"""
from django.db import models

from apps.cases.models import Case
from apps.lawyers.models import LawyerProfile


class Recommendation(models.Model):
    """
    AI recommendation result — a lawyer scored for a specific case.
    Higher score = better match.
    """
    case = models.ForeignKey(
        Case, on_delete=models.CASCADE, related_name="recommendations"
    )
    lawyer = models.ForeignKey(
        LawyerProfile, on_delete=models.CASCADE, related_name="recommendations"
    )
    score = models.FloatField(help_text="Weighted match score (0-100).")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-score"]
        unique_together = ("case", "lawyer")

    def __str__(self):
        return f"{self.lawyer.user.username} -> Case#{self.case.id} ({self.score:.1f})"
