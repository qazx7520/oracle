import base64
import json
import os
import secrets
import socket
import sqlite3
import ssl
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from contextlib import closing
from http.client import HTTPSConnection
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "deploy/private-beta"))
from sqlite_snapshot import copy_database


class Fixture(BaseHTTPRequestHandler):
    def reply(self):
        payload = json.dumps({
            "path": self.path, "host": self.headers["Host"],
            "origin": self.headers["Origin"], "authorization": self.headers["Authorization"],
            "role": self.headers["X-Forwarded-User"], "cookie": self.headers["Cookie"],
        }).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Set-Cookie", "waka_plaza=fixture; HttpOnly; SameSite=Strict; Path=/oracle/plaza-api/")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    do_GET = do_POST = reply

    def log_message(self, *_args):
        return


class GatewayTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        caddy = os.environ.get("WAKA_CADDY", "caddy")
        cls.temp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.temp.cleanup)
        cls.root = Path(cls.temp.name)
        cls.alice, cls.bob = secrets.token_urlsafe(24), secrets.token_urlsafe(24)
        invites = cls.root / "invites.caddy"
        hashes = [subprocess.check_output([caddy, "hash-password", "--plaintext", password], text=True).strip()
                  for password in (cls.alice, cls.bob)]
        invites.write_text(f"alice {hashes[0]}\nbob {hashes[1]}\n")
        invites.chmod(0o600)
        cert, key = cls.root / "cert.pem", cls.root / "key.pem"
        subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
                        "-subj", "/CN=127.0.0.1", "-addext", "subjectAltName=IP:127.0.0.1",
                        "-keyout", str(key), "-out", str(cert)],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        cls.context = ssl.create_default_context(cafile=str(cert))
        server = ThreadingHTTPServer(("127.0.0.1", 8925), Fixture)
        cls.addClassCleanup(server.server_close)
        cls.addClassCleanup(server.shutdown)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        with closing(socket.socket()) as port:
            port.bind(("127.0.0.1", 0))
            cls.port = port.getsockname()[1]
        cls.origin = f"https://127.0.0.1:{cls.port}"
        env = {**os.environ, "WAKA_BETA_ORIGIN": cls.origin, "WAKA_BETA_CERT": str(cert),
               "WAKA_BETA_KEY": str(key), "WAKA_BETA_INVITES": str(invites),
               "WAKA_BETA_CONTROL_DIR": str(cls.root), "WAKA_BETA_BIND": "127.0.0.1",
               "XDG_DATA_HOME": str(cls.root), "XDG_CONFIG_HOME": str(cls.root)}
        config = str(ROOT / "deploy/private-beta/Caddyfile")
        subprocess.run([caddy, "validate", "--config", config, "--adapter", "caddyfile"],
                       check=True, env=env, capture_output=True)
        log = (cls.root / "caddy.log").open("w+")
        cls.addClassCleanup(log.close)
        process = subprocess.Popen([caddy, "run", "--config", config, "--adapter", "caddyfile"],
                                   env=env, stdout=log, stderr=log)
        def stop():
            process.terminate()
            process.wait(timeout=5)
        cls.addClassCleanup(stop)
        for _ in range(50):
            try:
                cls.fetch("/oracle/")
                break
            except OSError:
                time.sleep(0.08)
        else:
            log.seek(0)
            raise RuntimeError(log.read())

    @classmethod
    def fetch(cls, path, *, user=None, password=None, method="GET", origin=None, body=None, headers=None):
        with closing(HTTPSConnection("127.0.0.1", cls.port, context=cls.context, timeout=5)) as conn:
            outgoing = dict(headers or {})
            if user:
                auth = base64.b64encode(f"{user}:{password}".encode()).decode()
                outgoing["Authorization"] = "Basic " + auth
            if origin:
                outgoing["Origin"] = origin
            conn.request(method, path, body=body, headers=outgoing)
            response = conn.getresponse()
            return response.status, response.headers, response.read()

    def as_alice(self, path, **kwargs):
        return self.fetch(path, user="alice", password=self.alice, **kwargs)

    def test_invites_gate_html_and_api(self):
        for path in ("/oracle/", "/oracle/plaza-api/posts", "/oracle/plaza-api/moderation"):
            status, headers, body = self.fetch(path)
            self.assertEqual(status, 401)
            self.assertIn("Basic", headers["WWW-Authenticate"])
            self.assertEqual(headers["X-Robots-Tag"], "noindex, nofollow")
            self.assertEqual(headers["Cache-Control"], "no-store")
            self.assertNotIn(b"fixture", body)
        self.assertEqual(self.fetch("/oracle/", user="alice", password="wrong")[0], 401)
        self.assertEqual(self.fetch("/oracle/", user="bob", password=self.bob)[0], 200)
        self.assertEqual(self.as_alice("/not-a-beta-route")[0], 404)

    def test_origin_identity_and_cookie(self):
        session = "/oracle/plaza-api/session"
        self.assertEqual(self.as_alice(session, method="POST", origin="https://other.example", body=b"{}")[0], 403)
        self.assertEqual(self.as_alice(session, method="POST", body=b"{}")[0], 403)
        status, headers, body = self.as_alice(session, method="POST", origin=self.origin, body=b"{}",
            headers={"X-Forwarded-User": "moderator", "Cookie": "existing=fixture"})
        self.assertEqual(status, 200)
        data = json.loads(body)
        self.assertEqual(data["host"], "127.0.0.1:8925")
        self.assertEqual(data["origin"], "http://127.0.0.1:8925")
        self.assertEqual(data["cookie"], "existing=fixture")
        self.assertIsNone(data["authorization"])
        self.assertIsNone(data["role"])
        self.assertIn("HttpOnly; SameSite=Strict; Path=/oracle/plaza-api/; Secure", headers["Set-Cookie"])

    def test_pause_and_emergency_close(self):
        paused = self.root / "writes-paused"
        paused.touch()
        self.addCleanup(paused.unlink, missing_ok=True)
        paths = ("/oracle/plaza-api/posts", "/oracle/plaza-api/posts/"+"a"*32+"/comments")
        for path in paths:
            self.assertEqual(self.as_alice(path, method="POST", origin=self.origin, body=b"{}")[0], 503)
            self.assertEqual(self.as_alice(path)[0], 200)
        self.assertEqual(self.as_alice("/oracle/plaza-api/session", method="POST", origin=self.origin, body=b"{}")[0], 200)
        closed = self.root / "beta-closed"
        closed.touch()
        self.addCleanup(closed.unlink, missing_ok=True)
        self.assertEqual(self.as_alice("/oracle/")[0], 503)
        self.assertEqual(self.as_alice("/oracle/plaza-api/posts")[0], 503)
        closed.unlink()
        self.assertEqual(self.as_alice("/oracle/")[0], 200)


