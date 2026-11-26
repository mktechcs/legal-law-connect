#!/usr/bin/env python
"""Django's command-line utility for administrative tasks."""
import os
import sys


def main():
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "legal_law_connect.settings")
    try:
        from django.core.management import execute_from_command_line
    except ImportError as exc:
        raise ImportError(
            "Couldn't import Django. Kya aap ne virtual environment activate kiya "
            "aur 'pip install -r requirements.txt' chalaya hai?"
        ) from exc
    execute_from_command_line(sys.argv)


if __name__ == "__main__":
    main()
