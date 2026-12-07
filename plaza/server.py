"""Invite-only Kokoro Plaza and the existing static Waka app."""
import argparse
import json
import mimetypes
import os
import re
import sqlite3
import time
from collections import deque
from html import escape
from http.cookies import CookieError, SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from urllib.parse import parse_qs, urlsplit

from store import DAY, Problem, Store, field, require

ROOT = Path(__file__).resolve().parents[1]
MOUNT = "/oracle/"
API = f"{MOUNT}plaza-api/"
PLAZA = f"{MOUNT}plaza/"
COOKIE = "waka_plaza"
CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
STATIC_TREES = ("cards/", "bgm/", "waka_assets/", "site/", "guide/", "ja/guide/")
STATIC_ROOT = {"index.html","404.html","background.webp","tokyo-background.jpg","ja/plaza/index.html",
               "recommend-local.js","recommend-ui.js","waka-legacy.css","waka-v21.css"}
PLAZA_FILES = {"index.html","plaza.css","plaza.js","bridge.js","bridge.css"}


def catalog(project):
    source = (project / "index.html").read_text()
    data = json.loads(re.search(r"^ +const wakaDatabase = (.*);$",source,re.M).group(1))
    keys = ("deckId","number","author","original","image")
    for item in data:
        expected = f"cards/card_{item['deckId']:03}.webp"
        if item["image"]!=expected or not (project/expected).is_file():
            raise ValueError(f"Invalid image mapping for card {item['deckId']}")
    if any(sorted(item[key] for item in data)!=list(range(1,101)) for key in ("deckId","number")):
        raise ValueError("Invalid deck or work numbers")
    return {item["deckId"]:{key:item[key] for key in keys} for item in data}


class Site(ThreadingHTTPServer):
    def __init__(self, port, root, store, waka_home=None):
        super().__init__(("127.0.0.1",port), Handler)
        self.root, self.store, self.waka_home = root, store, waka_home
        self.host = f"127.0.0.1:{self.server_port}"
        self.origin = f"http://{self.host}"
        self.login_attempts, self.lock = deque(), Lock()

    def limit_login(self):
        with self.lock:
            stamp = time.monotonic()
            while self.login_attempts and self.login_attempts[0] < stamp-60:
                self.login_attempts.popleft()
            require(len(self.login_attempts)<30,429,"rate")
            self.login_attempts.append(stamp)


