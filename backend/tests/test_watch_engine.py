import asyncio
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from app.owner_watch.engine import OwnerWatches


A = {"name": "Alpine Wool", "url": "https://alpine.example/offers"}
B = {"name": "North Loom", "url": "https://north.example/prices"}


class WatchTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.path = Path(self.directory.name) / "watch.sqlite3"
        self.watch = self.instance()
        self.addAsyncCleanup(self.watch.stop_scheduler)

    def instance(self):
        return OwnerWatches(SimpleNamespace(creem_api_key="offline"), self.path)

    def save(self, selected=None, **kwargs):
        return self.watch.save("job", "Our Shop", [A] if selected is None else selected,
                               "Tell me about prepaid packs.", True, available=[A, B], **kwargs)

    def content(self, seller, text):
        return {seller["url"]: {"content": text}}

    async def run_check(self):
        await self.watch.check("job")
        await asyncio.gather(*self.watch._tasks)
        return self.watch.read("job")

    async def test_baseline_preferences_feed_and_restart(self):
        self.assertIsNone(self.watch.read("job"))
        self.assertFalse(self.path.exists())
        watch = self.save()
        self.assertTrue(watch["enabled"])
        self.assertEqual(watch["available"], [A, B])
        self.assertEqual(watch["alerts"], [])
        self.watch._fetcher = AsyncMock()
        self.watch._fetcher.fetch_pages.side_effect = [
            self.content(A, "Single lesson €20."), self.content(A, "Prepaid five-pack €70."),
            self.content(A, "Prepaid five-pack €70."),
        ]
        self.assertEqual((await self.run_check())["status"], "ready")
        with patch("app.owner_watch.engine._summarize", new_callable=AsyncMock) as model:
            model.return_value = [{"index": 0, "reason": "A prepaid pack is available.", "action": "Review the price."}]
            feed = (await self.run_check())["alerts"]
            self.assertEqual(feed[0]["url"], A["url"])
            self.assertIn("€20", feed[0]["before"])
            self.assertIn("five-pack", feed[0]["after"])
            self.assertTrue(feed[0]["previously_seen_at"])
            self.assertEqual(model.await_args.args[1], watch["preferences"])
            self.assertEqual((await self.run_check())["alerts"], feed)
            self.assertEqual(model.await_count, 1)
        reopened = self.instance().read("job")
        self.assertEqual(reopened["alerts"], feed)
        self.assertEqual(reopened["preferences"], watch["preferences"])

    async def test_failure_does_not_advance_evidence(self):
        self.save()
        self.watch._fetcher = AsyncMock()
        self.watch._fetcher.fetch_pages.side_effect = [
            self.content(A, "Standard price €9"), {}, self.content(A, "New price €12"), self.content(A, "New price €12")]
        first = await self.run_check()
        missing = await self.run_check()
        self.assertEqual(missing["status"], "error")
        self.assertEqual(missing["last_checked_at"], first["last_checked_at"])
        with patch("app.owner_watch.engine._summarize", new_callable=AsyncMock) as model:
            model.side_effect = [RuntimeError("provider failure"), []]
            self.assertEqual((await self.run_check())["status"], "error")
            self.assertEqual((await self.run_check())["status"], "ready")
            self.assertEqual(model.await_count, 2)
            self.assertEqual(model.await_args_list[0].args[2], model.await_args_list[1].args[2])

    async def test_concurrent_check_and_pause_revoke(self):
        self.save()
        started, resume = asyncio.Event(), asyncio.Event()
        async def fetch(*args, **kwargs):
            started.set()
            await resume.wait()
            return self.content(A, "Annual payment")
        self.watch._fetcher = AsyncMock()
        self.watch._fetcher.fetch_pages.side_effect = fetch
        self.assertEqual((await self.watch.check("job"))["status"], "checking")
        await started.wait()
        second = self.instance()
        self.assertEqual((await second.check("job"))["status"], "checking")
        self.assertFalse(second._tasks)
        second.set_entitled("job", False)
        resume.set()
        await asyncio.gather(*self.watch._tasks)
        self.assertEqual(self.watch.read("job")["status"], "paused")
        self.assertIsNone(self.watch.read("job")["last_checked_at"])
        with self.assertRaises(PermissionError):
            self.save()
        second.set_entitled("job", True)
        self.assertEqual(self.watch.read("job")["status"], "paused")

    async def test_daily_scheduler_only_claims_due_watches(self):
        self.save()
        self.watch._fetcher = AsyncMock()
        self.watch._fetcher.fetch_pages.return_value = self.content(A, "Public price €20")
        await self.watch.start_scheduler()
        for _ in range(100):
            if self.watch.read("job")["status"] == "ready":
                break
            await asyncio.sleep(.005)
        self.assertEqual(self.watch.read("job")["status"], "ready")
        self.assertIsNone(self.instance()._claim(None))
        self.assertEqual(self.watch._fetcher.fetch_pages.await_count, 1)

    async def test_subscription_checked_before_spending(self):
        self.save(subscription_id="sub_our")
        self.watch._fetcher = AsyncMock()
        self.watch._billing_active = AsyncMock(side_effect=[OSError("offline"), False])
        self.assertEqual((await self.run_check())["status"], "error")
        self.assertTrue(self.watch.read("job")["entitled"])
        result = await self.run_check()
        self.assertEqual(result["status"], "paused")
        self.assertFalse(result["entitled"])
        self.assertNotIn("subscription_id", result)
        self.assertFalse(self.watch._fetcher.fetch_pages.called)

    async def test_shutdown_before_check_starts_releases_lease(self):
        self.save()
        await self.watch.check("job")
        await self.watch.stop_scheduler()
        self.assertEqual(self.instance().read("job")["status"], "scheduled")

    async def test_billing_endpoint_and_identity(self):
        with patch("app.owner_watch.engine.httpx.AsyncClient") as client_type:
            client = AsyncMock()
            client_type.return_value.__aenter__.return_value = client
            from unittest.mock import Mock
            result = Mock()
            client.get.return_value = result
            result.json.return_value = {"id": "sub_our", "status": "active", "mode": "prod"}
            self.assertTrue(await self.watch._billing_active("sub_our"))
            client.get.assert_awaited_with("https://api.creem.io/v1/subscriptions",
                                           params={"subscription_id": "sub_our"}, headers={"x-api-key": "offline"})
            for other in [{"id": "sub_not_ours", "status": "active"}, {"id": "sub_our", "status": "pending"}]:
                result.json.return_value = other
                with self.assertRaises(ValueError):
                    await self.watch._billing_active("sub_our")

    async def test_targets_and_prefs_validation(self):
        with self.assertRaises(ValueError):
            self.save(selected=[])
        with self.assertRaises(ValueError):
            self.save(selected=[{"name": "Other", "url": "https://other.example"}])
        with self.assertRaises(ValueError):
            self.save(selected=[{"name": "Local", "url": "https://127.0.0.1/anything"}])
        self.watch.set_entitled("job", False)
        with self.assertRaises(PermissionError):
            self.save()

if __name__ == "__main__":
    unittest.main()
