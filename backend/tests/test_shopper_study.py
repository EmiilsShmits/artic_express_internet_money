import json
import unittest

import httpx

from app.models import FullAuditReport
from app.shopper_lab.study import build_study, get_test_checkout


def report():
    return FullAuditReport.model_validate({
        "job_id": "fixture",
        "created_at": "2026-12-03T10:00:00Z",
        "profile": {"business_name": "Acorn", "website_url": "https://acorn.example",
                    "industry": "Software", "location": "Finland", "business_model": "Digital downloads"},
        "metrics": {"overall_growth_score": 60, "total_estimated_monthly_upside_low_eur": 0,
                    "total_estimated_monthly_upside_high_eur": 0, "competitors_analyzed": 1,
                    "sources_cited": 1, "changes_detected": 0, "quick_wins_count": 1},
        "executive_summary": "Pricing audit",
        "improvements": [{"id": "price", "rank": 1, "title": "Show billing terms", "category": "Pricing",
                          "severity": "opportunity", "short_hook": "Clarify the price.",
                          "estimated_monthly_impact_label": "Directional",
                          "citations": [{"url": "https://peer.example/pricing", "title": "Peer pricing"}]}],
        "all_citations": [{"url": "https://peer.example/pricing", "title": "Peer pricing",
                           "snippet": "Download the guide for €24 with a single payment."}],
        "engine_telemetry": {"suggested_starter_product": {"name": "Acorn guide", "price_eur": 29.5,
                                                           "billing_type": "onetime"}},
    })


class StudyTest(unittest.TestCase):
    def test_matched_study(self):
        result = build_study(report(), 1)
        a, b = result["variants"].values()
        self.assertEqual([field for field in a if a[field] != b[field]], ["price"])
        self.assertEqual(a["price"], "€29.50")
        self.assertIn("once", b["price"])
        self.assertEqual(result["source_text"], report().all_citations[0].snippet)
        self.assertEqual(len({p["goal"] for p in result["profiles"]}), 3)

    def test_recurring_price_and_missing_source(self):
        audit = report()
        audit.engine_telemetry["suggested_starter_product"]["billing_type"] = "recurring"
        self.assertIn("per month", build_study(audit, 1)["variants"]["B"]["price"])
        audit.all_citations = []
        with self.assertRaisesRegex(ValueError, "source excerpt"):
            build_study(audit, 1)

    def test_no_unrelated_claims(self):
        audit = report()
        audit.improvements[0].category = "Advertising"
        audit.improvements[0].title = "Restore tracking pixel"
        with self.assertRaisesRegex(ValueError, "Choose"):
            build_study(audit, 1)


class CheckoutTest(unittest.IsolatedAsyncioTestCase):
    async def call(self, url, key="creem_test_fixture"):
        seen = []

        def respond(request):
            seen.append(request)
            result = {
                "/v1/sandboxes": {"apiKey": key},
                "/v1/products": {"id": "prod_fixture"},
                "/v1/checkouts": {"checkout_url": url},
            }[request.url.path]
            return httpx.Response(201, json=result)

        self.requests = seen
        return await get_test_checkout(build_study(report(), 1), transport=httpx.MockTransport(respond))

    async def test_real_test_checkout_contract(self):
        url = "https://www.creem.io/test/checkout/prod_fixture/ch_fixture"
        self.assertEqual(await self.call(url), url)
        self.assertTrue(all(r.url.host == "test-api.creem.io" for r in self.requests))
        self.assertNotIn("x-api-key", self.requests[0].headers)
        product = json.loads(self.requests[1].content)
        self.assertEqual(product["name"], "Acorn guide")
        self.assertEqual(product["price"], 2950)
        self.assertEqual(product["billing_type"], "onetime")
        self.assertNotIn("customer", json.loads(self.requests[2].content))

    async def test_live_key_rejected_before_authenticating(self):
        with self.assertRaisesRegex(RuntimeError, "test API key"):
            await self.call("", "creem_wrong_environment")
        self.assertEqual(len(self.requests), 1)

    async def test_invalid_destinations(self):
        for url in ("https://creem.io/payment/prod_123", "https://other.example/test/checkout/abc",
                    "https://creem.io/test/checkout/../live", "https://creem.io@test.example/test/checkout/abc"):
            with self.subTest(url=url), self.assertRaisesRegex(RuntimeError, "test checkout URL"):
                await self.call(url)


if __name__ == "__main__":
    unittest.main()
