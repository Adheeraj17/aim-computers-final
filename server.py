"""Unified Flask + MySQL server for AIM COMPUTERS Website (/) & Protected CRUD Portal (/portal)."""

from __future__ import annotations

import base64
import csv
import hashlib
import io
import json
import os
import re
import secrets
import smtplib
import ssl
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from contextlib import contextmanager
from datetime import date, datetime
from decimal import Decimal
from email.message import EmailMessage
from functools import wraps
from pathlib import Path
from typing import Any, Callable, Iterator
from urllib.parse import parse_qs, unquote, urlparse

try:
    import pymysql
    pymysql.install_as_MySQLdb()
    import MySQLdb
    import MySQLdb.cursors
    _USING_PYMYSQL = True
except ImportError:
    import MySQLdb
    import MySQLdb.cursors
    _USING_PYMYSQL = False
from dotenv import load_dotenv
from flask import (
    Flask,
    abort,
    g,
    jsonify,
    make_response,
    redirect,
    render_template,
    request,
    send_file,
    send_from_directory,
    url_for,
)
from flask_cors import CORS
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill
from werkzeug.security import check_password_hash, generate_password_hash

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

SESSION_COOKIE_NAME = "aim_session"
HANDOFF_TTL_SECONDS = 60
LOGIN_MAX_ATTEMPTS = 10
LOGIN_WINDOW_SECONDS = 300
OTP_TTL_MINUTES = 10
OTP_MAX_ATTEMPTS = 5
RESET_MAX_REQUESTS = 5
RESET_WINDOW_SECONDS = 300

_login_attempts_lock = threading.Lock()
_login_attempts: dict[str, list[float]] = {}
_reset_requests_lock = threading.Lock()
_reset_requests: dict[str, list[float]] = {}

app = Flask(
    __name__,
    template_folder=str(BASE_DIR / "templates"),
    static_folder=None,
)


def _get_allowed_origins() -> list[str] | str:
    raw = (os.getenv("AUTH_ALLOWED_ORIGINS") or "").strip()
    if not raw:
        return "*"
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


CORS(
    app,
    resources={r"/api/*": {"origins": _get_allowed_origins()}},
    allow_headers=["Content-Type"],
    methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
)


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _get_session_ttl_hours() -> int:
    try:
        hours = int(os.getenv("SESSION_TTL_HOURS") or "8")
        return max(1, min(hours, 168))
    except ValueError:
        return 8


def _is_secure_cookie() -> bool:
    explicit = (os.getenv("SESSION_COOKIE_SECURE") or "").strip().lower()
    if explicit in ("true", "1", "yes"):
        return True
    if explicit in ("false", "0", "no"):
        return False
    forwarded_proto = (request.headers.get("X-Forwarded-Proto") or "").split(",")[0].strip().lower()
    return forwarded_proto == "https" or request.is_secure


def _client_ip() -> str:
    forwarded = (request.headers.get("X-Forwarded-For") or "").split(",")[0].strip()
    return forwarded or request.remote_addr or "unknown"


def _is_rate_limited(ip: str) -> bool:
    now = time.monotonic()
    with _login_attempts_lock:
        recent = [ts for ts in _login_attempts.get(ip, []) if now - ts < LOGIN_WINDOW_SECONDS]
        _login_attempts[ip] = recent
        return len(recent) >= LOGIN_MAX_ATTEMPTS


def _record_login_failure(ip: str) -> None:
    now = time.monotonic()
    with _login_attempts_lock:
        recent = [ts for ts in _login_attempts.get(ip, []) if now - ts < LOGIN_WINDOW_SECONDS]
        recent.append(now)
        _login_attempts[ip] = recent


def _clear_login_failures(ip: str) -> None:
    with _login_attempts_lock:
        _login_attempts.pop(ip, None)


def _is_reset_rate_limited(ip: str) -> bool:
    now = time.monotonic()
    with _reset_requests_lock:
        recent = [ts for ts in _reset_requests.get(ip, []) if now - ts < RESET_WINDOW_SECONDS]
        _reset_requests[ip] = recent
        return len(recent) >= RESET_MAX_REQUESTS


def _record_reset_request(ip: str) -> None:
    now = time.monotonic()
    with _reset_requests_lock:
        recent = [ts for ts in _reset_requests.get(ip, []) if now - ts < RESET_WINDOW_SECONDS]
        recent.append(now)
        _reset_requests[ip] = recent


def _normalize_phone_digits(raw_phone: str) -> str:
    digits = "".join(ch for ch in str(raw_phone or "") if ch.isdigit())
    if len(digits) > 10:
        return digits[-10:]
    return digits


def _mask_email(email: str) -> str:
    if "@" not in email:
        return email
    local, domain = email.split("@", 1)
    if len(local) <= 2:
        return f"{local[0]}*@{domain}" if local else f"***@{domain}"
    return f"{local[:2]}{'*' * max(2, len(local) - 2)}@{domain}"


def _mask_phone(phone: str) -> str:
    digits = _normalize_phone_digits(phone)
    if len(digits) < 4:
        return "****"
    return f"{'*' * (len(digits) - 4)}{digits[-4:]}"


def _is_local_request() -> bool:
    host = (request.host or "").split(":")[0].lower()
    return host in ("127.0.0.1", "localhost")


def _send_otp_email(to_email: str, otp_code: str, username: str) -> tuple[bool, str]:
    smtp_host = (os.getenv("SMTP_HOST") or "smtp.gmail.com").strip()
    smtp_port = int(os.getenv("SMTP_PORT") or "587")
    smtp_user = (os.getenv("SMTP_USER") or "").strip()
    smtp_pass = (os.getenv("SMTP_PASS") or "").replace(" ", "").strip()

    if not smtp_user or not smtp_pass:
        return (
            False,
            "Email OTP is not configured yet. Please add your Gmail App Password to SMTP_PASS in .env.",
        )

    msg = EmailMessage()
    msg["Subject"] = "AIM COMPUTERS - Password Reset OTP"
    msg["From"] = f"AIM COMPUTERS <{smtp_user}>"
    msg["To"] = to_email
    msg.set_content(
        f"Hello {username},\n\n"
        f"Your AIM COMPUTERS password reset OTP is: {otp_code}\n\n"
        f"This OTP is valid for {OTP_TTL_MINUTES} minutes. "
        f"Do not share this code with anyone.\n\n"
        f"— AIM COMPUTERS Portal"
    )
    try:
        with smtplib.SMTP(smtp_host, smtp_port, timeout=12) as smtp:
            smtp.ehlo()
            smtp.starttls()
            smtp.ehlo()
            smtp.login(smtp_user, smtp_pass)
            smtp.send_message(msg)
        return True, "sent"
    except Exception as exc:
        return False, f"Failed to send OTP email: {exc}"


