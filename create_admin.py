"""CLI helper to create or update AIM COMPUTERS admin users in MySQL."""

from __future__ import annotations

import argparse
import getpass
import sys

from werkzeug.security import generate_password_hash

import server


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Create or reset an admin user in MySQL (admin_users)."
    )
    parser.add_argument("--username", help="Admin username (e.g. admin)")
    parser.add_argument("--email", default="", help="Admin email (optional)")
    parser.add_argument("--password", help="Password (omit to enter securely via prompt)")
    parser.add_argument("--role", default="admin", help="Role label (default: admin)")
    parser.add_argument(
        "--hash",
        action="store_true",
        help="Only print a password hash for ADMIN_PASSWORD_HASH (no DB write)",
    )
    args = parser.parse_args()

    if args.hash:
        pw = args.password or getpass.getpass("Password to hash: ")
        if not pw:
            print("Error: password cannot be empty.", file=sys.stderr)
            return 1
        print(generate_password_hash(pw))
        return 0

    username = (args.username or input("Admin username: ")).strip()
    if not username:
        print("Error: username is required.", file=sys.stderr)
        return 1

    email = (args.email or input("Admin email (optional): ")).strip()
    password = args.password or getpass.getpass("Password: ")
    if not password:
        print("Error: password cannot be empty.", file=sys.stderr)
        return 1

    ok, msg = server.ensure_table_initialized()
    if not ok:
        print(f"Database initialization failed: {msg}", file=sys.stderr)
        return 1

    pw_hash = generate_password_hash(password)
    with server.get_cursor() as (_, cursor):
        cursor.execute(
            "SELECT id FROM admin_users WHERE LOWER(username) = LOWER(%s)",
            (username,),
        )
        existing = cursor.fetchone()
        if existing:
            cursor.execute(
                """
                UPDATE admin_users
                SET email = %s, password_hash = %s, role = %s
                WHERE id = %s
                """,
                (email, pw_hash, args.role, existing["id"]),
            )
            cursor.execute("DELETE FROM auth_sessions WHERE user_id = %s", (existing["id"],))
            print(f'Updated admin user "{username}" (existing sessions revoked).')
        else:
            cursor.execute(
                """
                INSERT INTO admin_users (username, email, password_hash, role)
                VALUES (%s, %s, %s, %s)
                """,
                (username, email, pw_hash, args.role),
            )
            print(f'Created admin user "{username}".')
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
