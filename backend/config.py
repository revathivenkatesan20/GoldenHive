"""Environment configuration for the GoldenHive Market FastAPI backend."""

from __future__ import annotations

import os
import secrets
from pathlib import Path

from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(PROJECT_ROOT / ".env")

STORE_JSON_PATH = PROJECT_ROOT / "data" / "store.json"
DIST_DIR = PROJECT_ROOT / "dist"

# PostgreSQL 18 connection string (psycopg v3 driver)
DATABASE_URL: str = os.getenv(
    "DATABASE_URL",
    "",
).strip()

# Session signing key: uses env var if >= 16 chars, else strong per-process random bytes
_raw_secret = os.getenv("SESSION_SECRET", "").strip()
SESSION_SECRET: str = _raw_secret if len(_raw_secret) >= 16 else secrets.token_hex(32)
TOKEN_TTL_MS: int = 1000 * 60 * 60 * 24 * 7  # 7 days

# Storefront public URL (used for Track Order and Continue Shopping links in WhatsApp messages)
_raw_app_url = os.getenv("APP_URL", "").strip().rstrip("/")
APP_URL: str = (
    _raw_app_url
    if _raw_app_url.startswith(("http://", "https://"))
    else "http://localhost:5173"
)

# Optional owner passcode (if unset, one-time first-run setup persists hash in app_settings)
ADMIN_PASSCODE: str = os.getenv("ADMIN_PASSCODE", "").strip()

# Optional Razorpay credentials
RAZORPAY_KEY_ID: str = os.getenv("RAZORPAY_KEY_ID", "").strip()
RAZORPAY_KEY_SECRET: str = os.getenv("RAZORPAY_KEY_SECRET", "").strip()

# Optional WhatsApp Business Cloud API credentials
WHATSAPP_ACCESS_TOKEN: str = os.getenv("WHATSAPP_ACCESS_TOKEN", "").strip()
WHATSAPP_PHONE_NUMBER_ID: str = os.getenv("WHATSAPP_PHONE_NUMBER_ID", "").strip()
WHATSAPP_OWNER_NUMBER: str = os.getenv("WHATSAPP_OWNER_NUMBER", "").strip()

# Optional Twilio WhatsApp Sandbox / API credentials (used automatically when set; no Meta business verification needed for sandbox testing)
TWILIO_ACCOUNT_SID: str = os.getenv("TWILIO_ACCOUNT_SID", "").strip()
TWILIO_AUTH_TOKEN: str = os.getenv("TWILIO_AUTH_TOKEN", "").strip()
TWILIO_WHATSAPP_FROM: str = os.getenv("TWILIO_WHATSAPP_FROM", "").strip()

# Storefront delivery constants (matching server.ts)
FREE_DELIVERY_THRESHOLD: int = 599
FLAT_DELIVERY_CHARGE: int = 49

# Allowed dev CORS origins (never wildcard for authenticated endpoints)
CORS_ORIGINS: list[str] = [
    "http://localhost:5173",
    "http://localhost:3000",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:3000",
]

DAILY_CATEGORY_ORDER: list[str] = [
    "vegetables",
    "fruits",
    "dairy",
    "masala-spices",
    "rice-grains",
    "groceries",
    "snacks-beverages",
    "home-essentials",
    "personal-care",
    "cleaning-products",
]