class Handler(BaseHTTPRequestHandler):
    def log_message(self,*_args):
        return

    def log_error(self,*_args):
        return

    def reply(self,status,body,mime,cookie=None,plaza=False,location=None):
        self.send_response(status)
        self.send_header("Content-Type",mime)
        self.send_header("Content-Length",str(len(body)))
        self.send_header("Cache-Control","no-store" if plaza or mime.startswith("text/html") else "private, max-age=300")
        self.send_header("Referrer-Policy","no-referrer")
        self.send_header("X-Robots-Tag","noindex, nofollow")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("X-Frame-Options","DENY")
        if plaza:
            self.send_header("Content-Security-Policy",CSP)
        if cookie is not None:
            age = 30*DAY//1000 if cookie else 0
            self.send_header("Set-Cookie",f"{COOKIE}={cookie}; Path={API}; HttpOnly; SameSite=Strict; Max-Age={age}")
        if location:
            self.send_header("Location", location)
        self.end_headers()
        if self.command!="HEAD":
            self.wfile.write(body)

    def json(self,status,payload,cookie=None):
        self.reply(status,json.dumps(payload,ensure_ascii=False).encode(),"application/json; charset=utf-8",cookie,plaza=True)

    def token(self):
        try:
            cookies = SimpleCookie(self.headers.get("Cookie",""))
        except CookieError:
            return ""
        value = cookies.get(COOKIE)
        return value.value if value and len(value.value)==43 else ""

    def json_body(self):
        require(self.headers.get_content_type()=="application/json",415,"invalid")
        length = self.headers.get("Content-Length","")
        require(re.fullmatch(r"[0-9]{1,5}",length) and int(length)<=35_000,413,"invalid")
        try:
            value = json.loads(self.rfile.read(int(length)))
        except (ValueError,UnicodeError,RecursionError):
            raise Problem(400,"invalid") from None
        require(isinstance(value,dict) and len(value)<=16)
        return value

    def api(self,url):
        method = self.command
        require(len(url.query)<1024)
        path = url.path[len(API):].split("/")
        data = {}
        if method!="GET":
            require(self.headers.get("Origin")==self.server.origin,403,"forbidden")
            data = self.json_body()
        store = self.server.store
        token, cookie, failure = self.token(), None, None
        with store.connect() as db:
            db.execute("BEGIN" if method=="GET" else "BEGIN IMMEDIATE")
            user = store.user(db,token)
            if path==["session"] and method=="POST":
                self.server.limit_login()
                require(not user,409,"active")
                cookie = store.activate(db,field(data,"invite",43,required=True))
                result = Store.profile(store.user(db,cookie))
            elif path==["logout"] and method=="POST":
                if user:
                    db.execute("DELETE FROM sessions WHERE owner=?",(user["id"],))
                result, cookie = {}, ""
            else:
                require(user,401,"session")
                if method!="GET" and path!=["me"]:
                    store.throttle(db,user["id"])
                db.execute("SAVEPOINT change")
                try:
                    query = {key:values[0] for key,values in parse_qs(url.query, max_num_fields=8).items()}
                    result = store.api(db,user,method,path,query,data)
                except Problem as error:
                    db.execute("ROLLBACK TO change")
                    failure = error
                db.execute("RELEASE change")
                if failure is None and path==["me"] and method=="DELETE":
                    cookie = ""
        if failure:
            raise failure
        self.json(200,result,cookie)

    def static_file(self,url):
        path = url.path
        require(self.command in ("GET","HEAD") and path.startswith(MOUNT),404,"missing")
        if path==PLAZA[:-1]:
            self.reply(308,b"","text/plain",location=PLAZA+("?" + url.query if url.query else ""))
            return
        relative = path[len(MOUNT):]
        require(all(not part.startswith(".") for part in relative.split("/")),404,"missing")
        if not relative or relative.endswith("/"):
            relative += "index.html"
        in_plaza = relative.startswith("plaza/")
        if in_plaza:
            if not self.server.store and relative=="plaza/index.html":
                relative="plaza/intro.html"
            else:
                require(self.server.store and relative[6:] in PLAZA_FILES,404,"missing")
        else:
            require(relative in STATIC_ROOT or relative.startswith(STATIC_TREES),404,"missing")
        target = (self.server.root/relative).resolve()
        require(target.is_relative_to(self.server.root) and target.is_file(),404,"missing")
        body = target.read_bytes()
        if relative=="plaza/index.html" and self.server.waka_home:
            new_home = '<a id="home" href="'+escape(self.server.waka_home, quote=True)+'">'
            body = body.replace(b'<a id="home" href="../">',new_home.encode(),1)
        if self.server.store and relative=="index.html":
            body = body.replace(b"<body",b"<body data-plaza-beta",1)
            body = body.replace(b"</body>",b'<script defer src="plaza/bridge.js"></script></body>',1)
        mime = mimetypes.guess_type(target)[0] or "application/octet-stream"
        if mime.startswith("text/") or mime in ("application/javascript",):
            mime += "; charset=utf-8"
        self.reply(200,body,mime,plaza=in_plaza)

    def dispatch(self):
        try:
            require(self.headers.get("Host")==self.server.host,403,"forbidden")
            url = urlsplit(self.path)
            require(not url.netloc and 0<len(url.path)<1024 and len(url.query)<1024,404,"missing")
            if url.path.startswith(API):
                require(self.server.store and self.command!="HEAD",404,"missing")
                return self.api(url)
            self.static_file(url)
        except Problem as error:
            self.json(error.status,{"error":error.code})
        except (BrokenPipeError,ConnectionResetError):
            pass
        except (UnicodeError,ValueError):
            self.json(400,{"error":"invalid"})
        except (OSError,sqlite3.Error):
            self.json(503,{"error":"unavailable"})

    do_GET = do_HEAD = do_POST = do_PUT = do_DELETE = dispatch


def waka_home_url(value):
    try:
        url = urlsplit(value)
    except ValueError:
        raise argparse.ArgumentTypeError("Use an HTTPS Waka homepage URL") from None
    if (url.scheme!="https" or not url.hostname or url.username is not None or url.password is not None
            or url.query or url.fragment or not url.path.endswith("/")):
        raise argparse.ArgumentTypeError("Use an HTTPS Waka homepage URL ending in /")
    return value


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action",choices=["serve","invite","purge"],nargs="?",default="serve")
    parser.add_argument("--port",type=int,default=8925)
    parser.add_argument("--db",type=Path,default=os.environ.get("WAKA_PLAZA_DB"))
    parser.add_argument("--waka-home",type=waka_home_url,default=os.environ.get("WAKA_SITE_HOME"))
    parser.add_argument("--role",choices=["member","moderator"],default="member")
    parser.add_argument("--days",type=int,default=3)
    args = parser.parse_args()
    on = os.environ.get("WAKA_PLAZA")=="1"
    store = None
    if args.action!="serve" or on:
        if not args.db or args.db.resolve().is_relative_to(ROOT):
            parser.error("Pass a database path outside the project and document root")
        os.umask(0o077)
        approved = [int(key) for key in os.environ.get("WAKA_APPROVED_CARDS","").split(",") if key]
        if any(not 1<=key<=80 or key==66 for key in approved):
            parser.error("An unreviewed card cannot be approved")
        store = Store(args.db.resolve(),catalog(ROOT),approved)
    if args.action=="invite":
        if not 1<=args.days<=7:
            parser.error("Invite duration must be 1 to 7 days")
        print(store.issue(args.role,args.days))
    elif args.action=="purge":
        with store.connect() as db:
            store.purge(db)
    else:
        with Site(args.port,ROOT,store,args.waka_home) as server:
            print(server.origin+MOUNT,flush=True)
            server.serve_forever()


if __name__=="__main__":
    main()
