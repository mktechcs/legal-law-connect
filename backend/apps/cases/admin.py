from django.contrib import admin
from .models import Case


@admin.register(Case)
class CaseAdmin(admin.ModelAdmin):
    """Admin configuration for legal cases."""

    list_display = (
        "title",
        "client",
        "assigned_lawyer",
        "category",
        "status",
        "city",
        "created_at",
    )
    list_filter = ("category", "status", "city")
    search_fields = ("title", "description")