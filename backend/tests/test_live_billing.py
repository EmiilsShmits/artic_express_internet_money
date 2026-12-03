import hashlib
import hmac
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import AsyncMock, patch

import httpx

from app.config import Settings
from app.container import ServiceContainer
from app.main import create_app
from app.models import CreemCheckoutResponse
from app.owner_watch.engine import OwnerWatches
from test_shopper_routes import audit_fixture


class LiveBindings(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / "owners.sqlite"
        self.enterContext(patch.dict(os.environ, {"OWNER_WATCH_DB": str(self.path)}))
        self.settings = Settings(_env_file=None, creem_api_base="https://api.creem.io/v1",
                                 creem_api_key="offline", creem_webhook_secret="fixture-sign",
                                 creem_subscription_product_id="prod_sub", creem_audit_product_id="prod_audit",
                                 verda_brain_url="")
        self.api = self.make()
        job = self.container.store.create("example")
        job.report = audit_fixture()
        job.dossier_text = "Synthetic company dossier."
        job.status = "completed"
        self.sub_status = "active"

        async def fixture(container, resource, params):
            if resource == "checkouts":
                return self.order(params["checkout_id"])
            self.assertEqual(resource, "subscriptions")
            return {"id": params["subscription_id"], "product": "prod_sub", "mode": "prod", "status": self.sub_status}
        self.provider = self.enterContext(patch("app.routers.creem._provider_read", side_effect=fixture))

    def make(self):
        self.container = ServiceContainer(settings=self.settings)
        async def checkout(job_id, plan, customer_email=None):
            return CreemCheckoutResponse(checkout_url="https://checkout.creem.io/ch_fixture", checkout_id="ch_"+plan,
                                         price_label="fixture", plan=plan, sandbox_mode=False)
        self.container.creem_service.create_checkout = checkout
        api = httpx.AsyncClient(transport=httpx.ASGITransport(app=create_app(self.container)), base_url="http://app")
        self.addAsyncCleanup(api.aclose)
        return api

    def order(self, cid):
        plan = cid.removeprefix("ch_")
        product = "prod_sub" if plan == "realtime_tracking" else "prod_audit"
        return {"id": cid, "mode": "prod", "status": "completed", "metadata": {"plan": plan,"job_id":"example"},
                "order": {"status": "paid", "product": product, "currency": "EUR", "amount": 4900},
                "subscription": "sub_paid" if product == "prod_sub" else None}

    async def begin(self, plan="realtime_tracking"):
        result = await self.api.post("/api/creem/checkout", json={"job_id":"example","plan":plan})
        self.assertEqual(result.status_code, 200)
        return result.json()["checkout_id"]

    async def event(self, kind, body, signing_key=b"fixture-sign"):
        raw = json.dumps({"eventType":kind, "object":body}).encode()
        sig = hmac.new(signing_key,raw,hashlib.sha256).hexdigest()
        return await self.api.post("/api/creem/webhook",content=raw,headers={"creem-signature":sig})

    async def report(self):
        res = await self.api.get("/api/research/example")
        self.assertEqual(res.status_code, 200)
        return res.json()["report"]

    async def test_pending_restart_paid_return_cancel_and_stale_event(self):
        cid = await self.begin()
        self.api = self.make()
        self.assertFalse((await self.report())["unlocked"])
        url = "/api/research/example/unlock?plan=realtime_tracking&checkout_id=" + cid
        self.assertEqual((await self.api.post(url)).status_code, 200)
        self.assertTrue((await self.report())["monitoring_active"])
        self.api = self.make()
        self.assertEqual(self.container.store.get("example").dossier_text, "Synthetic company dossier.")
        self.assertTrue((await self.report())["monitoring_active"])
        await self.event("subscription.canceled", {"mode":"prod","id":"sub_paid","product":"prod_sub"})
        self.assertFalse((await self.report())["monitoring_active"])
        self.assertTrue((await self.report())["unlocked"])
        self.api = self.make()
        self.assertEqual((await self.api.post(url)).status_code, 402)
        await self.event("checkout.completed", self.order(cid))
        self.assertFalse((await self.report())["monitoring_active"])

    async def test_historical_checkout_requires_current_subscription(self):
        cid = await self.begin()
        self.sub_status = "expired"
        result = await self.api.post("/api/research/example/unlock",params={"plan":"realtime_tracking","checkout_id":cid})
        self.assertEqual(result.status_code, 402)
        self.assertFalse((await self.report())["monitoring_active"])

    async def test_paid_webhook_alone_provisions_once_across_restarts(self):
        cid = await self.begin()
        self.api = self.make()
        paid = await self.event("checkout.completed", self.order(cid))
        self.assertEqual(paid.status_code, 200)
        self.assertEqual(paid.json()["unlocked_job_id"], "example")
        self.assertTrue(paid.json()["monitoring_active"])
        self.assertEqual(paid.json()["memo_training_status"], "ready")
        self.api = self.make()
        self.container.activate_pro_subscription = AsyncMock()
        await self.event("checkout.completed", self.order(cid))
        result = await self.api.post("/api/research/example/unlock",params={"plan":"realtime_tracking","checkout_id":cid})
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json()["report"]["engine_telemetry"]["memo_training_status"], "ready")
        self.container.activate_pro_subscription.assert_not_awaited()

    async def test_canceled_checkout_stays_denied_when_another_subscription_is_active(self):
        first = await self.begin()
        await self.event("checkout.completed", self.order(first))
        self.container.billing_records.bind(self.container.store.get("example"), "realtime_tracking", "ch_second", "prod_sub")
        await self.event("checkout.completed", {**self.order(first), "id":"ch_second", "subscription":"sub_second"})
        await self.event("subscription.canceled", {"mode":"prod","id":"sub_paid","product":"prod_sub"})
        self.assertTrue((await self.report())["monitoring_active"])
        result = await self.api.post("/api/research/example/unlock",params={"plan":"realtime_tracking","checkout_id":first})
        self.assertEqual(result.status_code, 402)
        self.assertEqual(self.container.store.get("example").watch_subscription_id, "sub_second")

    async def test_signed_events_require_server_issued_checkout_and_plan(self):
        cid = await self.begin("one_time_audit")
        self.api = self.make()
        for change in ({"mode":"test"}, {"id":"ch_foreign"}, {"order":{"product":"prod_other","status":"paid"}},
                       {"metadata":{"job_id":"example","plan":"realtime_tracking"}}):
            await self.event("checkout.completed", {**self.order(cid),**change})
            self.assertFalse((await self.report())["unlocked"])
        await self.event("subscription.active",{"mode":"prod","id":"sub_other","metadata":{"job_id":"example"}})
        self.assertFalse((await self.report())["unlocked"])
        self.assertEqual((await self.event("checkout.completed",self.order(cid),b"wrong")).status_code,401)
        await self.event("checkout.completed",self.order(cid))
        self.api = self.make()
        self.assertTrue((await self.report())["unlocked"])
        self.assertFalse((await self.report())["monitoring_active"])
        self.assertEqual((await self.api.post("/api/research/example/unlock",params={
            "plan":"realtime_tracking","checkout_id":cid})).status_code,402)

    async def test_demo_watches_denied_after_switching_to_live(self):
        demo = OwnerWatches(Settings(_env_file=None), self.path)
        demo.save("demo", "Fixture", [{"name":"Peer","url":"https://peer.example"}],"",True)
        engine = self.container.owner_watches
        engine._fetcher = AsyncMock()
        self.assertFalse(engine.read("demo")["entitled"])
        self.assertEqual((await self.api.post("/api/owner-watch/demo/check")).status_code, 402)
        await engine._work(*engine._claim(None))
        self.assertFalse(engine._fetcher.fetch_pages.called)
        self.assertEqual(engine.read("demo")["status"],"paused")