def _send_otp_sms(phone_10: str, otp_code: str) -> tuple[bool, str]:
    """Send a real SMS OTP via Fast2SMS (India) or Twilio."""
    fast2sms_key = (os.getenv("FAST2SMS_API_KEY") or "").strip()
    if fast2sms_key:
        try:
            payload = json.dumps(
                {
                    "route": "otp",
                    "variables_values": otp_code,
                    "numbers": phone_10,
                }
            ).encode("utf-8")
            req = urllib.request.Request(
                "https://www.fast2sms.com/dev/bulkV2",
                data=payload,
                headers={
                    "authorization": fast2sms_key,
                    "Content-Type": "application/json",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=12) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                if data.get("return") is True:
                    return True, "sent"
                return False, f"Fast2SMS error: {data.get('message') or data}"
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", errors="ignore")
            return False, f"Fast2SMS HTTP {exc.code}: {err_body}"
        except Exception as exc:
            return False, f"Failed to send SMS via Fast2SMS: {exc}"

    twilio_sid = (os.getenv("TWILIO_ACCOUNT_SID") or "").strip()
    twilio_token = (os.getenv("TWILIO_AUTH_TOKEN") or "").strip()
    twilio_from = (os.getenv("TWILIO_FROM_NUMBER") or "").strip()
    if twilio_sid and twilio_token and twilio_from:
        try:
            to_e164 = f"+91{phone_10}" if len(phone_10) == 10 else f"+{phone_10}"
            body = urllib.parse.urlencode(
                {
                    "To": to_e164,
                    "From": twilio_from,
                    "Body": f"AIM COMPUTERS Password Reset OTP: {otp_code}. Valid for {OTP_TTL_MINUTES} minutes.",
                }
            ).encode("utf-8")
            auth_b64 = base64.b64encode(f"{twilio_sid}:{twilio_token}".encode("utf-8")).decode("ascii")
            req = urllib.request.Request(
                f"https://api.twilio.com/2010-04-01/Accounts/{twilio_sid}/Messages.json",
                data=body,
                headers={
                    "Authorization": f"Basic {auth_b64}",
                    "Content-Type": "application/x-www-form-urlencoded",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=12) as resp:
                if 200 <= resp.status < 300:
                    return True, "sent"
                return False, f"Twilio returned status {resp.status}"
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", errors="ignore")
            return False, f"Twilio HTTP {exc.code}: {err_body}"
        except Exception as exc:
            return False, f"Failed to send SMS via Twilio: {exc}"

    return (
        False,
        "SMS OTP is not configured yet. Add FAST2SMS_API_KEY (or TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_FROM_NUMBER) in .env, or choose Email OTP.",
    )


def get_db_settings() -> dict[str, Any]:
    """Read MySQL connection configuration from .env or environment variables."""
    if not os.getenv("PORT"):
        load_dotenv(BASE_DIR / ".env", override=True)

    ssl_ca = os.getenv("MYSQL_SSL_CA", "")
    mysql_url = os.getenv("MYSQL_URL") or os.getenv("MYSQL_PUBLIC_URL") or ""
    if mysql_url:
        parsed = urlparse(mysql_url)
        query = {k.lower(): [v.lower() for v in vals] for k, vals in parse_qs(parsed.query).items()}
        ssl_mode = (query.get("ssl-mode") or query.get("sslmode") or [""])[0]
        host = parsed.hostname or "127.0.0.1"
        ssl_required = (
            ssl_mode in ("required", "verify_ca", "verify_identity")
            or os.getenv("MYSQL_SSL_REQUIRED", "").lower() == "true"
            or "aivencloud.com" in host
            or "tidbcloud.com" in host
        )
        url_db = (parsed.path or "/aim_computers_db").lstrip("/") or "aim_computers_db"
        database = (
            os.getenv("MYSQL_DATABASE")
            or os.getenv("MYSQLDATABASE")
            or url_db
        )
        return {
            "host": host,
            "port": parsed.port or 3306,
            "user": unquote(parsed.username or "root"),
            "password": unquote(parsed.password or ""),
            "database": database,
            "ssl": ssl_required,
            "ssl_ca": ssl_ca,
        }

    host = os.getenv("MYSQL_HOST") or os.getenv("MYSQLHOST") or "127.0.0.1"
    ssl_required = (
        os.getenv("MYSQL_SSL_REQUIRED", "").lower() == "true"
        or "aivencloud.com" in host
        or "tidbcloud.com" in host
    )
    return {
        "host": host,
        "port": int(os.getenv("MYSQL_PORT") or os.getenv("MYSQLPORT") or "3306"),
        "user": os.getenv("MYSQL_USER") or os.getenv("MYSQLUSER") or "root",
        "password": os.getenv("MYSQL_PASSWORD") or os.getenv("MYSQLPASSWORD") or "",
        "database": (
            os.getenv("MYSQL_DATABASE")
            or os.getenv("MYSQLDATABASE")
            or "aim_computers_db"
        ),
        "ssl": ssl_required,
        "ssl_ca": ssl_ca,
    }


def _connect(include_database: bool = True) -> Any:
    cfg = get_db_settings()
    params: dict[str, Any] = {
        "host": cfg["host"],
        "port": cfg["port"],
        "user": cfg["user"],
        "passwd": cfg["password"],
        "connect_timeout": 10,
        "charset": "utf8mb4",
    }
    if include_database:
        params["db"] = cfg["database"]
    if cfg.get("ssl"):
        if cfg.get("ssl_ca"):
            params["ssl"] = {"ca": cfg["ssl_ca"]}
        elif _USING_PYMYSQL:
            ctx = ssl.create_default_context()
            ctx.check_hostname = False
            ctx.verify_mode = ssl.CERT_NONE
            params["ssl"] = ctx
        else:
            params["ssl_mode"] = "REQUIRED"
    return MySQLdb.connect(**params)


@contextmanager
def get_cursor(dictionary: bool = True) -> Iterator[Any]:
    """Yield a MySQL cursor and commit/close cleanly."""
    conn = _connect(include_database=True)
    cursor_cls = MySQLdb.cursors.DictCursor if dictionary else MySQLdb.cursors.Cursor
    cursor = conn.cursor(cursor_cls)
    try:
        yield conn, cursor
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()


def _seed_initial_admin(cursor: Any) -> None:
    """Seed the initial admin user from environment variables if not present."""
    username = (os.getenv("ADMIN_USERNAME") or "").strip()
    if not username:
        return

    email = (os.getenv("ADMIN_EMAIL") or "").strip()
    phone = (os.getenv("ADMIN_PHONE") or "9849896951").strip()
    password_hash = (os.getenv("ADMIN_PASSWORD_HASH") or "").strip()
    plain_password = os.getenv("ADMIN_PASSWORD") or ""

    cursor.execute(
        "SELECT id, phone_number FROM admin_users WHERE LOWER(username) = LOWER(%s)",
        (username,),
    )
    existing = cursor.fetchone()
    if existing:
        existing_id = existing[0] if isinstance(existing, tuple) else existing["id"]
        existing_phone = (
            existing[1] if isinstance(existing, tuple) else existing.get("phone_number")
        ) or ""
        if not existing_phone and phone:
            cursor.execute(
                "UPDATE admin_users SET phone_number = %s WHERE id = %s",
                (phone, existing_id),
            )
        return

    if not password_hash and not plain_password:
        return

    final_hash = password_hash or generate_password_hash(plain_password)
    cursor.execute(
        """
        INSERT INTO admin_users (username, email, phone_number, password_hash, role)
        VALUES (%s, %s, %s, %s, 'admin')
        """,
        (username, email, phone, final_hash),
    )


def ensure_table_initialized() -> tuple[bool, str]:
    """Create aim_computers_db and required application/auth tables if needed."""
    cfg = get_db_settings()
    db_name = cfg["database"]
    try:
        try:
            conn = _connect(include_database=True)
            cursor = conn.cursor()
        except MySQLdb.Error as exc:
            err_code = exc.args[0] if exc.args else None
            if err_code != 1049:
                raise
            conn = _connect(include_database=False)
            cursor = conn.cursor()
            cursor.execute(
                f"CREATE DATABASE IF NOT EXISTS `{db_name}` "
                "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
            cursor.execute(f"USE `{db_name}`")

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS student_crud_records (
              id VARCHAR(40) NOT NULL PRIMARY KEY,
              name VARCHAR(120) NOT NULL,
              address TEXT NOT NULL,
              phone_number VARCHAR(30) NOT NULL,
              gmail VARCHAR(150) NOT NULL DEFAULT '',
              date_of_birth DATE NOT NULL,
              course VARCHAR(100) NOT NULL,
              fees DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
              paid DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
              due DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
              created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
              updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
            """
        )
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS faculty_crud_records (
              id VARCHAR(40) NOT NULL PRIMARY KEY,
              name VARCHAR(120) NOT NULL,
              phone_number VARCHAR(30) NOT NULL,
              qualification VARCHAR(120) NOT NULL,
              subject VARCHAR(120) NOT NULL,
              address TEXT NOT NULL,
              salary DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
              date_of_joining DATE NOT NULL,
              created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
              updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
            """
        )
        cursor.execute(
            """
            SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = %s AND TABLE_NAME = 'student_crud_records' AND COLUMN_NAME = 'gmail'
            """,
            (db_name,),
        )
        if cursor.fetchone()[0] == 0:
            cursor.execute(
                "ALTER TABLE student_crud_records "
                "ADD COLUMN gmail VARCHAR(150) NOT NULL DEFAULT '' AFTER phone_number"
            )

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS admin_users (
              id INT AUTO_INCREMENT PRIMARY KEY,
              username VARCHAR(80) NOT NULL UNIQUE,
              email VARCHAR(150) NOT NULL DEFAULT '',
              phone_number VARCHAR(30) NOT NULL DEFAULT '',
              password_hash VARCHAR(255) NOT NULL,
              role VARCHAR(40) NOT NULL DEFAULT 'admin',
              created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
              updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
            """
        )
        cursor.execute(
            """
            SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = %s AND TABLE_NAME = 'admin_users' AND COLUMN_NAME = 'phone_number'
            """,
            (db_name,),
        )
        if cursor.fetchone()[0] == 0:
            cursor.execute(
                "ALTER TABLE admin_users "
                "ADD COLUMN phone_number VARCHAR(30) NOT NULL DEFAULT '' AFTER email"
            )
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS password_reset_otps (
              id INT AUTO_INCREMENT PRIMARY KEY,
              user_id INT NOT NULL,
              otp_hash CHAR(64) NOT NULL,
              channel VARCHAR(20) NOT NULL DEFAULT 'email',
              attempts INT NOT NULL DEFAULT 0,
              used TINYINT(1) NOT NULL DEFAULT 0,
              expires_at DATETIME NOT NULL,
              created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
              INDEX idx_password_reset_expires (expires_at),
              CONSTRAINT fk_password_reset_user
                FOREIGN KEY (user_id) REFERENCES admin_users(id)
                ON DELETE CASCADE
            )
            """
        )
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS auth_sessions (
              token_hash CHAR(64) NOT NULL PRIMARY KEY,
              user_id INT NOT NULL,
              username VARCHAR(80) NOT NULL,
              email VARCHAR(150) NOT NULL DEFAULT '',
              role VARCHAR(40) NOT NULL DEFAULT 'admin',
              expires_at DATETIME NOT NULL,
              created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
              INDEX idx_auth_sessions_expires (expires_at),
              CONSTRAINT fk_auth_sessions_user
                FOREIGN KEY (user_id) REFERENCES admin_users(id)
                ON DELETE CASCADE
            )
            """
        )
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS auth_handoffs (
              code_hash CHAR(64) NOT NULL PRIMARY KEY,
              user_id INT NOT NULL,
              used TINYINT(1) NOT NULL DEFAULT 0,
              expires_at DATETIME NOT NULL,
              created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
              INDEX idx_auth_handoffs_expires (expires_at),
              CONSTRAINT fk_auth_handoffs_user
                FOREIGN KEY (user_id) REFERENCES admin_users(id)
                ON DELETE CASCADE
            )
            """
        )

        _seed_initial_admin(cursor)
        conn.commit()
        cursor.close()
        conn.close()
        return True, f"Connected to MySQL ({db_name}.student_crud_records)"
    except MySQLdb.Error as exc:
        err_code = exc.args[0] if exc.args else ""
        err_msg = exc.args[1] if len(exc.args) > 1 else str(exc)
        return False, f"MySQL error ({err_code}): {err_msg}"


def _cleanup_expired_auth_rows(cursor: Any) -> None:
    cursor.execute("DELETE FROM auth_sessions WHERE expires_at <= UTC_TIMESTAMP()")
    cursor.execute(
        "DELETE FROM auth_handoffs WHERE expires_at <= UTC_TIMESTAMP() OR used = 1"
    )
    cursor.execute(
        "DELETE FROM password_reset_otps WHERE expires_at <= UTC_TIMESTAMP() OR used = 1"
    )


def _create_session_for_user(cursor: Any, user: dict[str, Any]) -> str:
    raw_token = secrets.token_urlsafe(32)
    token_hash = _hash_token(raw_token)
    ttl_hours = _get_session_ttl_hours()
    cursor.execute(
        """
        INSERT INTO auth_sessions (token_hash, user_id, username, email, role, expires_at)
        VALUES (%s, %s, %s, %s, %s, DATE_ADD(UTC_TIMESTAMP(), INTERVAL %s HOUR))
        """,
        (
            token_hash,
            user["id"],
            user["username"],
            user.get("email") or "",
            user.get("role") or "admin",
            ttl_hours,
        ),
    )
    return raw_token


def _set_session_cookie(response: Any, raw_token: str) -> None:
    response.set_cookie(
        SESSION_COOKIE_NAME,
        raw_token,
        max_age=_get_session_ttl_hours() * 3600,
        httponly=True,
        samesite="Lax",
        secure=_is_secure_cookie(),
        path="/",
    )


def _clear_session_cookie(response: Any) -> None:
    response.set_cookie(
        SESSION_COOKIE_NAME,
        "",
        max_age=0,
        expires=0,
        httponly=True,
        samesite="Lax",
        secure=_is_secure_cookie(),
        path="/",
    )


def _get_authenticated_user() -> dict[str, Any] | None:
    raw_token = (request.cookies.get(SESSION_COOKIE_NAME) or "").strip()
    if not raw_token:
        return None
    token_hash = _hash_token(raw_token)
    try:
        with get_cursor() as (_, cursor):
            cursor.execute(
                """
                SELECT user_id, username, email, role
                FROM auth_sessions
                WHERE token_hash = %s AND expires_at > UTC_TIMESTAMP()
                """,
                (token_hash,),
            )
            row = cursor.fetchone()
    except MySQLdb.Error:
        return None
    if not row:
        return None
    return {
        "id": row["user_id"],
        "username": row["username"],
        "email": row.get("email") or "",
        "role": row.get("role") or "admin",
    }


def require_auth(fn: Callable[..., Any]) -> Callable[..., Any]:
    """Require a valid MySQL-backed session cookie for protected API routes."""

    @wraps(fn)
    def wrapper(*args: Any, **kwargs: Any) -> Any:
        user = _get_authenticated_user()
        if not user:
            return (
                jsonify(
                    {
                        "error": "Authentication required. Please log in to access student records.",
                        "auth_required": True,
                    }
                ),
                401,
            )
        g.current_user = user
        return fn(*args, **kwargs)

    return wrapper


def _serialize_row(row: dict[str, Any]) -> dict[str, Any]:
    dob = row.get("date_of_birth")
    if isinstance(dob, (date, datetime)):
        dob_str = dob.strftime("%Y-%m-%d")
    else:
        dob_str = str(dob or "")

    def _num(val: Any) -> float:
        if isinstance(val, Decimal):
            return float(val)
        return float(val or 0)

    created = row.get("created_at")
    updated = row.get("updated_at")
    return {
        "id": row["id"],
        "name": row["name"],
        "address": row["address"],
        "phone": row["phone_number"],
        "gmail": row.get("gmail") or "",
        "dob": dob_str,
        "course": row["course"],
        "fees": _num(row["fees"]),
        "paid": _num(row["paid"]),
        "due": _num(row["due"]),
        "created_at": created.strftime("%Y-%m-%d %H:%M:%S") if isinstance(created, datetime) else str(created or ""),
        "updated_at": updated.strftime("%Y-%m-%d %H:%M:%S") if isinstance(updated, datetime) else str(updated or ""),
    }


def _validate_payload(payload: dict[str, Any]) -> tuple[dict[str, Any] | None, str | None]:
    student_id = str(payload.get("id") or "").strip()
    name = str(payload.get("name") or "").strip()
    address = str(payload.get("address") or "").strip()
    phone = str(payload.get("phone") or "").strip()
    gmail = str(payload.get("gmail") or "").strip()
    dob = str(payload.get("dob") or "").strip()
    course = str(payload.get("course") or "").strip()

    try:
        fees = float(payload.get("fees"))
        paid = float(payload.get("paid"))
        raw_due = payload.get("due")
        due = max(0.0, fees - paid) if raw_due in (None, "") else float(raw_due)
    except (TypeError, ValueError):
        return None, "Fees, Paid, and Due must be valid numbers."

    if not all([student_id, name, address, phone, gmail, dob, course]):
        return None, "All fields (ID, Name, Address, Phone Number, Gmail, Date of Birth, Course) are required."

    if "@" not in gmail or "." not in gmail.split("@")[-1]:
        return None, "Please enter a valid Gmail address."

    digits = "".join(ch for ch in phone if ch.isdigit())
    if len(digits) < 10:
        return None, "Please enter a valid 10-digit mobile number."

    if fees < 0 or paid < 0 or due < 0:
        return None, "Fees, Paid, and Due cannot be negative."

    return {
        "id": student_id,
        "name": name,
        "address": address,
        "phone": phone,
        "gmail": gmail,
        "dob": dob,
        "course": course,
        "fees": round(fees, 2),
        "paid": round(paid, 2),
        "due": round(due, 2),
    }, None


def _safe_send(directory: Path, filename: str):
    root = directory.resolve()
    target = (root / filename).resolve()
    if not str(target).startswith(str(root)) or not target.is_file():
        abort(404)
    return send_from_directory(root, filename)


# --- Explicit static file routes (never expose .env, server.py, or schema.sql) ---


@app.route("/static/website/<path:filename>")
def serve_website_static(filename: str):
    return _safe_send(BASE_DIR / "static" / "website", filename)


@app.route("/static/portal/<path:filename>")
def serve_portal_static(filename: str):
    return _safe_send(BASE_DIR / "static" / "portal", filename)


@app.route("/assets/<path:filename>")
def serve_asset(filename: str):
    return _safe_send(BASE_DIR / "assets", filename)


@app.route("/manifest.json")
def serve_manifest():
    response = make_response(send_from_directory(BASE_DIR, "manifest.json", mimetype="application/manifest+json"))
    response.headers["Cache-Control"] = "public, max-age=3600"
    return response


@app.route("/sw.js")
def serve_service_worker():
    response = make_response(send_from_directory(BASE_DIR, "sw.js", mimetype="application/javascript"))
    response.headers["Service-Worker-Allowed"] = "/"
    response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
    return response


@app.route("/download/apk")
def download_apk():
    """Direct Android APK download link backed by GitHub Releases."""
    apk_url = (
        os.getenv("APK_DOWNLOAD_URL")
        or "https://github.com/Adheeraj17/aim-computers-final/releases/latest/download/AIM-Computers.apk"
    ).strip()
    return redirect(apk_url, code=302)


# --- Public Website & Protected Portal Page Routes ---


@app.route("/")
def website_home():
    """First page: Public AIM COMPUTERS website with Login button.

    Returning to the website always revokes any active portal session so the
    user must log in again to re-enter /portal.
    """
    raw_token = (request.cookies.get(SESSION_COOKIE_NAME) or "").strip()
    if raw_token:
        try:
            with get_cursor() as (_, cursor):
                cursor.execute(
                    "DELETE FROM auth_sessions WHERE token_hash = %s",
                    (_hash_token(raw_token),),
                )
        except MySQLdb.Error:
            pass

    response = make_response(
        render_template(
            "website.html",
            current_user=None,
        )
    )
    if raw_token:
        _clear_session_cookie(response)
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, private"
    return response


@app.route("/portal")
def crud_portal():
    """Second page: Protected Student CRUD & Fee Messaging Portal."""
    user = _get_authenticated_user()
    if not user:
        return redirect(
            url_for(
                "website_home",
                login="1",
                error="Please log in with valid credentials to access the Student CRUD Portal.",
            )
        )
    response = make_response(
        render_template(
            "portal.html",
            current_user=user,
        )
    )
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, private"
    return response


@app.route("/login", methods=["GET"])
def login_page():
    """Standalone login page fallback (redirects to /portal if already logged in)."""
    user = _get_authenticated_user()
    if user:
        return redirect(url_for("crud_portal"))
    error_message = request.args.get("error") or ""
    response = make_response(
        render_template(
            "login.html",
            error_message=error_message,
        )
    )
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, private"
    return response


@app.route("/auth/exchange", methods=["GET"])
def auth_exchange():
    """Exchange a single-use handoff code for an HttpOnly session cookie."""
    code = (request.args.get("code") or "").strip()
    if not code:
        return redirect(url_for("website_home", login="1", error="Missing login token. Please log in again."))

    ok, msg = ensure_table_initialized()
    if not ok:
        return redirect(url_for("website_home", login="1", error=msg))

    code_hash = _hash_token(code)
    try:
        with get_cursor() as (_, cursor):
            cursor.execute(
                """
                UPDATE auth_handoffs
                SET used = 1
                WHERE code_hash = %s AND used = 0 AND expires_at > UTC_TIMESTAMP()
                """,
                (code_hash,),
            )
            if cursor.rowcount != 1:
                return redirect(
                    url_for(
                        "website_home",
                        login="1",
                        error="This login link has expired or was already used. Please log in again.",
                    )
                )
            cursor.execute(
                """
                SELECT u.id, u.username, u.email, u.role
                FROM auth_handoffs h
                JOIN admin_users u ON u.id = h.user_id
                WHERE h.code_hash = %s
                """,
                (code_hash,),
            )
            user = cursor.fetchone()
            if not user:
                return redirect(
                    url_for(
                        "website_home",
                        login="1",
                        error="Account no longer exists. Please contact the administrator.",
                    )
                )
            raw_session_token = _create_session_for_user(cursor, user)
            _cleanup_expired_auth_rows(cursor)
    except MySQLdb.Error as exc:
        return redirect(url_for("website_home", login="1", error=f"MySQL error: {exc}"))

    response = make_response(redirect(url_for("crud_portal")))
    _set_session_cookie(response, raw_session_token)
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, private"
    return response


# --- Auth API routes ---


@app.route("/api/auth/login", methods=["POST"])
def auth_login():
    ip = _client_ip()
    if _is_rate_limited(ip):
        return (
            jsonify(
                {
                    "ok": False,
                    "error": "Too many failed login attempts. Please wait a few minutes and try again.",
                }
            ),
            429,
        )

    ok, msg = ensure_table_initialized()
    if not ok:
        return jsonify({"ok": False, "error": msg}), 503

    payload = request.get_json(silent=True) or {}
    identifier = str(
        payload.get("username") or payload.get("email") or payload.get("identifier") or ""
    ).strip()
    password = str(payload.get("password") or "")

    if not identifier or not password:
        return jsonify({"ok": False, "error": "Please enter both username/email and password."}), 400

    try:
        with get_cursor() as (_, cursor):
            cursor.execute(
                """
                SELECT id, username, email, password_hash, role
                FROM admin_users
                WHERE LOWER(username) = LOWER(%s) OR (email <> '' AND LOWER(email) = LOWER(%s))
                LIMIT 1
                """,
                (identifier, identifier),
            )
            user = cursor.fetchone()

            if not user or not check_password_hash(user["password_hash"], password):
                _record_login_failure(ip)
                return jsonify({"ok": False, "error": "Invalid username/email or password. Access denied."}), 401

            _clear_login_failures(ip)
            _cleanup_expired_auth_rows(cursor)
            raw_session_token = _create_session_for_user(cursor, user)
    except MySQLdb.Error as exc:
        return jsonify({"ok": False, "error": f"MySQL error: {exc}"}), 500

    response = make_response(
        jsonify(
            {
                "ok": True,
                "redirect_url": url_for("crud_portal"),
                "user": {
                    "id": user["id"],
                    "username": user["username"],
                    "email": user.get("email") or "",
                    "role": user.get("role") or "admin",
                },
            }
        )
    )
    _set_session_cookie(response, raw_session_token)
    return response


@app.route("/api/auth/me", methods=["GET"])
def auth_me():
    user = _get_authenticated_user()
    if not user:
        return jsonify({"ok": False, "authenticated": False}), 401
    return jsonify({"ok": True, "authenticated": True, "user": user})


@app.route("/api/auth/logout", methods=["POST"])
def auth_logout():
    raw_token = (request.cookies.get(SESSION_COOKIE_NAME) or "").strip()
    if raw_token:
        try:
            with get_cursor() as (_, cursor):
                cursor.execute(
                    "DELETE FROM auth_sessions WHERE token_hash = %s",
                    (_hash_token(raw_token),),
                )
        except MySQLdb.Error:
            pass
    response = make_response(jsonify({"ok": True, "redirect_url": url_for("website_home")}))
    _clear_session_cookie(response)
    return response


@app.route("/api/auth/forgot-password/request", methods=["POST"])
def forgot_password_request():
    """Verify registered email and send a real 6-digit OTP via Gmail SMTP."""
    ip = _client_ip()
    if _is_reset_rate_limited(ip):
        return (
            jsonify(
                {
                    "ok": False,
                    "error": "Too many reset requests. Please wait a few minutes and try again.",
                }
            ),
            429,
        )

    ok, msg = ensure_table_initialized()
    if not ok:
        return jsonify({"ok": False, "error": msg}), 503

    payload = request.get_json(silent=True) or {}
    email = str(payload.get("email") or "").strip()

    if not email:
        return (
            jsonify({"ok": False, "error": "Please enter your registered Email address."}),
            400,
        )

    _record_reset_request(ip)

    try:
        with get_cursor() as (_, cursor):
            cursor.execute(
                """
                SELECT id, username, email
                FROM admin_users
                WHERE LOWER(email) = LOWER(%s)
                LIMIT 1
                """,
                (email,),
            )
            user = cursor.fetchone()
            if not user:
                return (
                    jsonify(
                        {
                            "ok": False,
                            "error": "This Email address does not match our registered admin account.",
                        }
                    ),
                    404,
                )

            otp_code = f"{secrets.randbelow(900000) + 100000:06d}"
            cursor.execute(
                "UPDATE password_reset_otps SET used = 1 WHERE user_id = %s AND used = 0",
                (user["id"],),
            )
            cursor.execute(
                """
                INSERT INTO password_reset_otps (user_id, otp_hash, channel, attempts, used, expires_at)
                VALUES (%s, %s, 'email', 0, 0, DATE_ADD(UTC_TIMESTAMP(), INTERVAL %s MINUTE))
                """,
                (user["id"], _hash_token(otp_code), OTP_TTL_MINUTES),
            )
            _cleanup_expired_auth_rows(cursor)
    except MySQLdb.Error as exc:
        return jsonify({"ok": False, "error": f"MySQL error: {exc}"}), 500

    delivered, delivery_err = _send_otp_email(user["email"], otp_code, user["username"])
    if not delivered:
        try:
            with get_cursor() as (_, cursor):
                cursor.execute(
                    "UPDATE password_reset_otps SET used = 1 WHERE user_id = %s AND otp_hash = %s",
                    (user["id"], _hash_token(otp_code)),
                )
        except MySQLdb.Error:
            pass
        return jsonify({"ok": False, "error": delivery_err}), 503

    masked_email = _mask_email(user["email"])
    return jsonify(
        {
            "ok": True,
            "channel": "email",
            "masked_email": masked_email,
            "expires_minutes": OTP_TTL_MINUTES,
            "message": f"A 6-digit OTP has been sent to {masked_email}. Please check your inbox and enter it below.",
        }
    )


@app.route("/api/auth/forgot-password/reset", methods=["POST"])
def forgot_password_reset():
    """Verify 6-digit OTP linked to email and update the admin password."""
    ok, msg = ensure_table_initialized()
    if not ok:
        return jsonify({"ok": False, "error": msg}), 503

    payload = request.get_json(silent=True) or {}
    email = str(payload.get("email") or "").strip()
    otp = str(payload.get("otp") or "").strip()
    new_password = str(payload.get("new_password") or "")

    if not email or not otp or not new_password:
        return (
            jsonify(
                {
                    "ok": False,
                    "error": "Email, 6-digit OTP, and New Password are all required.",
                }
            ),
            400,
        )

    if len(new_password) < 6:
        return (
            jsonify(
                {
                    "ok": False,
                    "error": "New password must be at least 6 characters long.",
                }
            ),
            400,
        )

    otp_hash = _hash_token(otp)

    try:
        with get_cursor() as (_, cursor):
            cursor.execute(
                """
                SELECT id, username, email
                FROM admin_users
                WHERE LOWER(email) = LOWER(%s)
                LIMIT 1
                """,
                (email,),
            )
            user = cursor.fetchone()
            if not user:
                return (
                    jsonify(
                        {
                            "ok": False,
                            "error": "This Email address does not match our registered admin account.",
                        }
                    ),
                    404,
                )

            cursor.execute(
                """
                SELECT id, otp_hash, attempts
                FROM password_reset_otps
                WHERE user_id = %s AND used = 0 AND expires_at > UTC_TIMESTAMP()
                ORDER BY id DESC
                LIMIT 1
                """,
                (user["id"],),
            )
            otp_row = cursor.fetchone()
            if not otp_row:
                return (
                    jsonify(
                        {
                            "ok": False,
                            "error": "Verification code expired or not requested. Please request a new code.",
                        }
                    ),
                    400,
                )

            if otp_row["attempts"] >= OTP_MAX_ATTEMPTS:
                cursor.execute(
                    "UPDATE password_reset_otps SET used = 1 WHERE id = %s",
                    (otp_row["id"],),
                )
                return (
                    jsonify(
                        {
                            "ok": False,
                            "error": "Too many incorrect code attempts. Please request a new code.",
                        }
                    ),
                    429,
                )

            if not secrets.compare_digest(otp_row["otp_hash"], otp_hash):
                new_attempts = int(otp_row["attempts"]) + 1
                cursor.execute(
                    "UPDATE password_reset_otps SET attempts = %s WHERE id = %s",
                    (new_attempts, otp_row["id"]),
                )
                remaining = max(0, OTP_MAX_ATTEMPTS - new_attempts)
                return (
                    jsonify(
                        {
                            "ok": False,
                            "error": (
                                f"Invalid verification code. {remaining} attempt(s) remaining."
                                if remaining > 0
                                else "Invalid verification code. Please request a new code."
                            ),
                        }
                    ),
                    400,
                )

            new_hash = generate_password_hash(new_password)
            cursor.execute(
                "UPDATE admin_users SET password_hash = %s WHERE id = %s",
                (new_hash, user["id"]),
            )
            cursor.execute(
                "UPDATE password_reset_otps SET used = 1 WHERE user_id = %s",
                (user["id"],),
            )
            cursor.execute(
                "DELETE FROM auth_sessions WHERE user_id = %s",
                (user["id"],),
            )
    except MySQLdb.Error as exc:
        return jsonify({"ok": False, "error": f"MySQL error: {exc}"}), 500

    return jsonify(
        {
            "ok": True,
            "message": "Password reset successful! You can now log in with your new password.",
        }
    )


@app.route("/api/health", methods=["GET"])
def health():
    ok, message = ensure_table_initialized()
    payload: dict[str, Any] = {"ok": ok, "message": "Database ready" if ok else "Database unavailable"}
    if _get_authenticated_user():
        cfg = get_db_settings()
        payload.update(
            {
                "message": message,
                "database": cfg["database"],
                "table": "student_crud_records",
                "host": cfg["host"],
                "port": cfg["port"],
            }
        )
    return jsonify(payload)


# --- Protected Student CRUD API routes ---


@app.route("/api/students", methods=["GET"])
@require_auth
def list_students():
    ok, msg = ensure_table_initialized()
    if not ok:
        return jsonify({"error": msg}), 503
    query = str(request.args.get("q") or "").strip().lower()
    try:
        with get_cursor() as (_, cursor):
            if query:
                pattern = f"%{query}%"
                cursor.execute(
                    "SELECT id, name, address, phone_number, gmail, date_of_birth, course, fees, paid, due, created_at, updated_at "
                    "FROM student_crud_records "
                    "WHERE LOWER(id) LIKE %s OR LOWER(name) LIKE %s "
                    "ORDER BY created_at DESC",
                    (pattern, pattern),
                )
            else:
                cursor.execute(
                    "SELECT id, name, address, phone_number, gmail, date_of_birth, course, fees, paid, due, created_at, updated_at "
                    "FROM student_crud_records ORDER BY created_at DESC"
                )
            rows = cursor.fetchall()
        return jsonify({"students": [_serialize_row(r) for r in rows]})
    except MySQLdb.Error as exc:
        return jsonify({"error": f"MySQL error: {exc}"}), 500


@app.route("/api/students", methods=["POST"])
@require_auth
def create_student():
    ok, msg = ensure_table_initialized()
    if not ok:
        return jsonify({"error": msg}), 503
    payload = request.get_json(silent=True) or {}
    data, err = _validate_payload(payload)
    if err or not data:
        return jsonify({"error": err}), 400

    try:
        with get_cursor() as (_, cursor):
            cursor.execute("SELECT id FROM student_crud_records WHERE id = %s", (data["id"],))
            if cursor.fetchone():
                return jsonify({"error": f'Student ID "{data["id"]}" already exists.'}), 409

            cursor.execute(
                """
                INSERT INTO student_crud_records
                  (id, name, address, phone_number, gmail, date_of_birth, course, fees, paid, due)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    data["id"],
                    data["name"],
                    data["address"],
                    data["phone"],
                    data["gmail"],
                    data["dob"],
                    data["course"],
                    data["fees"],
                    data["paid"],
                    data["due"],
                ),
            )
            cursor.execute(
                "SELECT id, name, address, phone_number, gmail, date_of_birth, course, fees, paid, due, created_at, updated_at "
                "FROM student_crud_records WHERE id = %s",
                (data["id"],),
            )
            created = cursor.fetchone()
        return jsonify({"student": _serialize_row(created)}), 201
    except MySQLdb.Error as exc:
        return jsonify({"error": f"MySQL error: {exc}"}), 500


@app.route("/api/students/<path:original_id>", methods=["PUT"])
@require_auth
def update_student(original_id: str):
    ok, msg = ensure_table_initialized()
    if not ok:
        return jsonify({"error": msg}), 503
    payload = request.get_json(silent=True) or {}
    data, err = _validate_payload(payload)
    if err or not data:
        return jsonify({"error": err}), 400

    try:
        with get_cursor() as (_, cursor):
            cursor.execute("SELECT id FROM student_crud_records WHERE id = %s", (original_id,))
            if not cursor.fetchone():
                return jsonify({"error": f'Record "{original_id}" not found.'}), 404

            if data["id"].lower() != original_id.lower():
                cursor.execute("SELECT id FROM student_crud_records WHERE id = %s", (data["id"],))
                if cursor.fetchone():
                    return jsonify({"error": f'Student ID "{data["id"]}" already exists.'}), 409

            cursor.execute(
                """
                UPDATE student_crud_records
                SET id = %s,
                    name = %s,
                    address = %s,
                    phone_number = %s,
                    gmail = %s,
                    date_of_birth = %s,
                    course = %s,
                    fees = %s,
                    paid = %s,
                    due = %s
                WHERE id = %s
                """,
                (
                    data["id"],
                    data["name"],
                    data["address"],
                    data["phone"],
                    data["gmail"],
                    data["dob"],
                    data["course"],
                    data["fees"],
                    data["paid"],
                    data["due"],
                    original_id,
                ),
            )
            cursor.execute(
                "SELECT id, name, address, phone_number, gmail, date_of_birth, course, fees, paid, due, created_at, updated_at "
                "FROM student_crud_records WHERE id = %s",
                (data["id"],),
            )
            updated = cursor.fetchone()
        return jsonify({"student": _serialize_row(updated)})
    except MySQLdb.Error as exc:
        return jsonify({"error": f"MySQL error: {exc}"}), 500


@app.route("/api/students/<path:student_id>", methods=["DELETE"])
@require_auth
def delete_student(student_id: str):
    ok, msg = ensure_table_initialized()
    if not ok:
        return jsonify({"error": msg}), 503
    clean_id = student_id.strip()
    try:
        with get_cursor() as (_, cursor):
            cursor.execute(
                "SELECT id FROM student_crud_records WHERE LOWER(id) = LOWER(%s)",
                (clean_id,),
            )
            row = cursor.fetchone()
            if not row:
                return jsonify({"error": f'Student ID "{clean_id}" not found.'}), 404
            matched_id = row["id"]
            cursor.execute("DELETE FROM student_crud_records WHERE id = %s", (matched_id,))
        return jsonify({"deleted": matched_id})
    except MySQLdb.Error as exc:
        return jsonify({"error": f"MySQL error: {exc}"}), 500


@app.route("/api/students", methods=["DELETE"])
@require_auth
def clear_students():
    ok, msg = ensure_table_initialized()
    if not ok:
        return jsonify({"error": msg}), 503
    try:
        with get_cursor() as (_, cursor):
            cursor.execute("DELETE FROM student_crud_records")
        return jsonify({"cleared": True})
    except MySQLdb.Error as exc:
        return jsonify({"error": f"MySQL error: {exc}"}), 500


def _clean_money(val: Any) -> float:
    if val is None or val == "":
        return 0.0
    if isinstance(val, (int, float, Decimal)):
        return max(0.0, round(float(val), 2))
    cleaned = re.sub(r"[^0-9.\-]", "", str(val))
    try:
        return max(0.0, round(float(cleaned), 2))
    except ValueError:
        return 0.0


def _clean_dob(val: Any) -> str:
    if isinstance(val, datetime):
        return val.strftime("%Y-%m-%d")
    if isinstance(val, date):
        return val.strftime("%Y-%m-%d")
    raw = str(val or "").strip()
    if not raw:
        return "2000-01-01"
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%m/%d/%Y", "%Y/%m/%d", "%d.%m.%Y"):
        try:
            return datetime.strptime(raw[:10], fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return "2000-01-01"


def _map_import_headers(headers: list[Any]) -> dict[str, int]:
    aliases = {
        "id": {"id", "studentid", "student_id", "rollno", "rollnumber", "regno"},
        "name": {"name", "studentname", "student_name", "fullname", "full_name"},
        "address": {"address", "addr", "location", "city"},
        "phone": {"phone", "phonenumber", "phone_number", "mobile", "mobilenumber", "contact", "contactnumber"},
        "gmail": {"gmail", "email", "emailaddress", "email_address", "mail"},
        "dob": {"dob", "dateofbirth", "date_of_birth", "birthdate", "birth_date"},
        "course": {"course", "coursename", "course_name", "program"},
        "fees": {"fees", "fee", "totalfees", "total_fees", "coursefee"},
        "paid": {"paid", "paidamount", "paid_amount", "amountpaid", "feepaid"},
        "due": {"due", "dueamount", "due_amount", "balance", "pending"},
    }
    col_map: dict[str, int] = {}
    for idx, raw_h in enumerate(headers):
        key = re.sub(r"[^a-z0-9]", "", str(raw_h or "").strip().lower())
        for field, names in aliases.items():
            if key in names and field not in col_map:
                col_map[field] = idx
    return col_map


@app.route("/api/students/export/excel", methods=["GET"])
@require_auth
def export_students_excel():
    ok, msg = ensure_table_initialized()
    if not ok:
        return jsonify({"error": msg}), 503
    try:
        with get_cursor() as (_, cursor):
            cursor.execute(
                "SELECT id, name, address, phone_number, gmail, date_of_birth, course, fees, paid, due "
                "FROM student_crud_records ORDER BY created_at DESC"
            )
            rows = cursor.fetchall()
    except MySQLdb.Error as exc:
        return jsonify({"error": f"MySQL error: {exc}"}), 500

    wb = Workbook()
    ws = wb.active
    ws.title = "AIM COMPUTERS Students"
    headers = ["ID", "Name", "Address", "Phone Number", "Gmail", "Date of Birth", "Course", "Fees", "Paid", "Due"]
    ws.append(headers)

    header_fill = PatternFill(start_color="0B1F44", end_color="0B1F44", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True)
    for cell in ws[1]:
        cell.fill = header_fill
        cell.font = header_font

    for r in rows:
        item = _serialize_row(r)
        ws.append([
            item["id"],
            item["name"],
            item["address"],
            item["phone"],
            item["gmail"],
            item["dob"],
            item["course"],
            item["fees"],
            item["paid"],
            item["due"],
        ])

    for col in ws.columns:
        max_len = max((len(str(c.value or "")) for c in col), default=10)
        ws.column_dimensions[col[0].column_letter].width = min(max(max_len + 3, 12), 42)

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return send_file(
        buf,
        as_attachment=True,
        download_name="aim-computers-students.xlsx",
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )


@app.route("/api/students/import", methods=["POST"])
@require_auth
def import_students_file():
    ok, msg = ensure_table_initialized()
    if not ok:
        return jsonify({"error": msg}), 503

    uploaded = request.files.get("file")
    if not uploaded or not uploaded.filename:
        return jsonify({"error": "Please choose a CSV (.csv) or Excel (.xlsx) file to import."}), 400

    filename = uploaded.filename.lower()
    raw_bytes = uploaded.read()
    if not raw_bytes:
        return jsonify({"error": "The uploaded file is empty."}), 400

    raw_rows: list[list[Any]] = []
    try:
        if filename.endswith(".csv"):
            text = raw_bytes.decode("utf-8-sig", errors="replace")
            raw_rows = list(csv.reader(io.StringIO(text)))
        elif filename.endswith((".xlsx", ".xlsm")):
            wb = load_workbook(io.BytesIO(raw_bytes), data_only=True)
            ws = wb.active
            raw_rows = [list(r) for r in ws.iter_rows(values_only=True)]
        else:
            return jsonify({"error": "Unsupported file type. Please upload a .csv or .xlsx Excel file."}), 400
    except Exception as exc:
        return jsonify({"error": f"Could not read file: {exc}"}), 400

    if len(raw_rows) < 2:
        return jsonify({"error": "File must contain a header row and at least one student row."}), 400

    col_map = _map_import_headers(raw_rows[0])
    if "name" not in col_map:
        return (
            jsonify(
                {
                    "error": "Could not find a 'Name' column in the header row. "
                    "Expected columns: ID, Name, Address, Phone Number, Gmail, Date of Birth, Course, Fees, Paid, Due."
                }
            ),
            400,
        )

    inserted = 0
    updated = 0
    skipped = 0
    errors: list[str] = []

    try:
        with get_cursor() as (_, cursor):
            cursor.execute("SELECT id FROM student_crud_records")
            existing_ids = {r["id"] for r in cursor.fetchall()}
            max_num = 100
            for eid in existing_ids:
                m = re.search(r"(\d+)$", str(eid))
                if m:
                    max_num = max(max_num, int(m.group(1)))

            def _cell(row: list[Any], field: str) -> Any:
                idx = col_map.get(field)
                if idx is None or idx >= len(row):
                    return ""
                return row[idx] if row[idx] is not None else ""

            for row_num, row in enumerate(raw_rows[1:], start=2):
                if not any(str(v or "").strip() for v in row):
                    continue

                name = str(_cell(row, "name")).strip()
                if not name:
                    skipped += 1
                    errors.append(f"Row {row_num}: skipped (missing Name)")
                    continue

                student_id = str(_cell(row, "id")).strip()
                if not student_id:
                    max_num += 1
                    student_id = f"AIM-{max_num}"

                address = str(_cell(row, "address")).strip() or "-"
                phone = str(_cell(row, "phone")).strip()
                if isinstance(_cell(row, "phone"), float) and _cell(row, "phone").is_integer():
                    phone = str(int(_cell(row, "phone")))
                phone = phone or "0000000000"
                gmail = str(_cell(row, "gmail")).strip()
                dob = _clean_dob(_cell(row, "dob"))
                course = str(_cell(row, "course")).strip() or "MS - Office"
                fees = _clean_money(_cell(row, "fees"))
                paid = _clean_money(_cell(row, "paid"))
                raw_due = _cell(row, "due")
                due = max(0.0, round(fees - paid, 2)) if str(raw_due).strip() == "" else _clean_money(raw_due)

                is_existing = student_id in existing_ids
                cursor.execute(
                    """
                    INSERT INTO student_crud_records
                      (id, name, address, phone_number, gmail, date_of_birth, course, fees, paid, due)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    ON DUPLICATE KEY UPDATE
                      name = VALUES(name),
                      address = VALUES(address),
                      phone_number = VALUES(phone_number),
                      gmail = VALUES(gmail),
                      date_of_birth = VALUES(date_of_birth),
                      course = VALUES(course),
                      fees = VALUES(fees),
                      paid = VALUES(paid),
                      due = VALUES(due)
                    """,
                    (student_id, name, address, phone, gmail, dob, course, fees, paid, due),
                )
                if is_existing:
                    updated += 1
                else:
                    inserted += 1
                    existing_ids.add(student_id)
    except MySQLdb.Error as exc:
        return jsonify({"error": f"MySQL error during import: {exc}"}), 500

    return jsonify(
        {
            "ok": True,
            "inserted": inserted,
            "updated": updated,
            "skipped": skipped,
            "errors": errors[:10],
            "message": f"Import complete: {inserted} added, {updated} updated"
            + (f", {skipped} skipped" if skipped else "")
            + ".",
        }
    )


# --- Protected Faculty CRUD & CSV/Excel API routes ---


def _serialize_faculty_row(row: dict[str, Any]) -> dict[str, Any]:
    doj = row.get("date_of_joining")
    doj_str = doj.strftime("%Y-%m-%d") if isinstance(doj, (date, datetime)) else str(doj or "")
    sal = row.get("salary")
    salary_val = float(sal) if isinstance(sal, Decimal) else float(sal or 0)
    created = row.get("created_at")
    updated = row.get("updated_at")
    return {
        "id": row["id"],
        "name": row["name"],
        "phone": row["phone_number"],
        "qualification": row["qualification"],
        "subject": row["subject"],
        "address": row["address"],
        "salary": salary_val,
        "doj": doj_str,
        "created_at": created.strftime("%Y-%m-%d %H:%M:%S") if isinstance(created, datetime) else str(created or ""),
        "updated_at": updated.strftime("%Y-%m-%d %H:%M:%S") if isinstance(updated, datetime) else str(updated or ""),
    }


def _validate_faculty_payload(payload: dict[str, Any]) -> tuple[dict[str, Any] | None, str | None]:
    faculty_id = str(payload.get("id") or "").strip()
    name = str(payload.get("name") or "").strip()
    phone = str(payload.get("phone") or "").strip()
    qualification = str(payload.get("qualification") or "").strip()
    subject = str(payload.get("subject") or "").strip()
    address = str(payload.get("address") or "").strip()
    doj = str(payload.get("doj") or payload.get("date_of_joining") or "").strip()

    try:
        salary = float(payload.get("salary"))
    except (TypeError, ValueError):
        return None, "Salary must be a valid number."

    if not all([faculty_id, name, phone, qualification, subject, address, doj]):
        return None, "All fields (ID, Name, Phone Number, Qualification, Subject, Address, Date of Joining) are required."

    digits = "".join(ch for ch in phone if ch.isdigit())
    if len(digits) < 10:
        return None, "Please enter a valid 10-digit mobile number."

    if salary < 0:
        return None, "Salary cannot be negative."

    return {
        "id": faculty_id,
        "name": name,
        "phone": phone,
        "qualification": qualification,
        "subject": subject,
        "address": address,
        "salary": round(salary, 2),
        "doj": doj,
    }, None


@app.route("/api/faculty", methods=["GET"])
@require_auth
def list_faculty():
    ok, msg = ensure_table_initialized()
    if not ok:
        return jsonify({"error": msg}), 503
    query = str(request.args.get("q") or "").strip().lower()
    try:
        with get_cursor() as (_, cursor):
            if query:
                pattern = f"%{query}%"
                cursor.execute(
                    "SELECT id, name, phone_number, qualification, subject, address, salary, date_of_joining, created_at, updated_at "
                    "FROM faculty_crud_records "
                    "WHERE LOWER(id) LIKE %s OR LOWER(name) LIKE %s OR LOWER(subject) LIKE %s OR LOWER(qualification) LIKE %s "
                    "ORDER BY created_at DESC",
                    (pattern, pattern, pattern, pattern),
                )
            else:
                cursor.execute(
                    "SELECT id, name, phone_number, qualification, subject, address, salary, date_of_joining, created_at, updated_at "
                    "FROM faculty_crud_records ORDER BY created_at DESC"
                )
            rows = cursor.fetchall()
        return jsonify({"faculty": [_serialize_faculty_row(r) for r in rows]})
    except MySQLdb.Error as exc:
        return jsonify({"error": f"MySQL error: {exc}"}), 500


@app.route("/api/faculty", methods=["POST"])
@require_auth
def create_faculty():
    ok, msg = ensure_table_initialized()
    if not ok:
        return jsonify({"error": msg}), 503
    payload = request.get_json(silent=True) or {}
    data, err = _validate_faculty_payload(payload)
    if err or not data:
        return jsonify({"error": err}), 400

    try:
        with get_cursor() as (_, cursor):
            cursor.execute("SELECT id FROM faculty_crud_records WHERE id = %s", (data["id"],))
            if cursor.fetchone():
                return jsonify({"error": f'Faculty ID "{data["id"]}" already exists.'}), 409

            cursor.execute(
                """
                INSERT INTO faculty_crud_records
                  (id, name, phone_number, qualification, subject, address, salary, date_of_joining)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    data["id"],
                    data["name"],
                    data["phone"],
                    data["qualification"],
                    data["subject"],
                    data["address"],
                    data["salary"],
                    data["doj"],
                ),
            )
            cursor.execute(
                "SELECT id, name, phone_number, qualification, subject, address, salary, date_of_joining, created_at, updated_at "
                "FROM faculty_crud_records WHERE id = %s",
                (data["id"],),
            )
            created = cursor.fetchone()
        return jsonify({"faculty": _serialize_faculty_row(created)}), 201
    except MySQLdb.Error as exc:
        return jsonify({"error": f"MySQL error: {exc}"}), 500


@app.route("/api/faculty/<path:original_id>", methods=["PUT"])
@require_auth
def update_faculty(original_id: str):
    ok, msg = ensure_table_initialized()
    if not ok:
        return jsonify({"error": msg}), 503
    payload = request.get_json(silent=True) or {}
    data, err = _validate_faculty_payload(payload)
    if err or not data:
        return jsonify({"error": err}), 400

    try:
        with get_cursor() as (_, cursor):
            cursor.execute("SELECT id FROM faculty_crud_records WHERE id = %s", (original_id,))
            if not cursor.fetchone():
                return jsonify({"error": f'Faculty "{original_id}" not found.'}), 404

            if data["id"].lower() != original_id.lower():
                cursor.execute("SELECT id FROM faculty_crud_records WHERE id = %s", (data["id"],))
                if cursor.fetchone():
                    return jsonify({"error": f'Faculty ID "{data["id"]}" already exists.'}), 409

            cursor.execute(
                """
                UPDATE faculty_crud_records
                SET id = %s, name = %s, phone_number = %s, qualification = %s,
                    subject = %s, address = %s, salary = %s, date_of_joining = %s
                WHERE id = %s
                """,
                (
                    data["id"],
                    data["name"],
                    data["phone"],
                    data["qualification"],
                    data["subject"],
                    data["address"],
                    data["salary"],
                    data["doj"],
                    original_id,
                ),
            )
            cursor.execute(
                "SELECT id, name, phone_number, qualification, subject, address, salary, date_of_joining, created_at, updated_at "
                "FROM faculty_crud_records WHERE id = %s",
                (data["id"],),
            )
            updated = cursor.fetchone()
        return jsonify({"faculty": _serialize_faculty_row(updated)})
    except MySQLdb.Error as exc:
        return jsonify({"error": f"MySQL error: {exc}"}), 500


@app.route("/api/faculty/<path:faculty_id>", methods=["DELETE"])
@require_auth
def delete_faculty(faculty_id: str):
    ok, msg = ensure_table_initialized()
    if not ok:
        return jsonify({"error": msg}), 503
    clean_id = faculty_id.strip()
    try:
        with get_cursor() as (_, cursor):
            cursor.execute(
                "SELECT id FROM faculty_crud_records WHERE LOWER(id) = LOWER(%s)",
                (clean_id,),
            )
            row = cursor.fetchone()
            if not row:
                return jsonify({"error": f'Faculty ID "{clean_id}" not found.'}), 404
            matched_id = row["id"]
            cursor.execute("DELETE FROM faculty_crud_records WHERE id = %s", (matched_id,))
        return jsonify({"deleted": matched_id})
    except MySQLdb.Error as exc:
        return jsonify({"error": f"MySQL error: {exc}"}), 500


@app.route("/api/faculty/export/excel", methods=["GET"])
@require_auth
def export_faculty_excel():
    ok, msg = ensure_table_initialized()
    if not ok:
        return jsonify({"error": msg}), 503
    try:
        with get_cursor() as (_, cursor):
            cursor.execute(
                "SELECT id, name, phone_number, qualification, subject, address, salary, date_of_joining "
                "FROM faculty_crud_records ORDER BY created_at DESC"
            )
            rows = cursor.fetchall()
    except MySQLdb.Error as exc:
        return jsonify({"error": f"MySQL error: {exc}"}), 500

    wb = Workbook()
    ws = wb.active
    ws.title = "AIM COMPUTERS Faculty"
    headers = ["ID", "Name", "Phone Number", "Qualification", "Subject", "Address", "Salary", "Date of Joining"]
    ws.append(headers)

    header_fill = PatternFill(start_color="0B1F44", end_color="0B1F44", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True)
    for cell in ws[1]:
        cell.fill = header_fill
        cell.font = header_font

    for r in rows:
        item = _serialize_faculty_row(r)
        ws.append([
            item["id"],
            item["name"],
            item["phone"],
            item["qualification"],
            item["subject"],
            item["address"],
            item["salary"],
            item["doj"],
        ])

    for col in ws.columns:
        max_len = max((len(str(c.value or "")) for c in col), default=10)
        ws.column_dimensions[col[0].column_letter].width = min(max(max_len + 3, 12), 42)

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return send_file(
        buf,
        as_attachment=True,
        download_name="aim-computers-faculty.xlsx",
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )


@app.route("/api/faculty/import", methods=["POST"])
@require_auth
def import_faculty_file():
    ok, msg = ensure_table_initialized()
    if not ok:
        return jsonify({"error": msg}), 503

    uploaded = request.files.get("file")
    if not uploaded or not uploaded.filename:
        return jsonify({"error": "Please choose a CSV (.csv) or Excel (.xlsx) file to import."}), 400

    filename = uploaded.filename.lower()
    raw_bytes = uploaded.read()
    if not raw_bytes:
        return jsonify({"error": "The uploaded file is empty."}), 400

    raw_rows: list[list[Any]] = []
    try:
        if filename.endswith(".csv"):
            text = raw_bytes.decode("utf-8-sig", errors="replace")
            raw_rows = list(csv.reader(io.StringIO(text)))
        elif filename.endswith((".xlsx", ".xlsm")):
            wb = load_workbook(io.BytesIO(raw_bytes), data_only=True)
            ws = wb.active
            raw_rows = [list(r) for r in ws.iter_rows(values_only=True)]
        else:
            return jsonify({"error": "Unsupported file type. Please upload a .csv or .xlsx Excel file."}), 400
    except Exception as exc:
        return jsonify({"error": f"Could not read file: {exc}"}), 400

    if len(raw_rows) < 2:
        return jsonify({"error": "File must contain a header row and at least one faculty row."}), 400

    aliases = {
        "id": {"id", "facultyid", "faculty_id", "empid", "staffid"},
        "name": {"name", "facultyname", "faculty_name", "fullname", "staffname"},
        "phone": {"phone", "phonenumber", "phone_number", "mobile", "contact"},
        "qualification": {"qualification", "degree", "education"},
        "subject": {"subject", "subjects", "course", "specialization"},
        "address": {"address", "addr", "location", "city"},
        "salary": {"salary", "pay", "monthlysalary"},
        "doj": {"doj", "dateofjoining", "date_of_joining", "joiningdate", "joineddate"},
    }
    col_map: dict[str, int] = {}
    for idx, raw_h in enumerate(raw_rows[0]):
        key = re.sub(r"[^a-z0-9]", "", str(raw_h or "").strip().lower())
        for field, names in aliases.items():
            if key in names and field not in col_map:
                col_map[field] = idx

    if "name" not in col_map:
        return jsonify({"error": "Could not find a 'Name' column in the header row."}), 400

    inserted = 0
    updated = 0
    skipped = 0

    try:
        with get_cursor() as (_, cursor):
            cursor.execute("SELECT id FROM faculty_crud_records")
            existing_ids = {r["id"] for r in cursor.fetchall()}
            max_num = 100
            for eid in existing_ids:
                m = re.search(r"(\d+)$", str(eid))
                if m:
                    max_num = max(max_num, int(m.group(1)))

            def _cell(row: list[Any], field: str) -> Any:
                idx = col_map.get(field)
                if idx is None or idx >= len(row):
                    return ""
                return row[idx] if row[idx] is not None else ""

            for row in raw_rows[1:]:
                if not any(str(v or "").strip() for v in row):
                    continue
                name = str(_cell(row, "name")).strip()
                if not name:
                    skipped += 1
                    continue
                faculty_id = str(_cell(row, "id")).strip()
                if not faculty_id:
                    max_num += 1
                    faculty_id = f"FAC-{max_num}"
                raw_phone = _cell(row, "phone")
                phone = str(int(raw_phone)) if isinstance(raw_phone, float) and raw_phone.is_integer() else str(raw_phone).strip()
                phone = phone or "0000000000"
                qualification = str(_cell(row, "qualification")).strip() or "-"
                subject = str(_cell(row, "subject")).strip() or "-"
                address = str(_cell(row, "address")).strip() or "-"
                salary = _clean_money(_cell(row, "salary"))
                doj = _clean_dob(_cell(row, "doj"))

                is_existing = faculty_id in existing_ids
                cursor.execute(
                    """
                    INSERT INTO faculty_crud_records
                      (id, name, phone_number, qualification, subject, address, salary, date_of_joining)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                    ON DUPLICATE KEY UPDATE
                      name = VALUES(name),
                      phone_number = VALUES(phone_number),
                      qualification = VALUES(qualification),
                      subject = VALUES(subject),
                      address = VALUES(address),
                      salary = VALUES(salary),
                      date_of_joining = VALUES(date_of_joining)
                    """,
                    (faculty_id, name, phone, qualification, subject, address, salary, doj),
                )
                if is_existing:
                    updated += 1
                else:
                    inserted += 1
                    existing_ids.add(faculty_id)
    except MySQLdb.Error as exc:
        return jsonify({"error": f"MySQL error during faculty import: {exc}"}), 500

    return jsonify(
        {
            "ok": True,
            "inserted": inserted,
            "updated": updated,
            "skipped": skipped,
            "message": f"Faculty import complete: {inserted} added, {updated} updated"
            + (f", {skipped} skipped" if skipped else "")
            + ".",
        }
    )


if __name__ == "__main__":
    ensure_table_initialized()
    host = os.getenv("FLASK_HOST", "127.0.0.1")
    port = int(os.getenv("PORT") or os.getenv("FLASK_PORT") or "8092")
    debug = os.getenv("FLASK_DEBUG", "false").lower() == "true"
    app.run(host=host, port=port, debug=debug)
