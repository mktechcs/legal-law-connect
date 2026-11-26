"""
Seed demo lawyers for development and presentations.

    python manage.py seed_lawyers                      create / refresh 14 demo lawyers
    python manage.py seed_lawyers --password "Xyz@123" use your own demo password
    python manage.py seed_lawyers --remove             delete all demo lawyers again

Safe to run many times (it updates instead of duplicating).
Demo accounts use the username prefix "demo_" and an @example.com email.
Ratings and bios are SAMPLE data. Say so in your documentation and presentation.
"""
from decimal import Decimal

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.lawyers.models import LawyerProfile

User = get_user_model()

PREFIX = "demo_"
EMAIL_DOMAIN = "example.com"  # reserved domain, never a real mailbox
DEFAULT_PASSWORD = "Demo@12345"

# (username, first name, last name, specialization, city, years, fee PKR, rating, bio)
DEMO_LAWYERS = [
    ("demo_criminal_1", "Hamza", "Qureshi", "CRIMINAL", "Islamabad", 12, 6000, "4.70",
     "Criminal defence lawyer handling bail, trial and appeal matters before sessions courts and the High Court."),
    ("demo_criminal_2", "Bilal", "Chaudhry", "CRIMINAL", "Lahore", 7, 4000, "4.30",
     "Practises in criminal trials and bail applications with a focus on FIR quashment and appeals."),
    ("demo_civil_1", "Saad", "Mirza", "CIVIL", "Rawalpindi", 10, 5000, "4.50",
     "Civil litigation including suits for recovery, declaration and injunction, and civil appeals and revisions."),
    ("demo_civil_2", "Zeeshan", "Abbasi", "CIVIL", "Karachi", 5, 3000, "4.10",
     "Handles civil suits, contract disputes and execution proceedings in district courts."),
    ("demo_family_1", "Ayesha", "Siddiqui", "FAMILY", "Islamabad", 9, 4500, "4.80",
     "Family law practitioner: khula, divorce, maintenance, dower, guardianship and child custody."),
    ("demo_family_2", "Mehwish", "Rana", "FAMILY", "Lahore", 6, 3500, "4.40",
     "Represents clients in family courts in matters of marriage dissolution, maintenance and custody."),
    ("demo_property_1", "Usman", "Gillani", "PROPERTY", "Lahore", 14, 7000, "4.60",
     "Property and land disputes: possession, title, partition, ejectment, pre-emption and land acquisition."),
    ("demo_property_2", "Faizan", "Khattak", "PROPERTY", "Peshawar", 8, 4000, "4.20",
     "Advises on sale agreements, mutation, tenancy and specific performance of property contracts."),
    ("demo_corporate_1", "Hira", "Anwar", "CORPORATE", "Karachi", 11, 8000, "4.70",
     "Corporate and commercial law: company formation, SECP compliance, contracts and shareholder disputes."),
    ("demo_corporate_2", "Taimoor", "Sheikh", "CORPORATE", "Islamabad", 6, 5500, "4.30",
     "Supports start-ups and SMEs with company registration, agreements and regulatory filings."),
    ("demo_labour_1", "Nadia", "Hussain", "LABOUR", "Faisalabad", 9, 3500, "4.40",
     "Labour and service matters: wrongful termination, dues, service tribunal appeals and industrial relations."),
    ("demo_labour_2", "Kamran", "Baloch", "LABOUR", "Quetta", 5, 2500, "4.00",
     "Assists employees and employers in service disputes, reinstatement claims and labour court cases."),
    ("demo_consumer_1", "Sana", "Javed", "CONSUMER", "Multan", 7, 3000, "4.50",
     "Consumer protection cases: defective products, deficient services and refund or compensation claims."),
    ("demo_consumer_2", "Rizwan", "Akhtar", "CONSUMER", "Rawalpindi", 4, 2000, "4.20",
     "Handles consumer court complaints, legal notices and settlement of consumer disputes."),
]


class Command(BaseCommand):
    help = "Create (or remove) demo lawyers for development and presentations."

    def add_arguments(self, parser):
        parser.add_argument("--password", default=DEFAULT_PASSWORD,
                            help=f"Password for the demo accounts (default: {DEFAULT_PASSWORD}).")
        parser.add_argument("--remove", action="store_true",
                            help="Delete all demo lawyers instead of creating them.")
        parser.add_argument("--force", action="store_true",
                            help="Allow running when DEBUG is False (not recommended).")

    def handle(self, *args, **options):
        if not settings.DEBUG and not options["force"]:
            raise CommandError(
                "DEBUG is False. Demo accounts with a known password must not be created on a "
                "live site. Use --force only if you really mean it."
            )
        if options["remove"]:
            self.remove()
        else:
            self.create(options["password"])

    @transaction.atomic
    def create(self, password):
        made = updated = 0
        for username, first, last, spec, city, years, fee, rating, bio in DEMO_LAWYERS:
            user, user_created = User.objects.get_or_create(
                username=username,
                defaults={
                    "email": f"{username}@{EMAIL_DOMAIN}",
                    "first_name": first,
                    "last_name": last,
                    "role": User.Role.LAWYER,
                    "phone_number": f"+92 300 {abs(hash(username)) % 9000000 + 1000000}",
                    "city": city,
                },
            )
            if user_created:
                user.set_password(password)
                user.save()

            _, profile_created = LawyerProfile.objects.update_or_create(
                user=user,
                defaults={
                    "specialization": spec,
                    "city": city,
                    "experience_years": years,
                    "consultation_fee": Decimal(fee),
                    "rating": Decimal(rating),
                    "bio": bio,
                    "is_verified": True,
                },
            )
            if user_created or profile_created:
                made += 1
            else:
                updated += 1

        self.stdout.write(self.style.SUCCESS(
            f"Done: {made} created, {updated} refreshed ({len(DEMO_LAWYERS)} demo lawyers, all verified)."
        ))
        self.stdout.write(f"Login with any 'demo_...' username. Password: {password}")
        self.stdout.write(self.style.WARNING(
            "Ratings and bios are sample data. Mention this in your documentation and demo. "
            "Remove them before any public deployment: python manage.py seed_lawyers --remove"
        ))

    @transaction.atomic
    def remove(self):
        qs = User.objects.filter(
            username__startswith=PREFIX,
            email__endswith=f"@{EMAIL_DOMAIN}",
            role=User.Role.LAWYER,
        )
        count = qs.count()
        qs.delete()  # profiles are deleted with their users
        self.stdout.write(self.style.SUCCESS(f"Removed {count} demo lawyer account(s)."))