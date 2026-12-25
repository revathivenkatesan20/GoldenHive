# GoldenHive Market

Interactive **3D mini supermarket** and full-stack online grocery storefront built with **React**, **TypeScript**, **Three.js**, **FastAPI**, and **PostgreSQL**.

Features real **Razorpay** checkout verification, multi-mode **WhatsApp** order notifications (free one-tap `wa.me` / desktop / copy receipts + optional Twilio Sandbox & Meta Cloud API automation), dedicated **Profile / Orders / Track** pages, and a role-gated **Admin Console** with live sales analytics and CSV exports.

---

## Features

- **Interactive 3D Landing Page** — Browse aisles in a Three.js golden-ratio mini supermarket alongside an animated promise showcase.
- **Full Storefront & Catalog** — 10 categories, variant/size pickers, stock indicators, instant search, offers/coupons, rewards, and animated heart-burst favourites.
- **Cart & Razorpay Checkout** — Server-calculated totals, free delivery threshold (₹599), coupon & freebie validation, COD option, and real Razorpay order creation with HMAC-SHA256 signature verification.
- **WhatsApp Order Notifications**
  - **Free mode (default, ₹0):** Full itemized receipts (greeting, items, subtotal, discount, delivery, total, **Track your order**, and **Continue shopping** links) via reused WhatsApp Web tab, WhatsApp Desktop (`whatsapp://`) button, and one-click **Copy**.
  - **Optional automation:** Built-in support for **Twilio WhatsApp Sandbox** (takes priority when configured) and **Meta WhatsApp Cloud API**, with automatic fallback to manual free buttons on errors.
- **Customer Account Pages** — Redesigned split-panel **Sign In / Register** modal, `/profile` with GPS current-location address lookup (OpenStreetMap Nominatim), `/orders` history, and `/track` guest/customer order timeline.
- **Role-Based Admin Console (`/admin`)** — Hidden from customers; accessible via unified email/password sign-in (`role='admin'`) or owner passcode. Manage products, categories, orders, statuses, customers, WhatsApp alerts, and downloadable sales CSV reports with Recharts analytics.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router 7, Three.js, Recharts, Lucide Icons |
| **Backend** | Python, FastAPI, SQLAlchemy 2.0, Pydantic v2, httpx, PyJWT, Uvicorn |
| **Database** | PostgreSQL 18 (psycopg v3 driver) |
| **Payments** | Razorpay Checkout & Server Signature Verification |
| **Messaging** | `wa.me` / `whatsapp://` deep links, optional Twilio WhatsApp API, optional Meta Cloud API |
| **Deployment** | Multi-stage Dockerfile (FastAPI serves built React `dist/` SPA) |

---

## App Routes

| Route | Description |
| --- | --- |
| `/` | Interactive 3D supermarket landing page |
| `/catalog` | Main grocery storefront & daily essentials |
| `/categories` · `/category/:slug` | Aisle directory and filtered category views |
| `/product/:id` | Product details, variants, reviews & related items |
| `/favourites` | Saved wishlist items |
| `/offers` · `/rewards` | Active coupons, free-delivery pass & rewards |
| `/profile` | Personal details, saved addresses & GPS location |
| `/orders` | Full itemized order history |
| `/track` | Order tracking timeline (`?order=GH-...`) |
| `/admin` | Owner/Admin Console (role-gated) |

---

## Local Development Setup

### Prerequisites
- **Node.js** 20+ and **npm**
- **Python** 3.12+
- **PostgreSQL** 18 (running with an empty database named `goldenhive`)

### 1. Create the database

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -c "CREATE DATABASE goldenhive;"
```

### 2. Configure environment variables

```powershell
Copy-Item .env.example .env
notepad .env
```

Key variables (see [`.env.example`](.env.example)):

```env
DATABASE_URL=postgresql+psycopg://postgres:YOUR_PASSWORD@localhost:5432/goldenhive
APP_URL=http://localhost:5173
SESSION_SECRET=replace-with-a-long-random-string
ADMIN_PASSCODE=
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
WHATSAPP_OWNER_NUMBER=919876543210
# Optional automated WhatsApp providers
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_PHONE_NUMBER_ID=
```

### 3. Install backend & seed database

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\.venv\Scripts\python.exe -m backend.seed
```

*(Optional)* Create an email/password admin account in PostgreSQL (redirects straight to `/admin` on normal Sign In):

```powershell
.\.venv\Scripts\python.exe -m backend.create_admin
```

### 4. Install frontend dependencies

```powershell
npm install --legacy-peer-deps
```

*(If Vite reports a missing `react-is` import from `recharts`, install `npm install react-is@19.3.1 --legacy-peer-deps`.)*

### 5. Run the app (two terminals)

**Terminal 1 — FastAPI backend (port 8000):**
```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

**Terminal 2 — Vite frontend (port 5173):**
```powershell
npm run dev:frontend
```

> Use `npm run dev:frontend` (not `npm run dev`, which runs the legacy Express preview server `server.ts`).

Open **http://localhost:5173** (API docs available at **http://127.0.0.1:8000/docs**).

---

## Project Structure

```text
goldenhive-app/
├── backend/
│   ├── config.py          # Environment & integration config
│   ├── database.py        # SQLAlchemy engine (auto-normalizes postgres:// URLs)
│   ├── models.py          # ORM models
│   ├── schemas.py         # Pydantic request/response schemas
│   ├── security.py        # Password hashing & JWT session tokens
│   ├── seed.py            # Idempotent database seeder
│   ├── create_admin.py    # Interactive admin account creator
│   ├── main.py            # FastAPI routes, Razorpay, WhatsApp & SPA static serving
│   └── requirements.txt
├── src/
│   ├── components/        # ShopShell, CartDrawer, AccountModal, AdminDashboard, etc.
│   ├── pages/             # Landing, Catalog, ProductDetail, Profile, Orders, Track...
│   ├── utils/whatsapp.ts  # Full itemized receipt builders & deep-link helpers
│   ├── api.ts             # Typed REST API client
│   ├── App.tsx            # Routing & global auth/cart state
│   └── index.css          # Theme styles & custom animations
├── public/favicon.svg     # Vector brand favicon
├── data/store.json        # Initial seed catalog & sample data
├── Dockerfile             # Multi-stage production build (React + FastAPI)
└── .env.example           # Environment template
```

---

## Deployment (Docker / Render)

The included [`Dockerfile`](Dockerfile) builds the React bundle into `dist/`, installs Python dependencies, runs the idempotent seeder, and starts FastAPI serving both `/api/*` and the frontend SPA on `$PORT`.

1. Push this repository to GitHub (`.env` and `.venv/` are excluded by [`.gitignore`](.gitignore)).
2. Create a **PostgreSQL** database on [Render](https://render.com) (or Railway) and copy its database URL.
3. Create a **Web Service** from the repo using the **Docker** runtime.
4. Set environment variables (`DATABASE_URL`, `SESSION_SECRET`, `ADMIN_PASSCODE`, `APP_URL`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `WHATSAPP_OWNER_NUMBER`).
5. Deploy!

---

## Verification

```powershell
.\.venv\Scripts\python.exe -m py_compile backend\config.py backend\database.py backend\main.py
npm run lint
npm run build
```

> **Note:** Legacy `server.ts` and `server/` files remain in the repository for reference only; local and Docker deployments run FastAPI + PostgreSQL.
