import asyncio
import base64
import io
import json
import unittest
import zipfile
from datetime import datetime, timezone
from unittest.mock import AsyncMock, patch

import httpx
from app.config import Settings
from app.container import ServiceContainer
from app.main import create_app
from app.models import FullAuditReport
from app.services.job_store import JobStore


def audit_fixture():
    return FullAuditReport.model_validate({
        "job_id": "example", "created_at": datetime.now(timezone.utc), "executive_summary": "",
        "profile": {"business_name": "Example", "website_url": "https://example.org",
                    "industry": "Software", "location": "Helsinki", "business_model": "Software sales"},
        "metrics": dict(overall_growth_score=50, total_estimated_monthly_upside_low_eur=0,
                        total_estimated_monthly_upside_high_eur=0, competitors_analyzed=1,
                        sources_cited=1, changes_detected=0, quick_wins_count=1),
        "improvements": [
            {"id": str(rank), "rank": rank, "title": "Clarify payment terms", "category": "Pricing",
             "severity": "opportunity", "short_hook": "Explain the terms.",
             "estimated_monthly_impact_label": "Unmeasured", "citations": [
                 {"title": "Example offer", "url": "https://example.org/offer",
                  "snippet": "A one-time payment buys the starter package."}]}
            for rank in (1, 2)
        ],
    })


class RouteTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        store = JobStore()
        self.job = store.create("example")
        self.job.report = audit_fixture()
        self.job.status = "completed"
        settings = Settings(_env_file=None, boat_api_key="unit", verda_inference_api_key="unit")
        self.app = create_app(ServiceContainer(store=store, settings=settings))
        self.api = httpx.AsyncClient(transport=httpx.ASGITransport(app=self.app), base_url="http://test")
        self.addAsyncCleanup(self.api.aclose)
        self.path = "/api/shopper-experiments"

    async def test_preview_gating_missing_and_unlocked(self):
        self.assertEqual((await self.api.post(self.path + "/missing/1")).status_code, 404)
        self.assertEqual((await self.api.get(self.path + "/example/2/preview")).status_code, 402)
        self.assertEqual((await self.api.post(self.path + "/example/2")).status_code, 402)
        self.job.report.unlocked = True
        self.assertEqual((await self.api.get(self.path + "/example/2/preview")).status_code, 200)

    async def test_duplicate_run_frames_and_retry(self):
        release = asyncio.Event()
        frame = base64.b64encode(b"frame").decode()

        async def visits(experiment, emit, settings):
            await release.wait()
            for profile in experiment["profiles"]:
                for variant in ("A", "B"):
                    await emit(dict(profile=profile["id"], variant=variant, action="leave",
                                    detail="Left the page.", screenshot="data:image/jpeg;base64," + frame))

        async def wait_done(run_id):
            for _ in range(100):
                data = (await self.api.get(f"{self.path}/runs/{run_id}")).json()
                if data["status"] != "running":
                    return data
                await asyncio.sleep(.001)
            self.fail("Experiment did not finish")

        post = self.path + "/example/1"
        with patch("app.shopper_lab.routes.get_test_checkout", new_callable=AsyncMock) as checkout:
            checkout.side_effect = RuntimeError("test-only failure")
            first = (await self.api.post(post)).json()
            self.assertEqual((await wait_done(first["run_id"]))["status"], "failed")
            checkout.side_effect = None
            checkout.return_value = "https://www.creem.io/test/checkout/test"
            with patch("app.shopper_lab.routes.run_pair_sessions", visits):
                second, duplicate = await asyncio.gather(self.api.post(post), self.api.post(post))
                run_id = second.json()["run_id"]
                self.assertNotEqual(first["run_id"], run_id)
                self.assertEqual(duplicate.json()["run_id"], run_id)
                release.set()
                final = await wait_done(run_id)
            self.assertEqual(final["status"], "completed")
            self.assertEqual(len(final["events"]), 6)
            self.assertEqual((await self.api.get(final["events"][0]["screenshot"])).content, b"frame")
            download = await self.api.get(f"{self.path}/runs/{run_id}/human-trial.zip")
            with zipfile.ZipFile(io.BytesIO(download.content)) as archive:
                self.assertEqual(set(archive.namelist()), {"experiment.json", "RUN.md", "human_trial.py"})
                package = json.loads(archive.read("experiment.json"))
                self.assertEqual(package["variants"], final["experiment"]["variants"])
                self.assertEqual(set(package), {"product", "variants"})
            self.assertEqual((await self.api.post(post)).json()["run_id"], run_id)
            self.assertEqual(checkout.await_count, 2)
