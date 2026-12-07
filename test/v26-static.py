import sys
import threading
import unittest
from contextlib import closing
from http.client import HTTPConnection
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/"plaza"))
from server import Site, catalog


class Baseline(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server=Site(0,ROOT,None)
        cls.addClassCleanup(cls.server.server_close)
        cls.addClassCleanup(cls.server.shutdown)
        threading.Thread(target=cls.server.serve_forever,daemon=True).start()

    def request(self,path):
        with closing(HTTPConnection("127.0.0.1",self.server.server_port,timeout=3)) as connection:
            connection.request("GET",path)
            response=connection.getresponse()
            return response.status,response.read()

    def test_full_catalog_and_representative_mappings(self):
        cards=catalog(ROOT)
        self.assertEqual(len(cards),100)
        self.assertEqual((cards[81]["number"],cards[87]["number"],cards[97]["number"]),(11,68,94))
        self.assertEqual(cards[3]["image"],"cards/card_003.webp")

    def test_disabled_site_matches_existing_html(self):
        status, html=self.request("/oracle/")
        self.assertEqual(status,200)
        self.assertEqual(html,(ROOT/"index.html").read_bytes())
        for key in ("waka-oracle-collection-v4","waka-mikuji-favorite-cards-v1","오늘 무슨 일이 있었나요?"):
            self.assertIn(key.encode(),html)
        self.assertNotIn(b"plaza/bridge.js",html)

    def test_static_headers_and_excluded_routes(self):
        for path in ("/oracle/plaza-api/posts","/oracle/.git/config","/oracle/plaza/server.py"):
            self.assertEqual(self.request(path)[0],404,path)
        for path in ("/oracle/plaza/","/oracle/ja/plaza/","/oracle/guide/help/","/oracle/ja/guide/help/","/oracle/cards/card_097.webp"):
            self.assertEqual(self.request(path)[0],200,path)
        self.assertNotIn(b"<form",self.request("/oracle/plaza/")[1])


if __name__=="__main__":
    unittest.main(verbosity=2)
