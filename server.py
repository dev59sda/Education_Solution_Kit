import http.server
import json
import sqlite3
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DB = ROOT / "swit.db"
HOST = "127.0.0.1"
PORT = 8002


def db():
    connection = sqlite3.connect(DB, timeout=15)
    connection.execute("""
        CREATE TABLE IF NOT EXISTS kv (
            key TEXT PRIMARY KEY,
            value TEXT
        )
    """)
    connection.execute("""
        CREATE TABLE IF NOT EXISTS admin (
            school TEXT PRIMARY KEY,
            admin TEXT,
            password TEXT
        )
    """)
    connection.commit()
    return connection


class SWITServer(http.server.SimpleHTTPRequestHandler):

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_json(self, data, status=200):
        body = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = urllib.parse.urlparse(self.path)

        if path.path == "/api/health":
            connection = db()
            connection.close()
            self.send_json({
                "ok": True,
                "database": str(DB),
                "port": PORT
            })
            return

        if path.path == "/api/all":
            connection = db()
            rows = connection.execute(
                "SELECT key, value FROM kv ORDER BY key"
            ).fetchall()
            connection.close()
            self.send_json({key: value for key, value in rows})
            return

        if path.path == "/api/kv":
            query = urllib.parse.parse_qs(path.query)
            key = query.get("key", [""])[0]

            connection = db()
            row = connection.execute(
                "SELECT value FROM kv WHERE key = ?", (key,)
            ).fetchone()
            connection.close()

            self.send_json({
                "key": key,
                "value": row[0] if row else None
            })
            return

        super().do_GET()

    def do_POST(self):
        path = urllib.parse.urlparse(self.path).path

        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length > 10_000_000:
                self.send_json({"ok": False, "error": "Request too large"}, 413)
                return

            raw = self.rfile.read(length).decode("utf-8")
            data = json.loads(raw or "{}")

            if path == "/api/kv":
                key = data.get("key")
                value = data.get("value")

                if not isinstance(key, str) or not key:
                    self.send_json({"ok": False, "error": "Invalid key"}, 400)
                    return

                if not isinstance(value, str):
                    self.send_json({"ok": False, "error": "Value must be text"}, 400)
                    return

                connection = db()
                connection.execute(
                    "INSERT OR REPLACE INTO kv(key, value) VALUES(?, ?)",
                    (key, value)
                )
                connection.commit()
                connection.close()

                self.send_json({"ok": True, "key": key})
                return

            if path == "/api/remove":
                key = data.get("key")
                if not isinstance(key, str) or not key:
                    self.send_json({"ok": False, "error": "Invalid key"}, 400)
                    return

                connection = db()
                connection.execute("DELETE FROM kv WHERE key = ?", (key,))
                connection.commit()
                connection.close()
                self.send_json({"ok": True, "key": key})
                return

            if path == "/api/clear":
                connection = db()
                connection.execute("DELETE FROM kv")
                connection.commit()
                connection.close()
                self.send_json({"ok": True})
                return

            if path == "/api/migrate":
                if not isinstance(data, dict):
                    self.send_json({"ok": False, "error": "Expected key-value object"}, 400)
                    return

                if not all(
                    isinstance(k, str) and k and isinstance(v, str)
                    for k, v in data.items()
                ):
                    self.send_json({"ok": False, "error": "Invalid migration data"}, 400)
                    return

                connection = db()
                connection.execute("""
                    CREATE TABLE IF NOT EXISTS kv_migration_backup (
                        key TEXT,
                        value TEXT,
                        backed_up_at TEXT DEFAULT CURRENT_TIMESTAMP
                    )
                """)

                connection.execute("BEGIN")
                for key, value in data.items():
                    old = connection.execute(
                        "SELECT value FROM kv WHERE key = ?", (key,)
                    ).fetchone()

                    if old is not None and old[0] != value:
                        connection.execute(
                            "INSERT INTO kv_migration_backup(key, value) VALUES(?, ?)",
                            (key, old[0])
                        )

                    connection.execute(
                        "INSERT OR REPLACE INTO kv(key, value) VALUES(?, ?)",
                        (key, value)
                    )

                connection.commit()
                connection.close()

                self.send_json({
                    "ok": True,
                    "migrated": len(data)
                })
                return

            self.send_json({"ok": False, "error": "Unknown endpoint"}, 404)

        except Exception as error:
            self.send_json({
                "ok": False,
                "error": str(error)
            }, 500)

    def log_message(self, format, *args):
        print("[SWIT]", format % args)


if __name__ == "__main__":
    connection = db()
    connection.close()

    print(f"SWIT application and SQLite server: http://127.0.0.1:{PORT}")
    print(f"Database: {DB}")

    server = http.server.ThreadingHTTPServer((HOST, PORT), SWITServer)
    server.serve_forever()
