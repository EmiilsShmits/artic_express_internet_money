import asyncio
import unittest
from unittest.mock import AsyncMock, patch

import httpx
from app.config import Settings
from app.container import ServiceContainer
from app.main import create_app
from app.models import Citation, CompetitorChangeSignal
from app.shopper_lab.site_capture import snapshot_html
from test_shopper_routes import audit_fixture


class SiteRoutes(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        container = ServiceContainer(settings=Settings(_env_file=None, creem_api_base="https://test-api.creem.io/v1",
                                    boat_api_key="fixture", verda_inference_api_key="fixture"))
        job = container.store.create("example")
        job.status = "completed"
        self.report = job.report = audit_fixture()
        self.card = self.report.improvements[0]
        self.card.title = "Help shoppers find Saturday hours"
        self.card.action_steps = ["Add the verified Saturday opening hours to the visit page."]
        self.fact = "The studio opens at 10 on Saturdays."
        self.url = "https://example.org/visit"
        self.card.citations = [Citation(url=self.url,title="Visit",snippet=self.fact,source_type="keenable_fetch")]
        self.snap = snapshot_html("<main><h1>Visit the studio</h1><p>Opening hours</p></main>",self.url)
        self.capture = self.enterContext(patch("app.shopper_lab.site_routes.capture_page",new_callable=AsyncMock))
        self.capture.return_value = self.snap
        self.keenable = self.enterContext(patch("app.shopper_lab.site_routes.KeenableResearchClient"))
        self.keenable.return_value._sdk = None
        self.keenable.return_value.fetch_pages = AsyncMock(return_value={})
        self.model = self.enterContext(patch("app.shopper_lab.fix_plan._ask",new_callable=AsyncMock))
        self.model.return_value = {"status":"ready","task":"When can I first visit this studio on Saturday?",
                                  "source_index":0,"quote": self.fact,"success":{"type":"text","expected":"10"},
                                  "change":{"op":"append_text","target":"sfx-2","text":self.fact,"href":""}}
        self.api = httpx.AsyncClient(transport=httpx.ASGITransport(app=create_app(container)),base_url="http://app")
        self.addAsyncCleanup(self.api.aclose)
        self.prep = "/api/site-tests/example/1/prepare"

    async def test_report_to_replay_with_frozen_change_and_duplicate_start(self):
        result = await self.api.post(self.prep,json={"step":0})
        self.assertEqual(result.status_code,200)
        plan = result.json()
        self.assertEqual(plan["status"],"ready",plan["reason"])
        path = "/api/site-tests/previews/"+plan["preview_id"]
        a,b = [await self.api.get(path+"/pages/"+s) for s in "AB"]
        self.assertNotIn(self.fact,a.text)
        self.assertIn(self.fact,b.text)
        self.assertIn("sandbox",b.headers["content-security-policy"])
        release = asyncio.Event()
        async def visits(exp, emit, settings):
            self.assertEqual(exp["html_a"],a.text)
            self.assertEqual(exp["html_b"],b.text)
            self.assertEqual(exp["task"],plan["task"])
            await release.wait()
            for shopper in exp["profiles"]:
                for side in "AB":
                    await emit({"profile":shopper["id"],"variant":side,"detail":"Observed visit",
                                "action":"unobserved" if side=="A" else "success",
                                "screenshot":"data:image/jpeg;base64,dGVzdA=="})
        with patch("app.shopper_lab.site_routes.run_site_sessions",visits):
            r1,r2 = await asyncio.gather(self.api.post(path+"/run"),self.api.post(path+"/run"))
            self.assertEqual(r1.json()["run_id"],r2.json()["run_id"])
            release.set()
            for _ in range(30):
                run=(await self.api.get("/api/site-tests/runs/"+r1.json()["run_id"])).json()
                if run["status"]!="running": break
                await asyncio.sleep(.01)
        self.assertEqual(run["status"],"completed")
        self.assertEqual(len(run["events"]),6)
        self.assertNotIn("html_b",run["experiment"])
        self.assertEqual((await self.api.get(run["events"][0]["screenshot"])).content,b"test")
        self.assertEqual(self.capture.await_count,1)

    async def test_missing_implementation_can_be_refined_without_recapturing(self):
        auto = self.model.return_value
        self.model.return_value={"status":"needs_input","source_index":0,"reason":"Supply Saturday hours."}
        p=(await self.api.post(self.prep,json={})).json()
        self.assertEqual(p["status"],"needs_input")
        self.assertTrue(p["elements"])
        path = "/api/site-tests/previews/"+p["preview_id"]
        self.assertEqual((await self.api.post(path+"/run")).status_code,409)
        self.assertEqual((await self.api.get(path+"/pages/B")).status_code,409)
        self.model.return_value=auto
        updated=(await self.api.post(self.prep,json={"previous":p["preview_id"],"edit":auto["change"]})).json()
        self.assertEqual(updated["status"],"ready")
        self.assertNotEqual(updated["preview_id"],p["preview_id"])
        self.assertEqual(self.capture.await_count,1)
        self.assertEqual((await self.api.get(path+"/pages/B")).status_code,409)

    async def test_access_scope_and_staged_identical(self):
        for ref,expected in [("2",402),("unknown",404),("move-4",404),("watch-missing",402)]:
            self.assertEqual((await self.api.post(self.prep.replace("/1/",f"/{ref}/"),json={})).status_code,expected)
        self.capture.assert_not_awaited()
        self.report.competitor_changes = [CompetitorChangeSignal(competitor_name="Studio",competitor_url=self.url,
           timeframe="today",what_changed=self.fact,observed_outcome="",verdict="copy",
           recommended_action="Add opening hours",evidence_urls=[self.url])]
        self.report.all_citations=self.card.citations
        p=(await self.api.post(self.prep.replace("/1/","/move-0/"),json={"staged_url":self.url})).json()
        self.assertEqual(p["status"],"needs_input")
        self.model.assert_not_awaited()
        response=await self.api.post(self.prep,json={"current_html":"<p>unrelated</p>","page_url":"https://other.example/a"})
        self.assertEqual(response.status_code,422)

    async def test_reported_metadata_fix_checks_exact_staged_value(self):
        self.card.title = "Update the meta description for the studio"
        self.card.citations[0].snippet = "The studio page needs a descriptive meta description."
        result = (await self.api.post(self.prep,json={
            "current_html": '<html><head><meta name="description" content="Hours"></head><body><h1>Visit</h1></body></html>',
            "staged_html": '<html><head><meta name="description" content="Studio opening hours"></head><body><h1>Visit</h1></body></html>'
        })).json()
        self.assertEqual(result["status"],"checked")
        self.assertEqual(result["checks"],[{"field":"Search description","before":"Hours","after":"Studio opening hours"}])
        self.model.assert_not_awaited()
        self.assertEqual((await self.api.post("/api/site-tests/previews/"+result["preview_id"]+"/run")).status_code,409)

    async def test_unrelated_true_quote_does_not_authorize_shopper_task(self):
        self.card.citations.append(Citation(url=self.url,title="Disclaimer",snippet="Prices and ratings are randomly assigned."))
        self.model.return_value={**self.model.return_value,"source_index":1,"quote":"Prices and ratings are randomly assigned."}
        result=(await self.api.post(self.prep,json={})).json()
        self.assertEqual(result["status"],"needs_input")

if __name__=="__main__":
    unittest.main()
