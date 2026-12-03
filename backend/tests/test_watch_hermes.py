import json
import unittest
from unittest.mock import patch

import httpx

from app.config import Settings
from app.owner_watch.hermes import IMAGE, WatchRuntimeError, _parse, summarize


class WatchSummaryTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.settings = Settings(_env_file=None, boat_api_key="fixture-boat", verda_inference_api_key="fixture-verda")
        self.changes = [{"name": "Shop", "url": "https://example.com", "before": "One pass", "after": "New bundle"}]

    def test_answer_validates_references_and_text(self):
        item = {"index": 0, "reason": "A bundle appeared.", "action": "Check your offer."}
        def output(value):
            return "WATCH_RESULT " + json.dumps(json.dumps(value))

        self.assertEqual(_parse(output([item]), 1), [item])
        for bad in [[item, item], [{**item, "index": True}], [{**item, "index": 1}],
                    [{**item, "reason": ""}], {"index": 0}, ["irrelevant"]]:
            with self.subTest(bad=bad), self.assertRaises(WatchRuntimeError):
                _parse(output(bad), 1)

    async def test_no_compute_when_nothing_changed(self):
        with patch("app.owner_watch.hermes.httpx.AsyncClient") as client:
            self.assertEqual(await summarize(self.settings, "", []), [])
            client.assert_not_called()

    async def exercise_vm(self, fail):
        calls = []
        def handle(request):
            calls.append(request)
            body = json.loads(request.content) if request.content else {}
            path = request.url.path
            if path.endswith("/sandboxes"):
                self.assertTrue(body["noEnv"])
                self.assertEqual(body["ttlSeconds"], 900)
                return httpx.Response(201, json={"sandbox": {"id": "bx_12345678"}})
            if path.endswith("/files"):
                self.assertNotIn("fixture-verda", body["content"])
                return httpx.Response(204)
            if path.endswith("/commands"):
                self.assertIn(IMAGE, body["command"])
                if "stdin" in body:
                    self.assertNotIn("fixture-verda", body["stdin"])
                    self.assertEqual(body["env"]["VERDA_INFERENCE_API_KEY"], "fixture-verda")
                    self.assertNotIn("fixture-boat", str(body))
                    result = {"exitCode": int(fail), "stdout": 'WATCH_RESULT "[]"'}
                else:
                    self.assertNotIn("env", body)
                    result = {"exitCode": 0}
                return httpx.Response(200, json=result)
            self.assertEqual(request.method, "DELETE")
            self.assertEqual(request.headers["X-Ascii-Confirm-Delete"], "bx_12345678")
            return httpx.Response(204)

        constructor = httpx.AsyncClient
        def client(**kwargs):
            return constructor(transport=httpx.MockTransport(handle), **kwargs)
        with patch("app.owner_watch.hermes.httpx.AsyncClient", side_effect=client):
            if fail:
                with self.assertRaises(WatchRuntimeError):
                    await summarize(self.settings, "Bundles", self.changes)
            else:
                self.assertEqual(await summarize(self.settings, "Bundles", self.changes), [])
        self.assertEqual(calls[-1].method, "DELETE")

    async def test_provider_cleanup_after_success(self):
        await self.exercise_vm(False)

    async def test_provider_cleanup_after_error(self):
        await self.exercise_vm(True)
