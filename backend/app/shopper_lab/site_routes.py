"""Owner-reviewed tests on a frozen copy of an audited business's public page."""
from __future__ import annotations

import asyncio
import logging
import secrets
from datetime import datetime, timezone
from dataclasses import dataclass
from urllib.parse import urldefrag, urlsplit

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, Field
from typing import Literal

from app.models import Citation
from app.shopper_lab.finding import resolve_finding
from app.shopper_lab.page_checks import compare_metadata
from app.services.keenable_client import KeenableResearchClient
from app.shopper_lab.fix_plan import apply_change, make_plan, navigation_candidates, research_terms
from app.shopper_lab.routes import MAX_ACTIVE, MAX_RETAINED, Run
from app.shopper_lab.site_capture import CaptureError, capture_page, check_destination, snapshot_html
from app.shopper_lab.site_runner import run_site_sessions

PREFIX = "/api/site-tests"
log = logging.getLogger(__name__)


class ExactEdit(BaseModel):
    op: Literal["replace_text", "append_text", "add_link", "set_link"]
    target: str = Field(min_length=1, max_length=80)
    text: str = Field(default="", max_length=1800)
    href: str = Field(default="", max_length=2048)


class Prepare(BaseModel):
    page_url: str = Field(default="", max_length=2048)
    staged_url: str = Field(default="", max_length=2048)
    current_html: str = Field(default="", max_length=2_000_000)
    staged_html: str = Field(default="", max_length=2_000_000)
    previous: str = Field(default="", max_length=120)
    edit: ExactEdit | None = None
    step: int | None = Field(default=None, ge=0)


@dataclass
class Draft:
    job_id: str
    rank: str
    current: dict
    changed_html: str
    public: dict
    run: Run | None = None


def _website(url):
    return url if "://" in url else "https://" + url


def _host(url):
    return (urlsplit(url).hostname or "").lower().removeprefix("www.")


def _starting_page(report, card):
    site = _website(report.profile.website_url)
    for citation in card.citations:
        url = citation.url
        if url.startswith(("https://", "http://")) and _host(url) == _host(site):
            return url
    return site


async def _research(settings, card, report, current, candidates):
    intent = research_terms(" ".join([card.title, *card.action_steps]))
    cited_urls = {c.url for c in card.citations}
    sources = [*card.citations, *(c for c in report.all_citations if c.url in cited_urls)]
    if any((c.source_type.startswith("keenable") or c.source_type == "time_machine")
           and intent.intersection(research_terms(c.snippet)) for c in sources):
        return card, {}
    urls = list(dict.fromkeys([current["url"], *(item["url"] for item in candidates)]))
    client = KeenableResearchClient(settings)
    try:
        pages = await client.fetch_pages(urls, max_chars=9000, include_links=0)
    finally:
        if client._sdk:
            await client._sdk.aclose()
    # Keep actual contiguous passages. Important headings may appear well below
    # a site's navigation, boilerplate, or the truncation boundary of older audits.
    extra, dates = [], {}
    for url in urls:
        page = pages.get(url) or {}
        content = page.get("content") or ""
        if not content:
            continue
        lines = [line.strip() for line in content.splitlines() if line.strip()]
        for line in [page.get("title",""), *sorted(lines,key=lambda t: -len(intent & research_terms(t)))[:4]]:
            if intent & research_terms(line):
                extra.append(Citation(title=page.get("title") or url,url=url,
                                      snippet=line[:700],source_type="keenable_fetch"))
                dates[url] = datetime.now(timezone.utc).isoformat()
    return card.model_copy(update={"citations": [*extra, *card.citations]}), dates


async def _subpages(current, candidates):
    observed = {urldefrag(e["href"]).url for e in current["elements"] if e.get("href")}
    urls = [url for url in dict.fromkeys(candidates) if url in observed and url != current["url"]
            and _host(url) == _host(current["url"]) and url.startswith(("https://", "http://"))][:3]
    async def read(url):
        existing = current.get("subpages", {}).get(url)
        if existing:
            return existing
        try:
            return await capture_page(url, site_url=current["url"])
        except (ValueError, CaptureError):
            return None
    results = await asyncio.gather(*(read(url) for url in urls))
    return {url: page for url, page in zip(urls, results) if page}


