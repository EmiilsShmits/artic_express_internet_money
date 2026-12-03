import http.client
import socket
import unittest
from unittest.mock import Mock, patch

from bs4 import BeautifulSoup

from app.shopper_lab import site_capture as capture


URL = "https://bakery.example/offers"
PAGE = """<html lang="en"><head><title>Winter menu</title><style>h1{color:navy}</style>
<link rel=stylesheet href="/theme.css"></head><body><main>
<h1>Winter menu</h1><p>Pre-order rye bread.</p>
<a href="/order#rye">Pick a loaf</a><a href="tel:+35812345">Call us</a>
<form action="/order"><label>Quantity</label><input value=2><button>Send</button></form>
<picture><img src="/rye.jpg" alt="Rye loaf"></picture>
</main></body></html>"""


class CaptureTests(unittest.IsolatedAsyncioTestCase):
    def test_snapshot_is_source_linked_and_inert(self):
        snap = capture.snapshot_html(PAGE, URL)
        document = BeautifulSoup(snap["html"], "html.parser")
        self.assertEqual(snap["title"], "Winter menu")
        self.assertEqual(snap["url"], URL)
        self.assertEqual(snap["sha256"], capture.snapshot_html(PAGE, URL)["sha256"])
        self.assertEqual(snap["elements"], capture.snapshot_html(PAGE, URL)["elements"])
        anchor = next(e for e in snap["elements"] if e["text"] == "Pick a loaf")
        self.assertEqual(anchor["href"], "https://bakery.example/order#rye")
        self.assertEqual(document.find(attrs={"data-sfx-id": anchor["id"]})["data-sfx-href"], anchor["href"])
        self.assertFalse(document.find("a").has_attr("href"))
        self.assertEqual(document.find("style").get_text(), "h1{color:navy}")
        self.assertIsNone(document.find("link"))
        self.assertFalse(document.find("img").has_attr("src"))
        self.assertIsNone(document.find("form"))
        self.assertIsNone(document.find("input").get("value"))
        self.assertTrue(document.find("input").has_attr("disabled"))
        self.assertEqual(document.find("button")["type"], "button")
        self.assertIn("default-src 'none'", document.find(attrs={"http-equiv": True})["content"])

    def test_unavailable_source_reports_why(self):
        with self.assertRaisesRegex(capture.CaptureError, "without scripts"):
            capture.snapshot_html("<div id=root></div><script src=/app.js></script>", URL)
        with self.assertRaisesRegex(capture.CaptureError, "access check"):
            capture.snapshot_html("<title>Just a moment...</title><h1>Checking</h1>", URL)

    async def test_first_party_path_and_redirect(self):
        with patch.object(capture, "_get", side_effect=[(None, "https://www.bakery.example/menu"), (PAGE, None), ("a{color:teal}", None)]) as get:
            result = await capture.capture_page(URL, site_url="https://bakery.example/")
            self.assertEqual(result["url"], "https://www.bakery.example/menu")
            self.assertEqual(get.call_count, 3)
            self.assertEqual(result["capture_details"]["linked_styles"], 1)
        with patch.object(capture, "_get", return_value=(None, "https://other.example/")) as get:
            with self.assertRaisesRegex(capture.CaptureError, "audited business"):
                await capture.capture_page(URL)
            self.assertEqual(get.call_count, 1)
        with patch.object(capture, "_get") as get:
            with self.assertRaisesRegex(capture.CaptureError, "audited business"):
                await capture.capture_page("https://other.example/", site_url=URL)
            get.assert_not_called()

    async def test_first_party_styles_are_inlined_with_layout_preserved(self):
        page = PAGE.replace('<link rel=stylesheet', '<link rel=stylesheet href="https://cdn.other.example/cross.css"><link rel=stylesheet')
        style = 'main{display:grid;background-image:url(/logo.jpg);grid-template-columns:1fr 2fr}'
        with patch.object(capture, "_get", side_effect=[(page, None), (style, None)]) as get:
            result = await capture.capture_page(URL)
            self.assertEqual(get.call_count, 2)
            doc = BeautifulSoup(result["html"], "html.parser")
            styles = "".join(el.get_text() for el in doc.find_all("style"))
            self.assertIn("grid-template-columns:1fr 2fr", styles)
            self.assertNotIn("/logo.jpg", styles)
            self.assertEqual(result["capture_details"], {"inline_styles": 1, "linked_styles": 1, "omitted_styles": 1})

    async def test_action_links_are_never_requested(self):
        with patch.object(capture, "_request") as get:
            for path in ("/checkout/customer-session", "/items?add-to-cart=123", "/account/confirm", "/cart"):
                self.assertIsNone((await capture.check_destination("https://bakery.example" + path))["reachable"])
            get.assert_not_called()

    async def test_private_resolution_stops_before_connecting(self):
        local = [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("127.0.0.1", 443))]
        with patch.object(socket, "getaddrinfo", return_value=local), patch.object(http.client, "HTTPSConnection") as conn:
            with self.assertRaisesRegex(capture.CaptureError, "public"):
                await capture.capture_page(URL)
            conn.assert_not_called()

    async def test_destination_check_handles_readable_gone_and_restricted_pages(self):
        def answer(status, location=None):
            response = Mock(status=status)
            response.getheader.return_value = location
            return Mock(), response
        with patch.object(capture, "_request", side_effect=[answer(302, "https://booking.example/menu"), answer(200)]) as req:
            self.assertEqual(await capture.check_destination(URL),
                             {"reachable": True, "status_code": 200, "url": "https://booking.example/menu"})
            self.assertEqual(req.call_count, 2)
        with patch.object(capture, "_request", side_effect=[answer(405), answer(404)]) as req:
            self.assertFalse((await capture.check_destination(URL))["reachable"])
            self.assertEqual([x.args[2] for x in req.call_args_list], ["HEAD", "GET"])
        with patch.object(capture, "_request", side_effect=[answer(403), answer(403)]):
            self.assertIsNone((await capture.check_destination(URL))["reachable"])
        with patch.object(capture, "_request") as req:
            self.assertIsNone((await capture.check_destination("file:///menu"))["reachable"])
            req.assert_not_called()
