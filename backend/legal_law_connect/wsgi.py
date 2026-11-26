"""WSGI config for Legal Law Connect."""
import os
from django.core.wsgi import get_wsgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "legal_law_connect.settings")
application = get_wsgi_application()
