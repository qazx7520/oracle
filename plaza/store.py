"""SQLite persistence and access rules for the invite-only plaza."""
import hashlib
import re
import secrets
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path

PAGE = 12
DAY = 86_400_000
ID = re.compile(r"[a-f0-9]{32}")
KINDS = ("poem", "diary", "short", "reflection", "free")
MOODS = ("설렘", "그리움", "슬픔", "희망", "외로움", "행복", "불안", "평온")
REASONS = ("abuse", "harassment", "privacy", "spam", "threat", "safety", "copyright", "other")
CONTACT = re.compile(r"[\w.+-]+@[\w.-]+\.[a-z]{2,}|https?://|www\.|(?<!\d)0\d{1,3}[- .]\d{3,4}[- .]\d{4}(?!\d)", re.I)
ABUSE = re.compile(r"씨발|병신|死ね|殺すぞ|fuck you", re.I)
SCHEMA = Path(__file__).with_name("schema.sql").read_text()


class Problem(Exception):
    def __init__(self, status, code):
        self.status, self.code = status, code


def require(condition, status=400, code="invalid"):
    if not condition:
        raise Problem(status, code)


def now():
    return time.time_ns() // 1_000_000


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def field(data, key, limit, *, required=False, preserve=False):
    value = data.get(key, "")
    require(isinstance(value, str))
    require(len(value) <= limit and (not required or value.strip()))
    require(not any(ord(ch) < 32 and ch not in "\r\n\t" for ch in value))
    value.encode("utf-8")
    return value if preserve else value.strip()


def public_text(*values):
    require(not any(CONTACT.search(value) for value in values), 422, "personal")
    require(not any(ABUSE.search(value) for value in values), 422, "abuseText")
    require(not any(re.search(r"(.)\1{19,}", value) for value in values), 422, "spamText")


