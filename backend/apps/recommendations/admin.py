from django.contrib import admin
from .models import Recommendation


@admin.register(Recommendation)
class RecommendationAdmin(admin.ModelAdmin):
    list_display = ("case", "lawyer", "score", "created_at")
    list_filter = ("created_at",)
    ordering = ("-score",)
