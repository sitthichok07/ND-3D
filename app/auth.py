"""Admin password hashing and signed session cookie authentication."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from fastapi import HTTPException, Request

SESSION_COOKIE_NAME = "n3d_admin_session"
SESSION_TTL_SECONDS = 60 * 60 * 24 * 7  # 7 days


def hash_password(password: str, salt: str | None = None) -> str:
    """Hash a password using PBKDF2-HMAC-SHA256."""
    actual_salt = salt or secrets.token_hex(16)
    derived = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        actual_salt.encode("utf-8"),
        120_000,
    ).hex()
    return f"pbkdf2_sha256${actual_salt}${derived}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored PBKDF2 hash."""
    try:
        algo, salt, expected_hex = stored_hash.split("$", 2)
    except ValueError:
        return False
    if algo != "pbkdf2_sha256":
        return False
    candidate = hash_password(password, salt)
    return hmac.compare_digest(candidate, stored_hash)


def _sign(payload_b64: str, secret: str) -> str:
    return hmac.new(
        secret.encode("utf-8"),
        payload_b64.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def create_session_token(secret: str, username: str = "admin") -> str:
    """Create a signed expiring session token."""
    payload = {
        "sub": username,
        "exp": int(time.time()) + SESSION_TTL_SECONDS,
        "nonce": secrets.token_hex(8),
    }
    payload_bytes = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    payload_b64 = base64.urlsafe_b64encode(payload_bytes).decode("ascii")
    sig = _sign(payload_b64, secret)
    return f"{payload_b64}.{sig}"


def verify_session_token(token: str | None, secret: str) -> dict | None:
    """Validate signature and expiry of a session token."""
    if not token or "." not in token:
        return None
    payload_b64, sig = token.split(".", 1)
    expected_sig = _sign(payload_b64, secret)
    if not hmac.compare_digest(sig, expected_sig):
        return None
    try:
        raw = base64.urlsafe_b64decode(payload_b64.encode("ascii"))
        payload = json.loads(raw.decode("utf-8"))
    except Exception:
        return None
    if payload.get("exp", 0) < int(time.time()):
        return None
    return payload


def get_app_secret(db_secret: str | None = None) -> str:
    """Resolve signing secret from env or persisted database secret."""
    return os.getenv("APP_SECRET") or db_secret or "n3d-dev-fallback-secret"


def require_admin(request: Request, db_secret: str | None) -> dict:
    """FastAPI dependency helper that enforces valid admin session cookie."""
    token = request.cookies.get(SESSION_COOKIE_NAME)
    payload = verify_session_token(token, get_app_secret(db_secret))
    if not payload:
        raise HTTPException(status_code=401, detail="กรุณาเข้าสู่ระบบแอดมินก่อนดำเนินการ")
    return payload
