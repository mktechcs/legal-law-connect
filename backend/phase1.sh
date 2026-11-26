#!/bin/bash
# ============================================================
#  Legal Law Connect — PHASE 1: Database & Models
#  Chalane ka tareeqa:  backend folder ke andar terminal me ->
#      bash phase1.sh
# ============================================================

set -e

echo ""
echo "==> Phase 1 setup shuru..."
echo ""

# venv ensure (agar already active hai to koi farq nahi)
source venv/bin/activate 2>/dev/null || true

# PostgreSQL start + fresh database (custom User ke liye zaroori; abhi data nahi hai to safe)
echo "==> Database reset ho raha hai..."
open -a Postgres 2>/dev/null || true
sleep 3
dropdb llc_db 2>/dev/null || true
createdb llc_db

# 4 apps banao
echo "==> Apps ban rahe hain..."
for app in accounts cases lawyers recommendations; do
  rm -rf "$app"
  python manage.py startapp "$app"
done

# ---------------- accounts/models.py ----------------
cat > accounts/models.py << 'PYEOF'
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """Custom user — sab users (client, lawyer, admin) yahan."""

    class Role(models.TextChoices):
        CLIENT = "CLIENT", "Client"
        LAWYER = "LAWYER", "Lawyer"
        ADMIN = "ADMIN", "Admin"

    role = models.CharField(max_length=10, choices=Role.choices, default=Role.CLIENT)
    phone = models.CharField(max_length=20, blank=True)
    city = models.CharField(max_length=100, blank=True)

    def __str__(self):
        return f"{self.username} ({self.role})"
PYEOF

cat > accounts/admin.py << 'PYEOF'
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User

admin.site.register(User, UserAdmin)
PYEOF

# ---------------- cases/models.py ----------------
cat > cases/models.py << 'PYEOF'
from django.conf import settings
from django.db import models


class Category(models.Model):
    """7 legal categories: Criminal, Civil, Family, Property, Corporate, Labour, Consumer."""
    name = models.CharField(max_length=50, unique=True)
    description = models.TextField(blank=True)

    class Meta:
        verbose_name_plural = "Categories"

    def __str__(self):
        return self.name


class Case(models.Model):
    """Client ka submit kiya hua legal case."""

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        CLASSIFIED = "CLASSIFIED", "Classified"
        MATCHED = "MATCHED", "Matched"
        CLOSED = "CLOSED", "Closed"

    client = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="cases"
    )
    title = models.CharField(max_length=200)
    description = models.TextField()
    language = models.CharField(max_length=10, default="en")  # en / ur
    predicted_category = models.ForeignKey(
        Category, on_delete=models.SET_NULL, null=True, blank=True, related_name="cases"
    )
    confidence = models.FloatField(null=True, blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title
PYEOF

cat > cases/admin.py << 'PYEOF'
from django.contrib import admin
from .models import Category, Case

admin.site.register(Category)
admin.site.register(Case)
PYEOF

# ---------------- lawyers/models.py ----------------
cat > lawyers/models.py << 'PYEOF'
from django.conf import settings
from django.db import models

from cases.models import Category


class LawyerProfile(models.Model):
    """Lawyer ki extra details — recommendation scoring ke liye."""
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="lawyer_profile"
    )
    specializations = models.ManyToManyField(Category, related_name="lawyers")
    city = models.CharField(max_length=100)
    experience_years = models.PositiveIntegerField(default=0)
    fee = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    rating = models.FloatField(default=0)  # 0 - 5
    bio = models.TextField(blank=True)
    is_verified = models.BooleanField(default=False)

    def __str__(self):
        return f"Adv. {self.user.get_full_name() or self.user.username}"
PYEOF

cat > lawyers/admin.py << 'PYEOF'
from django.contrib import admin
from .models import LawyerProfile

admin.site.register(LawyerProfile)
PYEOF

# ---------------- recommendations/models.py ----------------
cat > recommendations/models.py << 'PYEOF'
from django.db import models

from cases.models import Case
from lawyers.models import LawyerProfile


class Recommendation(models.Model):
    """AI matching ka result — case ke liye scored lawyer."""
    case = models.ForeignKey(Case, on_delete=models.CASCADE, related_name="recommendations")
    lawyer = models.ForeignKey(
        LawyerProfile, on_delete=models.CASCADE, related_name="recommendations"
    )
    score = models.FloatField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-score"]

    def __str__(self):
        return f"{self.lawyer} -> {self.case} ({self.score:.2f})"
