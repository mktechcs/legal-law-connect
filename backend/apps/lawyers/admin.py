from django.contrib import admin
from .models import LawyerProfile


@admin.register(LawyerProfile)
class LawyerProfileAdmin(admin.ModelAdmin):
    """Admin configuration for lawyer profiles."""

    list_display = (
        "user",
        "specialization",
        "city",
        "experience_years",
        "consultation_fee",
        "rating",
        "is_verified",
    )
    list_filter = ("specialization", "city", "is_verified")
    search_fields = ("user__username", "user__email")