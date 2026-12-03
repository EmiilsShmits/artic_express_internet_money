"""Regression cases for evidence, the one-edit contract, and staged comparisons."""
import unittest
from unittest.mock import AsyncMock, patch

from bs4 import BeautifulSoup
from app.models import Citation
from app.shopper_lab.fix_plan import apply_change, make_plan
from app.shopper_lab.site_capture import snapshot_html
from test_shopper_study import report


class FixPlanTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.audit = report()
        self.card = self.audit.improvements[0]
        self.card.title = "Help visitors find the booking calendar"
        self.card.action_steps = ["Link to the existing booking calendar from the introductory paragraph."]
        self.fact = "Visits are arranged through the booking calendar."
        self.card.citations = [Citation(url="https://acorn.example/contact", title="Visit us",
                                       source_type="keenable_fetch", snippet=self.fact)]
        self.audit.all_citations = []
        self.url = "https://acorn.example/visit"
        self.html = '<h1>Visit us</h1><p>See our studio.</p><a href="/schedule">Booking calendar</a>'
        self.current = snapshot_html(self.html, self.url)
        self.link = "https://acorn.example/schedule"
        self.edit = dict(op="add_link",target="sfx-2",text="Booking calendar",href=self.link)
        self.answer = {"status":"ready","task":"Find where to arrange a visit to the studio.",
                       "quote":self.fact,"source_index":0,"success":{"type":"link","expected":self.link},
                       "change":self.edit}

    async def plan(self, result=None, **kwargs):
        result = self.answer if result is None else result
        with patch("app.shopper_lab.fix_plan._ask", new_callable=AsyncMock, return_value=result) as model:
            plan = await make_plan(None,self.audit,self.card,self.current,**kwargs)
        return plan, model

    async def test_real_edit_and_one_task_per_finding(self):
        plan, model = await self.plan()
        self.assertEqual(plan["status"],"ready",plan)
        self.assertEqual(plan["source_text"],self.fact)
        self.assertEqual(plan["success"]["expected"],self.link)
        self.assertEqual(len(plan["profiles"]),3)
        self.assertTrue(all(plan["task"] in p["goal"] for p in plan["profiles"]))
        inputs = model.await_args.args[1]
        self.assertEqual(inputs["recommendation"]["steps"],self.card.action_steps)
        self.assertEqual(inputs["evidence"][0]["url"],self.card.citations[0].url)
        self.assertNotIn("html",inputs)
        result = BeautifulSoup(apply_change(self.current,plan["change"]), "html.parser")
        new = result.find(attrs={"data-sfx-id":"sfx-2-added"})
        self.assertEqual(new["data-sfx-href"],self.link)
        self.assertNotIn("href",new.attrs)
        self.assertEqual(result.find("h1").text,"Visit us")
        self.assertNotIn("sfx-2-added",self.current["html"])

    async def test_requires_exact_keenable_evidence_and_matching_success(self):
        for result in [{**self.answer,"quote":"Invented proof"},
                       {**self.answer,"success":{"type":"text","expected":"Free shipping"}}]:
            plan,_ = await self.plan(result)
            self.assertEqual(plan["status"],"needs_input")
        self.card.citations = [Citation(url=self.url,title="scan",source_type="site_xray",snippet=self.fact)]
        plan, model = await self.plan()
        self.assertEqual(plan["status"], "needs_input")
        model.assert_not_awaited()

    async def test_owner_edit_is_exact_and_auto_cannot_copy_competitor_claim(self):
        self.card.title = "Show the visit price on the studio page"
        self.card.action_steps = ["Display the visit price beside the studio description."]
        self.fact = "The business asks visitors to enquire for the current visit price."
        self.card.citations = [Citation(url=self.url, title="Visit pricing", snippet=self.fact)]
        proposed = dict(op="replace_text",target="sfx-2",text="Visits cost €49.",href="")
        self.audit.all_citations = [Citation(url="https://competitor.example/prices", title="Prices", snippet=proposed["text"])]
        result = {**self.answer,"change":proposed,"task":"How much would a studio visit cost?",
                  "quote":self.fact,"success":{"type":"text","expected":"€49"}}
        self.assertEqual((await self.plan(result))[0]["status"],"needs_input")
        plan, model = await self.plan(result,override=proposed)
        self.assertEqual(plan["after"],proposed["text"])
        self.assertEqual(model.await_args.args[1]["owner_edit"],proposed)
        self.assertIn("€49",apply_change(self.current,plan["change"]))

    def test_edit_validation_and_literal_text(self):
        for edit in [{**self.edit,"target":"stale"}, {**self.edit,"href":"relative"},
                     {**self.edit,"op":"set_link"},{**self.edit,"target":"sfx-3"},
                     {"op":"replace_text","target":"sfx-2","text":"See our studio."}]:
            with self.assertRaises(ValueError):
                apply_change(self.current,edit)
        text = "<b>Seasonal hours</b>"
        soup = BeautifulSoup(apply_change(self.current,{"op":"append_text","text":text,"target":"sfx-2"}),"html.parser")
        self.assertIn(text,soup.p.get_text())
        self.assertIsNone(soup.find("b"))

    async def test_staged_copy_and_no_op(self):
        staged_url = "https://staging.acorn.example/visit"
        same = snapshot_html(self.html, staged_url)
        plan, model = await self.plan(override={"staged_snapshot":same})
        self.assertEqual(plan["status"],"needs_input")
        model.assert_not_awaited()
        same_wording = self.html.replace("Booking calendar","Book a visit online")
        staged = snapshot_html(same_wording,staged_url)
        result = {**self.answer,"staged_target":"sfx-3","staged_before":"sfx-3",
                  "success":{"type":"link","expected":"https://staging.acorn.example/schedule"}}
        plan,_ = await self.plan(result,override={"staged_snapshot":staged})
        self.assertEqual(plan["status"],"ready",plan)
        self.assertEqual(plan["success"]["equivalent_urls"],[self.link])
        self.assertIn("Booking calendar",plan["before"])
        self.assertIn("Book a visit online",plan["after"])
        self.assertIsNone(plan["change"])
        wrong = {**self.answer,"staged_target":"sfx-1","success":{"type":"text","expected":"Visit us"}}
        plan,_ = await self.plan(wrong,override={"staged_snapshot":staged})
        self.assertEqual(plan["status"],"needs_input")

    async def test_moved_link_scope_and_removed_obstacle(self):
        stages = [
            ('<a href="/schedule">Booking calendar</a><h1>Visit us</h1><p>See our studio.</p>', "sfx-1"),
            ('<style>a{font-weight:bold}</style>'+self.html, "sfx-3"),
            (self.html.replace('<a ', '<header><a ').replace('</a>', '</a></header>'), "sfx-3")
        ]
        for html, target in stages:
            staged = snapshot_html(html,self.url)
            plan,_ = await self.plan({**self.answer,"staged_target":target},override={"staged_snapshot":staged})
            self.assertEqual(plan["status"],"ready",plan)
            self.assertNotEqual(plan["before"],plan["after"])
        self.current = snapshot_html('<p>Subscribe before continuing.</p>'+self.html,self.url)
        staged = snapshot_html(self.html,self.url)
        result = {**self.answer,"staged_target":"sfx-3","removed_barrier":"sfx-1"}
        plan,_ = await self.plan(result,override={"staged_snapshot":staged})
        self.assertEqual(plan["status"],"ready",plan)
        self.assertIn("Subscribe before continuing.",plan["before"])

    async def test_offsite_and_missing_inputs_are_reported(self):
        details = {"status":"needs_input","source_index":0,
                   "reason":"Supply the staged booking page with working appointment slots."}
        plan,_ = await self.plan(details)
        self.assertEqual(plan["reason"],details["reason"])
        self.assertIsNone(plan["success"])

    async def test_mobile_task_uses_captured_destination_answer(self):
        self.card.title = "Make the mobile booking calendar easier to find"
        self.card.action_steps = ["Help visitors find the opening time of the first appointment."]
        self.current["subpages"] = {self.link:snapshot_html("<h1>Tuesday appointments</h1><p>First appointment: 10:30</p>",self.link)}
        result = {**self.answer, "task":"What time is the earliest appointment on Tuesday?",
                  "success":{"type":"text","expected":"10:30"},"navigation_ids":["sfx-3","absent"]}
        plan,model = await self.plan(result)
        self.assertEqual(plan["status"],"ready",plan)
        self.assertIn(self.link,model.await_args.args[1]["shared_pages"])
        self.assertEqual(plan["viewport"],{"width":390,"height":844})
        self.assertEqual(plan["navigation_ids"],["sfx-3"])
        self.assertEqual(plan["navigation_urls"],[self.link])
        del self.current["subpages"]
        plan,_ = await self.plan(result)
        self.assertEqual(plan["status"],"needs_input")

    async def test_staged_reports_all_changes_and_keenable_read_date(self):
        staged = snapshot_html(self.html.replace("See our studio.","Winter opening hours").replace("Booking calendar","Book now"),
                               self.url)
        result = {**self.answer,"staged_target":"sfx-3","staged_before":"sfx-3"}
        date = "2026-12-10T11:00:00Z"
        plan,_ = await self.plan(result,override={"staged_snapshot":staged,"source_read_at_by_url":{self.card.citations[0].url:date}})
        self.assertEqual(plan["status"],"ready",plan)
        self.assertGreater(plan["staged_change_count"],1)
        self.assertTrue(any("Winter" in text for text in plan["staged_changes_summary"]))
        self.assertEqual(plan["source_date"],date)

    async def test_responsive_staging_reaches_task_viewport_only(self):
        html = '<style>@media screen and (max-width: 500px) { a{padding:10px} }</style>'+self.html
        staged = snapshot_html(html,self.url)
        result = {**self.answer,"staged_target":"sfx-3"}
        desktop,_ = await self.plan(result,override={"staged_snapshot":staged})
        self.assertEqual(desktop["status"],"needs_input")
        self.card.title = "Make the mobile booking link easy to tap"
        mobile,_ = await self.plan(result,override={"staged_snapshot":staged})
        self.assertEqual(mobile["status"],"ready",mobile)
        self.assertEqual(mobile["viewport"]["width"],390)