PYEOF

cat > recommendations/admin.py << 'PYEOF'
from django.contrib import admin
from .models import Recommendation

admin.site.register(Recommendation)
PYEOF

# ---------------- settings.py (apps register + custom user) ----------------
cat > legal_law_connect/settings.py << 'PYEOF'
"""
Legal Law Connect (LLC) - Django Settings
Phase 1: Foundation + database models (custom User + domain models).
"""

import os
from datetime import timedelta
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

# ===== Security =====
SECRET_KEY = os.getenv("SECRET_KEY", "dev-insecure-key-change-me")
DEBUG = os.getenv("DEBUG", "True") == "True"
ALLOWED_HOSTS = os.getenv("ALLOWED_HOSTS", "127.0.0.1,localhost").split(",")

# ===== Applications =====
INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",

    # Third-party apps
    "rest_framework",
    "rest_framework_simplejwt",
    "corsheaders",

    # Local apps (Phase 1)
    "accounts",
    "cases",
    "lawyers",
    "recommendations",
]

# Custom user model (Phase 1)
AUTH_USER_MODEL = "accounts.User"

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "legal_law_connect.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "legal_law_connect.wsgi.application"

# ===== Database (PostgreSQL) =====
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.getenv("DB_NAME", "llc_db"),
        "USER": os.getenv("DB_USER", "postgres"),
        "PASSWORD": os.getenv("DB_PASSWORD", ""),
        "HOST": os.getenv("DB_HOST", "127.0.0.1"),
        "PORT": os.getenv("DB_PORT", "5432"),
    }
}

# ===== Password validation =====
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# ===== Internationalization =====
LANGUAGE_CODE = "en-us"
TIME_ZONE = "Asia/Karachi"
USE_I18N = True
USE_TZ = True

# ===== Static & Media =====
STATIC_URL = "static/"
MEDIA_URL = "media/"
MEDIA_ROOT = BASE_DIR / "media"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# ===== Django REST Framework =====
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticatedOrReadOnly",
    ),
    "DEFAULT_RENDERER_CLASSES": (
        "rest_framework.renderers.JSONRenderer",
        "rest_framework.renderers.BrowsableAPIRenderer",
    ),
}

# ===== JWT =====
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=60),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "AUTH_HEADER_TYPES": ("Bearer",),
}

# ===== CORS =====
CORS_ALLOWED_ORIGINS = [
    os.getenv("FRONTEND_URL", "http://localhost:5173"),
    "http://127.0.0.1:5173",
]
PYEOF

# Migrations banao
echo "==> Migrations ban rahi hain..."
python manage.py makemigrations

# 7 categories ko auto-seed karne wali migration
cat > cases/migrations/0002_seed_categories.py << 'PYEOF'
from django.db import migrations

CATEGORIES = [
    "Criminal", "Civil", "Family", "Property",
    "Corporate", "Labour", "Consumer",
]


def add_categories(apps, schema_editor):
    Category = apps.get_model("cases", "Category")
    for name in CATEGORIES:
        Category.objects.get_or_create(name=name)


def remove_categories(apps, schema_editor):
    Category = apps.get_model("cases", "Category")
    Category.objects.filter(name__in=CATEGORIES).delete()


class Migration(migrations.Migration):
    dependencies = [("cases", "0001_initial")]
    operations = [migrations.RunPython(add_categories, remove_categories)]
PYEOF

# Database me apply karo
echo "==> Database me tables ban rahi hain..."
python manage.py migrate

# Admin login banao (non-interactive)
python manage.py shell << 'PYEOF'
from accounts.models import User
if not User.objects.filter(username="admin").exists():
    User.objects.create_superuser("admin", "admin@llc.com", "admin12345", role="ADMIN")
    print(">> Admin login banaya: username=admin  password=admin12345")
else:
    print(">> Admin login pehle se mojood hai")
PYEOF

echo ""
echo "=================================================="
echo "   PHASE 1 COMPLETE!  (zero errors)"
echo "   5 models bane: User, Category, Case,"
echo "                  LawyerProfile, Recommendation"
echo "   7 categories database me seed ho gayi"
echo "   Admin panel: http://127.0.0.1:8000/admin/"
echo "        username: admin   password: admin12345"
echo "=================================================="
echo ""
echo "Ab server chalao:   python manage.py runserver"
