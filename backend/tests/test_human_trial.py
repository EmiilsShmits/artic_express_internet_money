import hashlib
import hmac
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from app.shopper_lab.human_trial import _match_product, create_app
from app.shopper_lab.study import build_study
from test_shopper_study import report


class HumanTrialTest(unittest.TestCase):
    def setUp(self):
        self.directory = Path(self.enterContext(tempfile.TemporaryDirectory()))
        study = build_study(report(), 1)
        (self.directory / "experiment.json").write_text(json.dumps(study))
        self.enterContext(patch.dict(os.environ, {
            "TRIAL_ENABLE_LIVE": "YES", "TRIAL_CREEM_KEY": "creem_fixture", "TRIAL_PRODUCT_ID": "prod_fixture",
            "TRIAL_METRICS_TOKEN": "metrics", "TRIAL_WEBHOOK_SECRET": "webhook",
            "TRIAL_DB": str(self.directory / "data.sqlite3")}))
        self.checkout_url = "https://www.creem.io/payment/prod_fixture/ch_fixture"
        self.product = {"name": "Acorn guide", "price": 2950, "currency": "EUR", "billing_type": "onetime",
                        "billing_period": "once", "mode": "prod", "id": "prod_fixture", "status": "active"}

    def start(self):
        def provider(request):
            if request.method == "GET":
                self.assertEqual(request.url.path, "/v1/products/prod_fixture")
                return httpx.Response(200, json=self.product)
            self.assertEqual(request.url.path, "/v1/checkouts")
            self.reference = json.loads(request.content)["request_id"]
            return httpx.Response(201, json={"checkout_url": self.checkout_url})

        return TestClient(create_app(directory=self.directory, transport=httpx.MockTransport(provider)),
                          base_url="https://trial.example", follow_redirects=False)

    def counts(self, client):
        return client.get("/metrics", headers={"Authorization": "Bearer metrics"}).json()

    def deliver(self, client, status="paid", mode="prod", secret=b"webhook", *, session_fields=None, order=None):
        data = json.dumps({"eventType": "checkout.completed", "object": {
            "status": "completed", "request_id": self.reference, **(session_fields or {}),
            "order": order if order is not None else {
                "status": status, "product": "prod_fixture", "currency": "EUR", "amount_paid": 2950, "mode": mode}}}).encode()
        sig = hmac.new(secret, data, hashlib.sha256).hexdigest()
        return client.post("/creem-webhook", content=data, headers={"creem-signature": sig})

    def test_opt_in_product_and_cadence(self):
        with patch.dict(os.environ, {"TRIAL_ENABLE_LIVE": "NO"}), self.assertRaisesRegex(RuntimeError, "opt-in"):
            self.start()
        for field, invalid in {"name": "Different", "price": 2900, "currency": "USD", "billing_type": "recurring",
                               "billing_period": "every-month", "status": "archived", "mode": "test"}.items():
            with self.subTest(field=field), patch.dict(self.product, {field: invalid}), self.assertRaises(RuntimeError):
                with self.start():
                    pass

    def test_payment_attribution_persists_and_cannot_double_count(self):
        with self.start() as client:
            self.assertEqual(client.get("/", headers={"User-Agent": "Simplefix shopper"}).status_code, 403)
            self.assertEqual(client.post("/checkout").status_code, 403)
            self.assertEqual(client.get("/metrics").status_code, 401)
            page = client.get("/")
            self.assertEqual(page.status_code, 200)
            self.assertEqual(client.get("/").text, page.text)
            counts = self.counts(client)
            self.assertEqual(sum(v["assigned_visitors"] for v in counts.values()), 1)
            self.assertEqual(client.post("/checkout").status_code, 303)
            self.assertEqual(self.deliver(client, secret=b"wrong").status_code, 401)
            self.deliver(client, mode="test")
            self.deliver(client, status="pending")
            self.assertEqual(sum(v["paying_visitors"] for v in self.counts(client).values()), 0)

        with self.start() as client:
            for _ in range(2):
                self.assertEqual(self.deliver(client).status_code, 200)
            counts = self.counts(client)
            self.assertEqual(sum(v["paying_visitors"] for v in counts.values()), 1)
            self.assertIn(1.0, [v["purchase_rate"] for v in counts.values()])

    def test_nested_payment_event_and_conflicting_modes(self):
        session = {"product": {"id": "prod_fixture"}, "mode": "prod"}
        order = {"amount": 2950, "currency": "EUR", "status": "paid"}
        with self.start() as client:
            client.get("/")
            client.post("/checkout")
            for invalid in ({"amount": 0}, {"mode": "test"}, {"amount_paid": 0}, {"product": "prod_other"}):
                self.deliver(client, session_fields=session, order={**order, **invalid})
            self.assertEqual(sum(v["paying_visitors"] for v in self.counts(client).values()), 0)
            self.deliver(client, session_fields=session, order=order)
            self.assertEqual(sum(v["paying_visitors"] for v in self.counts(client).values()), 1)

    def test_monthly_cadence_and_metered_prices(self):
        product = {**self.product, "billing_type": "recurring", "billing_period": "every-month"}
        expected = {"name": "Acorn guide", "price_cents": 2950, "currency": "EUR", "billing_type": "recurring"}
        for extra in ({"usage_prices": [{"id": "usage_fixture"}]}, {"recurring_interval_count": 3},
                      {"billing_period": "custom"}, {"recurring_interval": "year"}):
            with self.subTest(extra=extra), self.assertRaises(RuntimeError):
                _match_product({**product, **extra}, expected, "prod_fixture")
        _match_product({**product, "billing_period": "custom", "recurring_interval": "month",
                        "recurring_interval_count": 1}, expected, "prod_fixture")

    def test_hosted_checkout_url(self):
        with self.start() as client:
            client.get("/")
            self.checkout_url = "https://checkout.creem.io/ch_1234567890"
            self.assertEqual(client.post("/checkout").headers["location"], self.checkout_url)
            for invalid in ("https://checkout.creem.io.evil.example/ch_1234567890",
                            "https://checkout.creem.io/test/ch_1234567890",
                            "https://checkout.creem.io/ch_1234567890/other"):
                self.checkout_url = invalid
                self.assertEqual(client.post("/checkout").status_code, 503)

    def test_checkout_revalidates_changed_product(self):
        with self.start() as client:
            client.get("/")
            self.product["price"] = 49
            self.assertEqual(client.post("/checkout").status_code, 503)
            self.assertFalse(hasattr(self, "reference"))


if __name__ == "__main__":
    unittest.main()
