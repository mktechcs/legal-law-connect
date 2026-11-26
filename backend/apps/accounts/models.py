"""
Accounts App - Custom User Model
Supports three roles: Client, Lawyer, Admin.
"""
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """
    Custom User model extending Django's AbstractUser.
    Adds a role field to distinguish Clients, Lawyers, and Admins.
    """

    class Role(models.TextChoices):
        CLIENT = "CLIENT", "Client"
        LAWYER = "LAWYER", "Lawyer"
        ADMIN = "ADMIN", "Admin"

    role = models.CharField(
        max_length=10,
        choices=Role.choices,
        default=Role.CLIENT,
        help_text="Defines whether the user is a Client, Lawyer, or Admin.",
    )
    phone_number = models.CharField(max_length=20, blank=True, null=True)
    city = models.CharField(max_length=100, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.username} ({self.role})" 