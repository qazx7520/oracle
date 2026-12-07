import concurrent.futures
import json
import secrets
import sys
import tempfile
import threading
import unittest
from contextlib import closing
from http.client import HTTPConnection
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/"plaza"))
from server import API, Site, catalog, waka_home_url
from store import DAY, Store, now


class Plaza(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.filename = Path(temp.name)/"plaza.sqlite"
        self.catalog = catalog(ROOT)
        self.store = Store(self.filename,self.catalog,approved=[12])
        self.start()
        self.alice = self.session()
        self.bob = self.session()
        self.moderator = self.session("moderator")

    def start(self):
        self.server = Site(0,ROOT,self.store)
        threading.Thread(target=self.server.serve_forever,daemon=True).start()
        self.addCleanup(self.stop,self.server)

    @staticmethod
    def stop(server):
        server.shutdown()
        server.server_close()

    def request(self,path,cookie=None,method="GET",data=None,status=200,origin=None):
        headers = {"Origin":origin or self.server.origin}
        if cookie:
            headers["Cookie"] = cookie
        if method!="GET":
            headers["Content-Type"] = "application/json"
        with closing(HTTPConnection("127.0.0.1",self.server.server_port,timeout=5)) as connection:
            connection.request(method,API+path,None if method=="GET" else json.dumps(data or {}),headers)
            response = connection.getresponse()
            result = json.loads(response.read())
            self.assertEqual(response.status,status,result)
            self.assertEqual(response.getheader("Cache-Control"),"no-store")
            return result,response.getheader("Set-Cookie")

    def session(self,role="member"):
        invite = self.store.issue(role,3)
        _, cookie = self.request("session",method="POST",data={"invite":invite})
        self.assertIn("HttpOnly; SameSite=Strict",cookie)
        self.request("session",method="POST",data={"invite":invite},status=401)
        return cookie.split(";")[0]

    def post_data(self,**kwargs):
        return {"title":"달빛","body":"밤입니다.\n  바람이 붑니다.\n","kind":"poem","lang":"ko",
                "visibility":"public","allowReplies":True,"nonce":secrets.token_hex(16),**kwargs}

    def create(self,**kwargs):
        return self.request("posts",self.alice,"POST",self.post_data(**kwargs))[0]["id"]

    def reply(self,key,body="잘 읽었습니다."):
        return self.request(f"posts/{key}/comments",self.bob,"POST",{"body":body,"nonce":secrets.token_hex(16)})[0]["id"]

    def test_separate_host_returns_to_configured_waka_origin(self):
        self.server.waka_home=waka_home_url("https://qazx7520.github.io/oracle/")
        with closing(HTTPConnection("127.0.0.1",self.server.server_port,timeout=3)) as connection:
            connection.request("GET","/oracle/plaza/")
            response=connection.getresponse()
            self.assertEqual(response.status,200)
            html=response.read()
        self.assertIn(b'<a id="home" href="https://qazx7520.github.io/oracle/">',html)
        self.assertIn(b'src="plaza.js"',html)

    def test_write_edit_delete_and_separation(self):
        self.request("posts",status=401)
        self.request("posts",self.alice,"POST",self.post_data(),status=403,origin="https://unrelated.example")
        self.request("profile",self.alice,"PUT",{"nickname":"달빛","role":"moderator"})
        key = self.create(owner=999)
        self.assertEqual(self.request(f"posts/{key}",self.bob)[0]["body"],self.post_data()["body"])
        self.assertNotIn("owner",self.request(f"posts/{key}",self.bob)[0])
        self.request(f"posts/{key}",self.bob,"PUT",self.post_data(),status=403)
        self.request(f"posts/{key}",self.bob,"DELETE",status=403)
        self.request(f"posts/{key}",self.alice,"PUT",self.post_data(body="고쳤습니다"))
        self.assertEqual(self.request(f"posts/{key}",self.bob)[0]["body"],"고쳤습니다")
        self.request(f"posts/{key}",self.alice,"DELETE")
        self.request(f"posts/{key}",self.bob,status=404)

    def test_private_and_waka_binding(self):
        key = self.create(visibility="private",card=87)
        self.assertEqual(self.request("posts?mode=private",self.alice)[0]["items"][0]["id"],key)
        self.request(f"posts/{key}",self.bob,status=404)
        self.request(f"posts/{key}/comments",self.bob,status=404)
        self.request(f"posts/{key}",self.moderator,status=404)
        self.assertEqual(self.request("posts",self.bob)[0]["items"],[])
        self.request("posts",self.bob,"POST",self.post_data(card=87),status=422)
        approved = self.create(card=12,body="승인 확인 예시")
        self.assertTrue(self.request(f"posts/{approved}",self.bob)[0]["card"]["public"])
        self.assertEqual(self.request("card?id=87",self.alice)[0]["number"],68)

    def test_empathy_parallel_reply_and_unread(self):
        key = self.create()
        route = f"posts/{key}/empathy"
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            futures = [pool.submit(self.request,route,self.bob,"PUT",{"active":True}) for _ in range(3)]
            reply = pool.submit(self.reply,key)
            self.assertEqual([f.result()[0]["count"] for f in futures],[1,1,1])
        self.assertEqual(self.request(f"posts/{key}",self.alice)[0]["unread"],1)
        path = f"posts/{key}/comments/{reply.result()}"
        self.request(path,self.alice,"DELETE",status=403)
        self.request(path,self.bob,"PUT",{"body":"문장을 고쳤습니다."})
        self.request(f"posts/{key}/read",self.alice,"POST")
        self.assertEqual(self.request(f"posts/{key}",self.alice)[0]["unread"],0)
        self.request(path,self.bob,"DELETE")
        self.assertEqual(self.request(route,self.bob,"PUT",{"active":False})[0]["count"],0)

    def test_reports_private_redaction_moderation_and_block(self):
        key = self.create()
        report = f"posts/{key}/report"
        self.request(report,self.bob,"POST",{"reason":"privacy"})
        self.request(report,self.bob,"POST",{"reason":"spam"})
        self.request("moderation",self.bob,status=403)
        result = self.request("moderation",self.moderator)[0]
        self.assertEqual(len(result["items"]),1)
        case = "moderation/"+result["items"][0]["id"]
        self.request(case,self.bob,"POST",{"action":"delete"},status=403)
        self.request(f"posts/{key}",self.alice,"PUT",self.post_data(body="비공개 내용",visibility="private"))
        self.assertIsNone(self.request("moderation",self.moderator)[0]["items"][0]["excerpt"])
        self.request(case,self.moderator,"POST",{"action":"delete"},status=404)
        self.request(case,self.moderator,"POST",{"action":"resolve"})
        other = self.create(body="새 공개 글")
        reply = self.reply(other)
        self.request(f"posts/{other}/comments/{reply}/report",self.alice,"POST",{"reason":"other"})
        result = self.request("moderation",self.moderator)[0]
        self.request("moderation/"+result["items"][0]["id"],self.moderator,"POST",{"action":"hide"})
        self.assertEqual(self.request(f"posts/{other}/comments",self.alice)[0]["items"],[])
        self.assertEqual(len(self.request("moderation",self.moderator)[0]["history"]),2)
        self.request(f"posts/{other}/block",self.bob,"POST")
        self.request(f"posts/{other}",self.bob,status=404)

    def test_restart_and_account_cascade(self):
        key = self.create()
        self.reply(key)
        self.request(f"posts/{key}/empathy",self.bob,"PUT",{"active":True})
        self.stop(self.server)
        self.store=Store(self.filename,self.catalog)
        self.start()
        post=self.request(f"posts/{key}",self.alice)[0]
        self.assertEqual((post["empathy"],post["replies"],post["unread"]),(1,1,1))
        self.request("me",self.alice,"DELETE",{"confirm":True})
        self.request("me",self.alice,status=401)
        self.request(f"posts/{key}",self.bob,status=404)
        with self.store.connect() as db:
            for table in ("posts","replies","empathy","notices"):
                self.assertEqual(db.execute(f"SELECT count(*) FROM {table}").fetchone()[0],0)

    def test_dates_pagination_and_operator_restriction(self):
        target = self.create()
        with self.store.connect() as db:
            uid=self.store.user(db,self.alice.removeprefix("waka_plaza="))["id"]
            db.executemany("""INSERT INTO posts(id,owner,title,body,kind,mood,lang,visibility,allow_replies,created,updated)
                 VALUES(?,?,?,'기록','','','ko','public',1,?,?)""",
                 [(secrets.token_hex(16),uid,str(order),now(),now()) for order in range(15)])
        first=self.request("posts?lang=ko",self.bob)[0]
        second=self.request("posts?before="+first["next"],self.bob)[0]
        self.assertEqual((len(first["items"]),len(second["items"]),second["next"]),(12,4,None))
        self.assertFalse({item["id"] for item in first["items"]}&{item["id"] for item in second["items"]})
        self.assertEqual(self.request(f"posts?mode=mine&from={now()-2*DAY}&to={now()-DAY}",self.alice)[0]["items"],[])
        self.request(f"posts/{target}/report",self.bob,"POST",{"reason":"threat"})
        record=self.request("moderation",self.moderator)[0]["items"][0]
        self.request("moderation/"+record["id"],self.moderator,"POST",{"action":"restrict"})
        self.request("posts",self.alice,status=403)
        self.request(f"posts/{target}",self.bob,status=404)
        self.request("me",self.alice,"DELETE",{"confirm":True})
        self.request("me",self.alice,status=401)

    def test_payload_and_idempotency(self):
        public_id = self.create(body="<img src=x onerror=alert(1)>\n슬픔을 적습니다")
        self.assertIn("<img",self.request(f"posts/{public_id}",self.bob)[0]["body"])
        payload=self.post_data()
        first=self.request("posts",self.bob,"POST",payload)[0]
        self.assertEqual(self.request("posts",self.bob,"POST",payload)[0],first)
        for body in ("mail@example.com","가"*25,"死ね"):
            self.request("posts",self.bob,"POST",self.post_data(body=body),status=422)
        self.request("posts",self.bob,"POST",self.post_data(body="가나"*1001),status=400)
        for _ in range(6):
            self.request("profile",self.bob,"PUT",{"nickname":"달"})
        self.request("profile",self.bob,"PUT",{"nickname":"별"},status=429)


if __name__=="__main__":
    unittest.main(verbosity=2)
