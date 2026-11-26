# ⚖️ Legal Law Connect (LLC)

AI-Powered Legal Case Classification & Lawyer Recommendation Platform for Pakistan
**Final Year Project — FYP-II Implementation**

| | |
|---|---|
| **AI Model** | Fine-tuned multilingual BERT (case classification — 7 categories) |
| **Backend** | Django + Django REST Framework |
| **Frontend** | React.js (Vite) |
| **Database** | PostgreSQL |
| **Languages** | English + Urdu |

---

## 📂 Project Structure

```
LLC/
├── backend/                      # Django + DRF (API + AI + Database)
│   ├── manage.py
│   ├── requirements.txt
│   ├── .env.example              # copy → .env aur apni values daalo
│   └── legal_law_connect/        # project config (settings, urls)
│
├── frontend/                     # React.js (Vite)
│   ├── package.json
│   ├── .env.example
│   └── src/
│       ├── App.jsx               # backend connection test
│       └── api/client.js         # axios setup (JWT-ready)
│
└── README.md
```

---

## 🚀 Setup (Phase 0)

### Pehle ye install hona chahiye (ek baar):
- **Python 3.11+**
- **Node.js 18+**
- **PostgreSQL 14+**

---

### 🔹 Step 1 — PostgreSQL Database banao

PostgreSQL install karne ke baad, ek database banao:

```sql
CREATE DATABASE llc_db;
```

---

### 🔹 Step 2 — Backend chalao (Django)

```bash
cd backend

# Virtual environment banao aur activate karo
python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate     # Mac/Linux

# Dependencies install karo
pip install -r requirements.txt

# Environment file set karo
copy .env.example .env         # Windows
# cp .env.example .env         # Mac/Linux
# (.env kholo aur DB_PASSWORD apna postgres password daalo)

# Database tables banao
python manage.py migrate

# Server chalao
python manage.py runserver
```

➡️ Browser me kholo: **http://127.0.0.1:8000/api/**
Agar JSON me `"status": "ok"` dikhe — **backend chal raha hai! ✅**

---

### 🔹 Step 3 — Frontend chalao (React)

Naya terminal kholo:

```bash
cd frontend

# Dependencies install karo
npm install

# Environment file set karo
copy .env.example .env          # Windows
# cp .env.example .env          # Mac/Linux

# Dev server chalao
npm run dev
```

➡️ Browser me kholo: **http://localhost:5173/**
Agar green me **"✓ Backend connected"** dikhe — **frontend + backend dono jude hue hain! ✅**

---

## 🎤 Presentation ke liye (Phase 0 ka demo)

Jab university me present karo, ye bolna:

1. *"Humne industry-standard 3-tier architecture set up ki — React frontend, Django REST API backend, aur PostgreSQL database."*
2. *"Backend pe JWT-based authentication aur CORS pehle se configure hai, taake secure aur scalable rahe."*
3. *"Demo me dikhayenge ke frontend live API call karke backend se connect ho raha hai — yaani pura stack end-to-end working hai."*

---

## 🗺️ Roadmap

- ✅ **Phase 0** — Foundation & Setup *(complete)*
- ⬜ **Phase 1** — Database & Models (7 entities from ERD)
- ⬜ **Phase 2** — Authentication & Roles (Client / Lawyer)
- ⬜ **Phase 3** — AI Case Classification (BERT) ⭐
- ⬜ **Phase 4** — Recommendation Engine (weighted scoring)
- ⬜ **Phase 5** — Backend API Integration
- ⬜ **Phase 6** — Frontend Pages (React)
- ⬜ **Phase 7** — Integration & Testing
- ⬜ **Phase 8** — Deployment & FYP-II Docs
