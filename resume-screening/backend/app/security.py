import base64
import hashlib
import hmac
import os
import secrets
from datetime import datetime, timedelta, timezone

import jwt


PASSWORD_HASH_ROUNDS = 600_000
SESSION_COOKIE_NAME = "careerlens_session"
SESSION_DURATION = timedelta(hours=8)


def jwt_secret() -> str:
    secret = os.environ.get("CAREERLENS_JWT_SECRET", "")
    if len(secret) < 32:
        raise RuntimeError(
            "Set CAREERLENS_JWT_SECRET to a random value of at least 32 characters."
        )
    return secret


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    derived = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, PASSWORD_HASH_ROUNDS
    )
    return "pbkdf2_sha256${}${}${}".format(
        PASSWORD_HASH_ROUNDS,
        base64.urlsafe_b64encode(salt).decode("ascii"),
        base64.urlsafe_b64encode(derived).decode("ascii"),
    )


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        scheme, rounds_text, salt_text, expected_text = stored_hash.split("$")
        if scheme != "pbkdf2_sha256":
            return False
        rounds = int(rounds_text)
        if rounds < 100_000 or rounds > 2_000_000:
            return False
        salt = base64.urlsafe_b64decode(salt_text.encode("ascii"))
        expected = base64.urlsafe_b64decode(expected_text.encode("ascii"))
    except (ValueError, TypeError):
        return False
    actual = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, rounds
    )
    return hmac.compare_digest(actual, expected)


def create_session_token(user_id: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "iat": now,
        "exp": now + SESSION_DURATION,
        "iss": "careerlens-local",
    }
    return jwt.encode(payload, jwt_secret(), algorithm="HS256")


def read_session_token(token: str) -> str | None:
    try:
        payload = jwt.decode(
            token,
            jwt_secret(),
            algorithms=["HS256"],
            issuer="careerlens-local",
            options={"require": ["sub", "exp", "iat", "iss"]},
        )
    except jwt.PyJWTError:
        return None
    subject = payload.get("sub")
    return subject if isinstance(subject, str) and subject else None
