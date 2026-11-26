import os
import sys
import threading

from django.apps import AppConfig


class CasesConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.cases"

    def ready(self):
        """Preload the BERT model in the background when runserver starts.
        Disable with CLASSIFIER_WARMUP=0 in .env."""
        if os.getenv("CLASSIFIER_WARMUP", "1") != "1":
            return
        # runserver starts two processes (autoreloader); only the child serves requests.
        if "runserver" not in sys.argv or os.environ.get("RUN_MAIN") != "true":
            return

        from .classifier import warm_up

        threading.Thread(target=warm_up, name="classifier-warmup", daemon=True).start()