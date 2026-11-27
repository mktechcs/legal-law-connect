# Legal Law Connect

An AI-assisted platform that helps people in Pakistan describe a legal problem, get a suggested case category from a fine-tuned BERT model, and be matched with a suitable verified lawyer. Clients and lawyers can then talk to each other inside the platform.

> **Not legal advice.** The AI only suggests a category. A qualified lawyer must confirm it. Do not rely on the output for any legal decision.

Final Year Project, BS Computer Science.

## Features

**Clients**
- Submit a case in English or Urdu. Choose a category or let the AI decide.
- See the AI category with a confidence score and a warning when the model is unsure.
- Edit a case while it is pending, get ranked lawyer recommendations and choose a lawyer.
- Private chat with the assigned lawyer. Conversations are saved and stay readable after the case is resolved.

**Lawyers**
- Create and edit a professional profile (specialization, city, experience, fee, bio).
- Review assigned cases, accept them and mark them resolved. Chat with clients.

**Admins**
- Platform statistics, user directory and lawyer verification. Only verified lawyers are shown and recommended.

**General**
- JWT authentication with automatic token refresh, role-based access (Client, Lawyer, Admin).
- Settings page with account details, professional profile and password change.
- Responsive interface with a collapsible sidebar.

## How the lawyer ranking works

```
Score = 0.40 x Specialization + 0.25 x Location + 0.20 x Experience + 0.10 x Fee + 0.05 x Rating
```

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, Axios |
| Backend | Django 5.1, Django REST Framework, SimpleJWT |
| AI | `bert-base-multilingual-cased` fine-tuned for 7 categories (PyTorch, Hugging Face Transformers) |
| Database | SQLite for local development, PostgreSQL (for example Neon) for online use |

Categories: Criminal, Civil, Family, Property, Corporate, Labour, Consumer.

## Project structure

```
LLC/
  backend/
    apps/accounts/         users, roles, login, profile, password change
    apps/lawyers/          lawyer profiles, verification, seed_lawyers command
    apps/cases/            cases, AI classifier, case chat
    apps/recommendations/  lawyer ranking
    legal_law_connect/     Django settings and URLs
    ml/                    trained model goes here (not in the repository)
    train.py, preprocess.py
  frontend/
    src/pages/             dashboards, lawyers list, messages, settings
    src/components/        sidebar layout, route guards
```

## Getting started (Windows, PowerShell)

Requirements: Python 3.13, Node.js 20 or newer, Git.

**1. Backend**
```powershell
cd backend
py -3.13 -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
python manage.py migrate
python manage.py createsuperuser
python manage.py seed_lawyers
python manage.py runserver
```

**2. Frontend** (second terminal)
```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```
Open http://localhost:5173. The API runs on http://127.0.0.1:8000.

**3. Roles.** Accounts created with `createsuperuser` must have the role set to ADMIN to open the admin dashboard:
```powershell
python manage.py shell -c "from apps.accounts.models import User; User.objects.filter(is_superuser=True).update(role='ADMIN')"
```

## Configuration

Copy `backend/.env.example` to `backend/.env`. By default the app uses SQLite. To use PostgreSQL, set `USE_POSTGRES=True` and fill in the `DB_*` values. Never commit `.env`.

## The AI model

The trained weights (about 700 MB) are not stored in Git. Place the model folder at `backend/ml/legal_bert_model` (it must contain `config.json`, `model.safetensors` and the tokenizer files). Without the model the app still works: new cases are saved without an AI category and the client can choose one manually.

## Demo data

`python manage.py seed_lawyers` creates 14 demo lawyers (two per category, usernames start with `demo_`). Their names, ratings and bios are **sample data**. Remove them before any public deployment:
```powershell
python manage.py seed_lawyers --remove
```

## Known limitations

- The current model was trained on a small dataset (195 cases) and reached about 67% accuracy on a small test split. Treat the category as a suggestion only.
- Larger training data collected so far is mostly English court judgments. Short informal text, Roman Urdu and Urdu are not yet evaluated and perform poorly.
- The Consumer category has very little real data.
- Chat refreshes by polling every few seconds, not by WebSockets.

## Responsible AI

- Case data must be anonymized and stored securely.
- Predictions always show a confidence score and a disclaimer.
- A human lawyer reviews and confirms the result. The system never promises legal outcomes.

## License

All rights reserved (academic project). Contact the authors for permission to reuse.