class Store:
    def __init__(self, filename, catalog, approved=(), body_limit=2000, reply_limit=500):
        self.filename, self.catalog, self.approved = filename, catalog, set(approved)
        self.body_limit, self.reply_limit = body_limit, reply_limit
        with self.connect() as db:
            db.execute("PRAGMA journal_mode=WAL")
            db.executescript(SCHEMA)

    @contextmanager
    def connect(self):
        db = sqlite3.connect(self.filename, timeout=5)
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys=ON")
        try:
            with db:
                yield db
        finally:
            db.close()

    def issue(self, role, days):
        token = secrets.token_urlsafe(32)
        with self.connect() as db:
            db.execute("INSERT INTO invites VALUES(?,?,?)", (digest(token), role, now() + days * DAY))
        return token

    def activate(self, db, token):
        require(re.fullmatch(r"[A-Za-z0-9_-]{43}", token), 401, "invite")
        invite = db.execute("DELETE FROM invites WHERE digest=? AND expires>? RETURNING role",
                            (digest(token), now())).fetchone()
        require(invite, 401, "invite")
        session = secrets.token_urlsafe(32)
        owner = db.execute("INSERT INTO users(role) VALUES(?)", (invite["role"],)).lastrowid
        db.execute("INSERT INTO sessions VALUES(?,?,?)", (digest(session), owner, now()+30*DAY))
        return session

    def user(self, db, token):
        return db.execute("""SELECT u.* FROM sessions s JOIN users u ON u.id=s.owner
            WHERE s.digest=? AND s.expires>?""", (digest(token), now())).fetchone()

    @staticmethod
    def profile(user):
        return {"nickname": user["nickname"], "moderator": user["role"] == "moderator"}

    @staticmethod
    def blocked(db, viewer, author):
        return db.execute("""SELECT 1 FROM blocks WHERE (owner=? AND peer=?) OR (owner=? AND peer=?)""",
                          (viewer, author, author, viewer)).fetchone()

    @staticmethod
    def visible_to(db, viewer, post, *, own=True):
        if not post:
            return False
        if own and post["owner"] == viewer:
            return True
        return (post["visibility"] == "public" and not post["hidden"] and not post["suspended"]
                and not Store.blocked(db, viewer, post["owner"]))

    @staticmethod
    def post(db, post_id):
        return db.execute("""SELECT p.*,u.nickname,u.suspended FROM posts p JOIN users u ON u.id=p.owner
                             WHERE p.id=?""", (post_id,)).fetchone()

    @staticmethod
    def throttle(db, uid):
        stamp = now()
        db.execute("DELETE FROM actions WHERE created<?", (stamp-120_000,))
        count, burst = db.execute("""SELECT count(*),coalesce(sum(created>?),0)
                       FROM actions WHERE owner=?""", (stamp-2000, uid)).fetchone()
        require(count < 36 and burst < 12, 429, "rate")
        db.execute("INSERT INTO actions VALUES(?,?)", (uid, stamp))
        db.execute("DELETE FROM submissions WHERE created<?", (stamp-DAY,))

    @staticmethod
    def purge(db):
        cutoff = now()-30*DAY
        db.execute("DELETE FROM audit WHERE created<?", (cutoff,))
        db.execute("DELETE FROM reports WHERE created<? AND state!='open'", (cutoff,))
        db.execute("DELETE FROM sessions WHERE expires<?", (now(),))
        db.execute("DELETE FROM invites WHERE expires<?", (now(),))

    def post_fields(self, data):
        title = field(data, "title", 100)
        body = field(data, "body", self.body_limit, required=True, preserve=True)
        kind, mood = data.get("kind", ""), data.get("mood", "")
        lang, visibility = data.get("lang"), data.get("visibility")
        replies, card = data.get("allowReplies"), data.get("card")
        require(kind in ("", *KINDS) and mood in ("", *MOODS))
        require(lang in ("ko", "ja") and visibility in ("private", "public") and type(replies) is bool)
        require(card is None or type(card) is int and card in self.catalog)
        if visibility == "public":
            public_text(title, body)
            require(card is None or card in self.approved, 422, "card")
        return title, body, kind, mood, lang, visibility, int(replies), card

    def post_view(self, db, viewer, post):
        own = post["owner"] == viewer
        public = post["visibility"] == "public" and not post["hidden"] and not post["suspended"]
        count, liked, replies, unseen = 0, 0, 0, 0
        if public:
            count, liked = db.execute("""SELECT count(*),coalesce(max(owner=?),0) FROM empathy WHERE post=?""",
                                       (viewer, post["id"])).fetchone()
            replies, unseen = db.execute(f"""SELECT count(*),coalesce(sum(n.seen=0),0)
                 FROM replies r JOIN users u ON u.id=r.owner
                 LEFT JOIN notices n ON n.reply=r.id AND n.recipient=?
                 WHERE r.post=? AND NOT r.hidden AND NOT u.suspended AND {self.peers('r')}""",
                (viewer, post["id"], viewer, viewer)).fetchone()
        card = self.catalog.get(post["card"])
        display_card = {**card, "public":post["card"] in self.approved} if card and (own or post["card"] in self.approved) else None
        return {**{key: post[key] for key in ("id","title","body","kind","mood","lang","visibility","created","updated")},
                "nickname": post["nickname"], "own": own, "card": display_card,
                "hidden": bool(post["hidden"]), "allowReplies": public and bool(post["allow_replies"]),
                "empathy": count, "liked": bool(liked), "replies": replies, "unread": unseen if own else 0}

    @staticmethod
    def peers(alias):
        return f"""NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.owner=? AND b.peer={alias}.owner)
                  OR (b.owner={alias}.owner AND b.peer=?))"""

    @staticmethod
    def cursor(query, alias):
        before = query.get("before", "")
        if not before:
            return "", []
        stamp, _, key = before.partition(":")
        require(stamp.isascii() and stamp.isdigit() and len(stamp)<=15 and ID.fullmatch(key))
        return f" AND ({alias}.created,{alias}.id)<(?,?)", [int(stamp),key]

    @staticmethod
    def page(rows, convert):
        return {"items": [convert(row) for row in rows[:PAGE]],
                "next": f'{rows[PAGE-1]["created"]}:{rows[PAGE-1]["id"]}' if len(rows)>PAGE else None}

    def feed(self, db, viewer, query):
        mode, kind, lang = (query.get("mode","feed"), query.get("kind",""), query.get("lang",""))
        require(mode in ("feed","mine","private","liked") and kind in ("",*KINDS) and lang in ("","ko","ja"))
        if mode in ("mine","private"):
            clause, args = "p.owner=?", [viewer]
            if mode == "private":
                clause += " AND p.visibility='private'"
        else:
            clause = f"""p.visibility='public' AND NOT p.hidden AND NOT u.suspended AND {self.peers('p')}
                         AND NOT EXISTS (SELECT 1 FROM dismissed h WHERE h.owner=? AND h.post=p.id)"""
            args = [viewer]*3
            if mode == "liked":
                clause += " AND EXISTS(SELECT 1 FROM empathy e WHERE e.owner=? AND e.post=p.id)"
                args.append(viewer)
        for column, value in (("kind",kind), ("lang",lang)):
            if value:
                clause += f" AND p.{column}=?"
                args.append(value)
        start, end = query.get("from",""), query.get("to","")
        if start or end:
            require(mode in ("mine","private") and re.fullmatch(r"[0-9]{1,14}",start)
                    and re.fullmatch(r"[0-9]{1,14}",end) and 0<int(end)-int(start)<=2*DAY)
            clause += " AND p.created>=? AND p.created<?"
            args.extend((int(start),int(end)))
        cursor, values = self.cursor(query,"p")
        rows = db.execute(f"""SELECT p.*,u.nickname,u.suspended FROM posts p JOIN users u ON u.id=p.owner
                            WHERE {clause}{cursor} ORDER BY p.created DESC,p.id DESC LIMIT ?""",
                          [*args,*values,PAGE+1]).fetchall()
        return self.page(rows,lambda row: self.post_view(db,viewer,row))

    def submission(self, db, viewer, scope, data, make):
        nonce = field(data,"nonce",32,required=True)
        require(ID.fullmatch(nonce))
        existing = db.execute("SELECT resource FROM submissions WHERE owner=? AND scope=? AND nonce=?",
                              (viewer,scope,nonce)).fetchone()
        if existing:
            return {"id":existing["resource"]}
        resource = secrets.token_hex(16)
        make(resource)
        db.execute("INSERT INTO submissions VALUES(?,?,?,?,?)",(viewer,scope,nonce,resource,now()))
        return {"id":resource}

    def new_post(self, db, uid, data):
        fields = self.post_fields(data)
        def insert(key):
            stamp = now()
            require(not db.execute("SELECT 1 FROM posts WHERE owner=? AND body=? AND created>?",
                                   (uid,fields[1],stamp-120_000)).fetchone(),409,"duplicate")
            db.execute("""INSERT INTO posts(id,owner,title,body,kind,mood,lang,visibility,allow_replies,card,created,updated)
                          VALUES(?,?,?,?,?,?,?,?,?,?,?,?)""",(key,uid,*fields,stamp,stamp))
        return self.submission(db,uid,"post",data,insert)

    def new_reply(self, db, uid, post, data):
        require(post["allow_replies"] and post["owner"] != uid,403,"forbidden")
        body = field(data,"body",self.reply_limit,required=True,preserve=True)
        public_text(body)
        def insert(key):
            stamp = now()
            require(not db.execute("SELECT 1 FROM replies WHERE post=? AND owner=? AND body=? AND created>?",
                                   (post["id"],uid,body,stamp-120_000)).fetchone(),409,"duplicate")
            db.execute("INSERT INTO replies VALUES(?,?,?,?,0,?,?)",(key,post["id"],uid,body,stamp,stamp))
            db.execute("INSERT INTO notices VALUES(?,?,0)",(key,post["owner"]))
        return self.submission(db,uid,post["id"],data,insert)

    def list_replies(self, db, uid, post, query):
        cursor, values = self.cursor(query,"r")
        rows = db.execute(f"""SELECT r.id,r.owner,r.body,r.created,r.updated,u.nickname FROM replies r
          JOIN users u ON u.id=r.owner WHERE r.post=? AND NOT r.hidden AND NOT u.suspended
          AND {self.peers('r')}{cursor} ORDER BY r.created DESC,r.id DESC LIMIT ?""",
          [post["id"],uid,uid,*values,PAGE+1]).fetchall()
        def redact(row):
            value = dict(row)
            value["own"] = value.pop("owner")==uid
            return value
        return self.page(rows,redact)

    @staticmethod
    def report(db, uid, kind, target, data):
        reason = data.get("reason")
        require(reason in REASONS)
        db.execute("""INSERT OR IGNORE INTO reports(id,reporter,kind,target,reason,created)
                    VALUES(?,?,?,?,?,?)""",(secrets.token_hex(16),uid,kind,target,reason,now()))
        return {}

    def moderate(self, db, operator, method, path, data):
        require(operator["role"]=="moderator",403,"forbidden")
        if method=="GET" and len(path)==1:
            rows = db.execute("""SELECT r.id,r.kind,r.reason,r.state,r.created,
                CASE WHEN p.visibility='public' AND r.kind='post' THEN p.body
                     WHEN q.visibility='public' AND r.kind='reply' THEN c.body END AS excerpt
                 FROM reports r LEFT JOIN posts p ON r.kind='post' AND p.id=r.target
                 LEFT JOIN replies c ON r.kind='reply' AND c.id=r.target LEFT JOIN posts q ON c.post=q.id
                 ORDER BY r.state='open' DESC,r.created DESC LIMIT 100""").fetchall()
            history = db.execute("SELECT report,action,created FROM audit ORDER BY id DESC LIMIT 100").fetchall()
            return {"items":[dict(row) for row in rows],"history":[dict(row) for row in history]}
        require(method=="POST" and len(path)==2,404,"missing")
        row = db.execute("SELECT * FROM reports WHERE id=? AND state='open'",(path[1],)).fetchone()
        require(row,404,"missing")
        action = data.get("action")
        require(action in ("hide","delete","restrict","resolve"))
        if action!="resolve":
            table = "posts" if row["kind"]=="post" else "replies"
            item = db.execute(f"SELECT * FROM {table} WHERE id=?",(row["target"],)).fetchone()
            require(item,404,"missing")
            parent = item if table=="posts" else self.post(db,item["post"])
            require(parent["visibility"]=="public",404,"missing")
            if action=="hide":
                db.execute(f"UPDATE {table} SET hidden=1 WHERE id=?",(item["id"],))
            if action=="delete":
                db.execute(f"DELETE FROM {table} WHERE id=?",(item["id"],))
            if action=="restrict":
                db.execute("UPDATE users SET suspended=1 WHERE id=? AND role='member'",(item["owner"],))
        db.execute("UPDATE reports SET state=? WHERE kind=? AND target=? AND state='open'",
                   (action,row["kind"],row["target"]))
        db.execute("INSERT INTO audit(operator,report,action,created) VALUES(?,?,?,?)",
                   (operator["id"],row["id"],action,now()))
        return {}

    def api(self, db, user, method, path, query, data):
        uid = user["id"]
        if path == ["me"] and method=="DELETE":
            require(data.get("confirm") is True)
            db.execute("DELETE FROM users WHERE id=?",(uid,))
            return {}
        require(not user["suspended"],403,"restricted")
        if path==["me"] and method=="GET":
            return {**self.profile(user),"bodyLimit":self.body_limit,"replyLimit":self.reply_limit}
        if path==["profile"] and method=="PUT":
            nickname = field(data,"nickname",24)
            require(not re.search(r"[\r\n\t]",nickname))
            public_text(nickname)
            db.execute("UPDATE users SET nickname=? WHERE id=?",(nickname,uid))
            return {}
        if path==["card"] and method=="GET":
            key = query.get("id","")
            require(re.fullmatch(r"[0-9]{1,3}",key) and int(key) in self.catalog,404,"missing")
            return {**self.catalog[int(key)],"public":int(key) in self.approved}
        if path[0]=="moderation":
            return self.moderate(db,user,method,path,data)
        if path==["posts"]:
            if method=="GET":
                return self.feed(db,uid,query)
            if method=="POST":
                return self.new_post(db,uid,data)
        require(len(path)>=2 and path[0]=="posts" and ID.fullmatch(path[1]),404,"missing")
        key = path[1]
        post = self.post(db,key)
        require(self.visible_to(db,uid,post),404,"missing")
        own = post["owner"]==uid
        if len(path)==2:
            if method=="GET":
                return self.post_view(db,uid,post)
            require(method in ("PUT","DELETE") and own,403,"forbidden")
            if method=="DELETE":
                db.execute("DELETE FROM posts WHERE id=?",(key,))
            else:
                values = self.post_fields(data)
                db.execute("""UPDATE posts SET title=?,body=?,kind=?,mood=?,lang=?,visibility=?,allow_replies=?,
                              card=?,updated=? WHERE id=?""",(*values,now(),key))
                if values[5]=="private":
                    db.execute("DELETE FROM replies WHERE post=?",(key,))
                    db.execute("DELETE FROM empathy WHERE post=?",(key,))
            return {}
        action = path[2]
        if len(path)==3 and method=="POST" and action in ("block","dismiss"):
            require(not own,403,"forbidden")
            if action=="block":
                db.execute("INSERT OR IGNORE INTO blocks VALUES(?,?)",(uid,post["owner"]))
            else:
                db.execute("INSERT OR IGNORE INTO dismissed VALUES(?,?)",(uid,key))
            return {}
        require(self.visible_to(db,uid,post,own=False),404,"missing")
        if len(path)==3 and action=="empathy" and method=="PUT":
            require(not own and type(data.get("active")) is bool,403,"forbidden")
            if data["active"]:
                db.execute("INSERT OR IGNORE INTO empathy VALUES(?,?)",(key,uid))
            else:
                db.execute("DELETE FROM empathy WHERE post=? AND owner=?",(key,uid))
            return {"count":db.execute("SELECT count(*) FROM empathy WHERE post=?",(key,)).fetchone()[0]}
        if len(path)==3 and action=="report" and method=="POST":
            require(not own,403,"forbidden")
            return self.report(db,uid,"post",key,data)
        if len(path)==3 and action=="read" and method=="POST":
            require(own,403,"forbidden")
            db.execute("UPDATE notices SET seen=1 WHERE recipient=? AND reply IN (SELECT id FROM replies WHERE post=?)",
                       (uid,key))
            return {}
        require(action=="comments",404,"missing")
        if len(path)==3 and method=="GET":
            return self.list_replies(db,uid,post,query)
        if len(path)==3 and method=="POST":
            return self.new_reply(db,uid,post,data)
        require(len(path) in (4,5) and ID.fullmatch(path[3]),404,"missing")
        reply = db.execute("""SELECT r.*,u.suspended FROM replies r JOIN users u ON u.id=r.owner
                              WHERE r.post=? AND r.id=?""",(key,path[3])).fetchone()
        require(reply and not reply["suspended"] and not self.blocked(db,uid,reply["owner"]),404,"missing")
        if len(path)==5 and path[4]=="report" and method=="POST":
            require(not reply["hidden"] and reply["owner"]!=uid,403,"forbidden")
            return self.report(db,uid,"reply",reply["id"],data)
        require(len(path)==4 and method in ("PUT","DELETE"),404,"missing")
        require(reply["owner"]==uid,403,"forbidden")
        if method=="DELETE":
            db.execute("DELETE FROM replies WHERE id=?",(reply["id"],))
        else:
            require(not reply["hidden"] and post["allow_replies"],403,"forbidden")
            body = field(data,"body",self.reply_limit,required=True,preserve=True)
            public_text(body)
            db.execute("UPDATE replies SET body=?,updated=? WHERE id=?",(body,now(),reply["id"]))
        return {}