def site_router(store, settings, watches=None):
    router = APIRouter(prefix=PREFIX)
    drafts: dict[str, Draft] = {}
    runs: dict[str, Run] = {}
    preparing = asyncio.Semaphore(3)

    def finding(job_id, rank):
        return resolve_finding(store, watches, job_id, rank)

    def draft_for(key):
        d = drafts.get(key)
        if not d:
            raise HTTPException(404, "This preview expired. Make a fresh comparison from the report.")
        finding(d.job_id, d.rank)
        return d

    @router.post("/{job_id}/{rank}/prepare")
    async def prepare(job_id: str, rank: str, req: Prepare):
        report, card = finding(job_id, rank)
        steps = card.action_steps
        if req.step is not None:
            if req.step >= len(steps):
                raise HTTPException(422, "Choose a step from this recommendation.")
            card = card.model_copy(update={"title": steps[req.step], "action_steps": [steps[req.step]]})
        prior = draft_for(req.previous) if req.previous else None
        if prior and (prior.job_id, prior.rank) != (job_id, rank):
            raise HTTPException(422, "Choose a preview from this recommendation.")
        if req.edit and (not prior or req.staged_url or req.page_url or req.staged_html or req.current_html):
            raise HTTPException(422, "Choose the current page first, then select the wording to edit.")
        if preparing.locked():
            raise HTTPException(429, "Other pages are being prepared. Try again in a moment.")
        async with preparing:
            try:
                site = _website(report.profile.website_url)
                base_url = _website(req.page_url) if req.page_url else _starting_page(report, card)
                if req.current_html:
                    if _host(base_url) != _host(site):
                        raise CaptureError("Use the address of the original page on your business website.")
                    current = await asyncio.to_thread(snapshot_html, req.current_html, base_url)
                    current["owner_supplied"] = True
                elif prior and not req.page_url:
                    current = prior.current
                else:
                    current = await capture_page(base_url, site_url=site)
                if req.staged_html:
                    staged = await asyncio.to_thread(snapshot_html, req.staged_html, _website(req.staged_url) if req.staged_url else current["url"])
                else:
                    staged = await capture_page(req.staged_url) if req.staged_url else None
            except (CaptureError, ValueError) as exc:
                raise HTTPException(422, str(exc)) from exc
            candidates = navigation_candidates(report, card, current)
            card, read_dates = await _research(settings, card, report, current, candidates)
            plan = compare_metadata(card, current, staged)
            if plan is not None:
                plan["source_date"] = read_dates.get(plan["source_url"], report.created_at.isoformat())
            else:
                override = {"staged_snapshot": staged} if staged else req.edit.model_dump() if req.edit else {}
                if read_dates:
                    override["source_read_at_by_url"] = read_dates
                candidates = navigation_candidates(report, card, current)
                pages = await _subpages(current, [item["url"] for item in candidates])
                current = {**current, "subpages": pages}
                plan = await make_plan(settings, report, card, current, override)
            html = staged["html"] if staged and plan["status"] == "checked" else ""
            if plan["status"] == "ready":
                if staged:
                    html = staged["html"]
                else:
                    try:
                        html = apply_change(current, plan["change"])
                    except ValueError as exc:
                        plan = {**plan, "status": "needs_input", "reason": str(exc)}
        for key in list(drafts):
            if len(drafts) < 20:
                break
            if not drafts[key].run or drafts[key].run.status != "running":
                del drafts[key]
        key = secrets.token_urlsafe(24)
        public = {**plan, "preview_id": key, "url": current["url"], "captured_at": current["captured_at"],
                  "steps": steps, "step": req.step, "elements": current["elements"],
                  "limitations": current["limitations"], "staged_url": staged["url"] if staged else None,
                  "owner_supplied": bool(current.get("owner_supplied")), "captured_subpages": list(current.get("subpages", {}))}
        drafts[key] = Draft(job_id, rank, current, html, public)
        return public

    @router.get("/previews/{key}/pages/{variant}")
    async def page(key: str, variant: Literal["A", "B"]):
        draft = draft_for(key)
        html = draft.current["html"] if variant == "A" else draft.changed_html
        if not html:
            raise HTTPException(409, "Add the exact change to see this version.")
        return Response(html, media_type="text/html", headers={"Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
            "Content-Security-Policy": "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'"})

    async def execute(draft, run):
        try:
            expected = {(p["id"], side) for p in run.experiment["profiles"] for side in ("A", "B")}
            private = {**run.experiment, "html_a": draft.current["html"], "html_b": draft.changed_html,
                       "subpages": {url: page["html"] for url, page in draft.current.get("subpages", {}).items()}}
            await asyncio.wait_for(run_site_sessions(private, run.record, settings), timeout=600)
            finished = [(e["profile"], e["variant"]) for e in run.events if e["action"] in {"success", "leave", "unobserved"}]
            if len(finished) != len(expected) or set(finished) != expected or any(e["action"] == "error" for e in run.events):
                raise ValueError("Incomplete visits")
            if private["success"]["type"] == "link" and private["success"]["expected"].startswith(("https://", "http://")):
                target = private["success"]["expected"]
                run.experiment["destination_check"] = await check_destination(target)
                change = private.get("change") or {}
                if change.get("op") == "set_link":
                    old = next((e.get("href") for e in draft.current["elements"] if e["id"] == change["target"]), None)
                    if old and old != target and old.startswith(("https://", "http://")):
                        run.experiment["previous_destination_check"] = await check_destination(old)
            run.status = "completed"
        except Exception as exc:
            log.warning("Site comparison interrupted (%s)", type(exc).__name__)
            run.status = "failed"
            run.error = "The comparison stopped before all checks finished. You can inspect the recorded steps and retry."
        finally:
            run.task = None

    @router.post("/previews/{key}/run")
    async def start(key: str):
        draft = draft_for(key)
        if draft.public["status"] != "ready" or not draft.changed_html:
            raise HTTPException(409, "Prepare an exact change and a shopper task first.")
        if draft.run and draft.run.status != "failed" and draft.run.run_id in runs:
            return draft.run.snapshot()
        if not settings.boat_api_key.strip() or not settings.verda_inference_api_key.strip():
            raise HTTPException(503, "Shopper visits are unavailable until the service is connected to Boat and Verda.")
        if sum(r.status == "running" for r in runs.values()) >= MAX_ACTIVE:
            raise HTTPException(429, "Two comparisons are running. Try again when one finishes.")
        if len(runs) >= MAX_RETAINED:
            old = next(k for k, r in runs.items() if r.status != "running")
            expired = runs.pop(old)
            for item in drafts.values():
                if item.run is expired:
                    item.run = None
        payload = {k: v for k, v in draft.public.items() if k != "elements"}
        run = Run(draft.job_id, draft.rank, payload, frame_prefix=PREFIX)
        draft.run = run
        runs[run.run_id] = run
        run.task = asyncio.create_task(execute(draft, run))
        return run.snapshot()

    def get_run(key):
        if key not in runs:
            raise HTTPException(404, "This replay expired. Reopen the fix to run a fresh comparison.")
        run = runs[key]
        finding(run.job_id, run.rank)
        return run

    @router.get("/runs/{key}")
    async def result(key: str):
        return get_run(key).snapshot()

    @router.get("/runs/{key}/frames/{index}")
    async def frame(key: str, index: int):
        data = get_run(key).frames.get(index)
        if not data:
            raise HTTPException(404, "This recorded screen is unavailable.")
        return Response(data[1], media_type=data[0], headers={"Cache-Control":"private, max-age=300"})
    return router
