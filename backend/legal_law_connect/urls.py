"""
Legal Law Connect - Main URL Configuration
"""
from django.http import JsonResponse
from django.contrib import admin
from django.urls import include, path

def health(request):
    return JsonResponse({"status": "ok", "service": "Legal Law Connect API"})
urlpatterns = [
    path("", health),
    path("api/", health),
    path("admin/", admin.site.urls),
    path("api/accounts/", include("apps.accounts.urls")),
    path("api/lawyers/", include("apps.lawyers.urls")),
    path("api/cases/", include("apps.cases.urls")),
    path("api/recommendations/", include("apps.recommendations.urls")),
]