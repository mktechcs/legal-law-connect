"""
Lawyers App - Lawyer Profile Model
Stores lawyer-specific details used by the recommendation engine.
"""
from django.conf import settings
from django.db import models


class LawyerProfile(models.Model):
    """
    Extended profile for users with role=LAWYER.
    Linked one-to-one with the custom User model.
    """

    class Specialization(models.TextChoices):
        CRIMINAL = "CRIMINAL", "Criminal"
        CIVIL = "CIVIL", "Civil"
        FAMILY = "FAMILY", "Family"
        PROPERTY = "PROPERTY", "Property"
        CORPORATE = "CORPORATE", "Corporate"
        LABOUR = "LABOUR", "Labour"
        CONSUMER = "CONSUMER", "Consumer"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="lawyer_profile",
    )
    specialization = models.CharField(
        max_length=20,
        choices=Specialization.choices,
    )
    city = models.CharField(max_length=100)
    experience_years = models.PositiveIntegerField(default=0)
    consultation_fee = models.DecimalField(max_digits=10, decimal_places=2)
    rating = models.DecimalField(
        max_digits=3, decimal_places=2, default=0.00
    )  # e.g. 4.50 out of 5
    bio = models.TextField(blank=True, null=True)
    is_verified = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.user.username} - {self.specialization} ({self.city})"
        