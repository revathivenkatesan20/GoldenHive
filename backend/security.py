"""Security utilities compatible with server/store.ts (scrypt, HMAC tokens, CSV & image validation)."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import re
import secrets
import time
from typing import Any, Optional
from urllib.parse import urlparse

from fastapi import Header, HTTPException

from backend.config import SESSION_SECRET, TOKEN_TTL_MS

_IMAGE_DATA_URI_RE = re.compile(r"^data:image/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$")
_CSV_FORMULA_RE = re.compile(r"^[=+\-@\t\r]")


def hash_password(password: str) -> str:
    """Hash password with stdlib scrypt (N=16384, r=8, p=1, dklen=64) matching Node crypto.scryptSync."""
    salt = secrets.token_hex(16)
    derived = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt.encode("utf-8"),
        n=16384,
        r=8,
        p=1,
        maxmem=64 * 1024 * 1024,
        dklen=64,
    ).hex()
    return f"{salt}:{derived}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify scrypt salt:hex hash using constant-time comparison."""
    parts = (stored_hash or "").split(":")
    if len(parts) != 2:
        return False
    salt, key_hex = parts
    if not salt or not key_hex:
        return False
    try:
        key_bytes = bytes.fromhex(key_hex)
    except ValueError:
        return False
    derived = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt.encode("utf-8"),
        n=16384,
        r=8,
        p=1,
        maxmem=64 * 1024 * 1024,
        dklen=64,
    )
    if len(derived) != len(key_bytes):
        return False
    return hmac.compare_digest(derived, key_bytes)


def safe_string_equals(a: str, b: str) -> bool:
    return hmac.compare_digest(a.encode("utf-8"), b.encode("utf-8"))


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def sign_token(sub: str, role: str, email: str, name: str) -> str:
    """Create HMAC-SHA256 signed base64url Bearer token matching server/store.ts format."""
    payload = {
        "sub": sub,
        "role": role,
        "email": email,
        "name": name,
        "exp": int(time.time() * 1000) + TOKEN_TTL_MS,
    }
    body = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = _b64url_encode(
        hmac.new(SESSION_SECRET.encode("utf-8"), body.encode("ascii"), hashlib.sha256).digest()
    )
    return f"{body}.{sig}"


def verify_token(token: str) -> Optional[dict[str, Any]]:
    """Verify HMAC-SHA256 signature and expiration (epoch ms)."""
    if not token or "." not in token:
        return None
    parts = token.split(".")
    if len(parts) != 2:
        return None
    body, sig = parts
    if not body or not sig:
        return None
    expected_sig = _b64url_encode(
        hmac.new(SESSION_SECRET.encode("utf-8"), body.encode("ascii"), hashlib.sha256).digest()
    )
    if not safe_string_equals(sig, expected_sig):
        return None
    try:
        parsed = json.loads(_b64url_decode(body).decode("utf-8"))
    except (ValueError, json.JSONDecodeError):
        return None
    exp = parsed.get("exp")
    if not isinstance(exp, (int, float)) or exp < int(time.time() * 1000):
        return None
    if not parsed.get("sub") or not parsed.get("role"):
        return None
    return parsed


def extract_bearer(authorization: Optional[str]) -> Optional[str]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    return authorization[7:].strip() or None


def require_auth(authorization: Optional[str] = Header(default=None)) -> dict[str, Any]:
    token = extract_bearer(authorization)
    payload = verify_token(token) if token else None
    if not payload:
        raise HTTPException(status_code=401, detail="Authentication required. Please sign in.")
    return payload


def require_admin(authorization: Optional[str] = Header(default=None)) -> dict[str, Any]:
    token = extract_bearer(authorization)
    payload = verify_token(token) if token else None
    if not payload or payload.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Owner/Admin access required.")
    return payload


def is_valid_image_url(url: str) -> bool:
    """Allow /src/assets/, studio://, http(s)://, and base64 png|jpeg|jpg|webp up to 2.5 MB."""
    trimmed = (url or "").strip()
    if not trimmed:
        return False
    if trimmed.startswith("/src/assets/") or trimmed.startswith("studio://"):
        return True
    if _IMAGE_DATA_URI_RE.match(trimmed):
        return len(trimmed) <= 2_500_000
    try:
        parsed = urlparse(trimmed)
        return parsed.scheme in ("https", "http") and bool(parsed.netloc)
    except ValueError:
        return False


def escape_csv_cell(value: object) -> str:
    """Neutralize Excel/Sheets formula injection and quote RFC-4180 CSV cells."""
    raw = "" if value is None else str(value)
    neutralized = f"'{raw}" if _CSV_FORMULA_RE.match(raw) else raw
    escaped = neutralized.replace('"', '""')
    return f'"{escaped}"'
