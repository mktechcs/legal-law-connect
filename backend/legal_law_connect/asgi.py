"""ASGI config for Legal Law Connect."""
import os
from django.core.asgi import get_asgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "legal_law_connect.settings")
application = get_asgi_application()