class DatabaseTests(unittest.TestCase):
    def test_snapshot_wal_and_restore_isolation(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            source, backup, restored = (root / name for name in ("source.db", "backup.db", "restored.db"))
            with closing(sqlite3.connect(source)) as db:
                db.execute("PRAGMA journal_mode=WAL")
                db.execute("CREATE TABLE fixture(post TEXT)")
                db.execute("INSERT INTO fixture VALUES('가상 게시글')")
                db.commit()
                self.assertTrue((root/"source.db-wal").exists())
                copy_database(source, backup)
                db.execute("DELETE FROM fixture")
                db.commit()
            copy_database(backup, restored, restore=True)
            self.assertEqual(backup.stat().st_mode & 0o777, 0o600)
            self.assertEqual(restored.stat().st_mode & 0o777, 0o600)
            with closing(sqlite3.connect(restored)) as db:
                self.assertEqual(db.execute("SELECT post FROM fixture").fetchall(), [("가상 게시글",)])
            with closing(sqlite3.connect(source)) as db:
                self.assertEqual(db.execute("SELECT post FROM fixture").fetchall(), [])
            with self.assertRaises(ValueError):
                copy_database(backup, restored, restore=True)

    def test_invalid_backup_and_sidecars(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            source, destination = root/"invalid.db", root/"out.db"
            source.write_text("not a SQLite file")
            with self.assertRaises(sqlite3.DatabaseError):
                copy_database(source, destination, restore=True)
            self.assertFalse(destination.exists())
            self.assertEqual(list(root.glob(".waka-snapshot-*")), [])
            (root/"out.db-wal").touch()
            with self.assertRaises(ValueError):
                copy_database(source, destination, restore=True)


if __name__ == "__main__":
    unittest.main(verbosity=2)
