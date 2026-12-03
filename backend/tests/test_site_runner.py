import json
import unittest
from unittest.mock import AsyncMock, patch

from app.shopper_lab import site_runner as runner


class SiteVisits(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.calls = []
        self.profile = {"name":"Regular","id":"p","goal":"Find a booking."}
        self.study = {"task":"Find the booking link.", "success":{"type":"link","expected":"https://sample.org/book"}}
        self.frame = {"visible":"Book a visit today", "choices":[{"action":"item_0", "label":"Book today"}],
                      "canScroll":False, "screenshot":"data:image/jpeg;base64,QQ=="}

    async def record(self, event):
        self.calls.append(event)

    async def test_exact_quote_must_be_grounded_and_contain_whole_expected_phrase(self):
        self.assertTrue(runner._answers("€49", "five visits €49", "Five visits €49 today."))
        self.assertFalse(runner._answers("€49", "€49", "The page says €490."))
        self.assertFalse(runner._answers("€49", "€49", "The page says €49.95."))
        self.assertFalse(runner._answers("once", "once", "Paid onceweekly."))
        self.assertFalse(runner._answers("€49", "Five visits €49", "Other terms apply."))

    async def test_observed_correct_link_is_scored(self):
        output = [json.dumps(self.frame), json.dumps({**self.frame,"clicked":"Book","destination":"https://sample.org/book"}), "{}"]
        with patch.object(runner,"command",AsyncMock(side_effect=output)), \
                patch.object(runner,"_decide",AsyncMock(return_value=("item_0",""))):
            await runner._visit(None,None,"sandbox","model",self.study,self.profile,"B",self.record)
        self.assertEqual([e["action"] for e in self.calls],["view","click","success"])
        self.assertEqual(self.calls[-1]["variant"],"B")

    async def test_uncaptured_destination_is_inconclusive(self):
        output = [json.dumps(self.frame), json.dumps({**self.frame,"clicked":"Pricing","destination":"https://sample.org/prices"}), "{}"]
        with patch.object(runner,"command",AsyncMock(side_effect=output)), \
                patch.object(runner,"_decide",AsyncMock(return_value=("item_0",""))):
            await runner._visit(None,None,"sandbox","model",self.study,self.profile,"A",self.record)
        self.assertEqual([e["action"] for e in self.calls],["view","click","unobserved"])

    async def test_follows_shared_subpage_then_scores_its_visible_answer(self):
        self.study["success"] = {"type":"text","expected":"€49"}
        subpage = {**self.frame, "clicked":"Prices", "destination":"https://sample.org/prices",
                   "openedPage":True, "visible":"Five visits €49."}
        output = [json.dumps(self.frame), json.dumps(subpage), "{}"]
        with patch.object(runner,"command",AsyncMock(side_effect=output)), \
                patch.object(runner,"_decide",AsyncMock(side_effect=[("item_0",""),("answer","Five visits €49")])):
            await runner._visit(None,None,"sandbox","model",self.study,self.profile,"A",self.record)
        self.assertEqual([e["action"] for e in self.calls],["view","click","success"])

    async def test_live_only_control_records_unobserved(self):
        output = [json.dumps(self.frame), json.dumps({**self.frame,"clicked":"Choose a time","unsupported":True}), "{}"]
        with patch.object(runner,"command",AsyncMock(side_effect=output)), \
                patch.object(runner,"_decide",AsyncMock(return_value=("item_0",""))):
            await runner._visit(None,None,"sandbox","model",self.study,self.profile,"A",self.record)
        self.assertEqual([e["action"] for e in self.calls],["view","unobserved"])

    async def test_answer_visible_without_identifying_it_gets_no_credit(self):
        self.study["success"] = {"type":"text","expected":"Book a visit today"}
        with patch.object(runner,"command",AsyncMock(side_effect=[json.dumps(self.frame),"{}"])), \
                patch.object(runner,"_decide",AsyncMock(return_value=("answer","I give up"))):
            await runner._visit(None,None,"sandbox","model",self.study,self.profile,"A",self.record)
        self.assertEqual([e["action"] for e in self.calls],["view","leave"])

    async def test_decision_payload_hides_destination_and_scoring(self):
        import httpx
        provider = AsyncMock()
        provider.post.return_value = httpx.Response(200, json={"choices":[{"message":{"content":'{"action":"item_0"}'}}]})
        action, quote = await runner._decide(provider,"model",self.profile,self.study["task"],self.frame,[])
        self.assertEqual(action,"item_0")
        sent = str(provider.post.await_args.kwargs)
        self.assertNotIn("sample.org",sent)
        self.assertNotIn("variant",sent)
