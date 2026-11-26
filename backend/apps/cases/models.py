"""
Cases App - Legal Case Model
Stores case details submitted by clients, including AI classification results.
"""
from django.conf import settings
from django.db import models


class Case(models.Model):
    """
    Represents a legal case submitted by a client.
    The 'category' field is auto-filled by the BERT classification model,
    but can be confirmed/overridden by an admin or the assigned lawyer.
    """

    class Category(models.TextChoices):
        CRIMINAL = "CRIMINAL", "Criminal"
        CIVIL = "CIVIL", "Civil"
        FAMILY = "FAMILY", "Family"
        PROPERTY = "PROPERTY", "Property"
        CORPORATE = "CORPORATE", "Corporate"
        LABOUR = "LABOUR", "Labour"
        CONSUMER = "CONSUMER", "Consumer"

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        ASSIGNED = "ASSIGNED", "Assigned"
        IN_PROGRESS = "IN_PROGRESS", "In Progress"
        RESOLVED = "RESOLVED", "Resolved"
        CLOSED = "CLOSED", "Closed"

    client = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="submitted_cases",
    )
    assigned_lawyer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name="assigned_cases",
        null=True,
        blank=True,
    )
    title = models.CharField(max_length=255)
    description = models.TextField(
        help_text="Full case description submitted by the client, used for AI classification."
    )
    category = models.CharField(
        max_length=20,
        choices=Category.choices,
        blank=True,
        null=True,
        help_text="Auto-filled by the BERT classification model.",
    )
    classification_confidence = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        blank=True,
        null=True,
        help_text="Confidence score (%) returned by the classification model.",
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )
    city = models.CharField(max_length=100, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.title} ({self.category or 'Uncategorized'})"

    

class CaseMessage(models.Model):
    """One chat message between the client and the assigned lawyer of a case."""

    case = models.ForeignKey(Case, on_delete=models.CASCADE, related_name="messages")
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="case_messages",
    )
    text = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]
        indexes = [models.Index(fields=["case", "id"])]

    def __str__(self):
        return f"{self.sender} on case {self.case_id}: {self.text[:30]}"