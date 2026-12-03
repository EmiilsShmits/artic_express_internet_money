"""Isolated, in-memory shopper experiments, scoped to an existing audit finding."""

from __future__ import annotations

import asyncio
import base64
import io
import json
import logging
import secrets
import zipfile
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException, Response

from app.config import Settings
from app.services.job_store import JobStore, apply_paywall_view
from app.shopper_lab.runner import run_pair_sessions
from app.shopper_lab.study import build_study, get_test_checkout

log = logging.getLogger(__name__)
PREFIX = "/api/shopper-experiments"
MAX_RETAINED = 8
MAX_ACTIVE = 2


@dataclass
class Run:
    job_id: str
    rank: int
    experiment: dict
    run_id: str = field(default_factory=lambda: secrets.token_urlsafe(24))
    status: str = "running"
    error: str | None = None
    events: list[dict] = field(default_factory=list)
    frames: dict[int, tuple[str, bytes]] = field(default_factory=dict)
    task: asyncio.Task | None = None
    frame_prefix: str = PREFIX

    def snapshot(self) -> dict:
        return dict(run_id=self.run_id, status=self.status, error=self.error,
                    experiment=self.experiment, events=self.events.copy())

    async def record(self, event: dict) -> None:
        item = {key: event[key] for key in ("profile", "variant", "action", "detail")}
        screenshot = event.get("screenshot")
        if screenshot:
            header, _, encoded = screenshot.partition(",")
            mime = {"data:image/jpeg;base64": "image/jpeg", "data:image/png;base64": "image/png"}.get(header)
            if mime and len(encoded) <= 1_400_000:
                index = len(self.events)
                self.frames[index] = (mime, base64.b64decode(encoded, validate=True))
                item["screenshot"] = f"{self.frame_prefix}/runs/{self.run_id}/frames/{index}"
        self.events.append(item)


def shopper_router(store: JobStore, settings: Settings) -> APIRouter:
    router = APIRouter(prefix=PREFIX)
    runs: dict[str, Run] = {}

    def prepare(job_id: str, rank: int) -> dict:
        job = store.get(job_id)
        if not job or not job.report or job.status != "completed":
            raise HTTPException(404, "Completed audit not found.")
        report = apply_paywall_view(job.report)
        card = next((card for card in report.improvements if card.rank == rank), None)
        if not card:
            raise HTTPException(404, "Finding not found.")
        if card.is_locked:
            raise HTTPException(402, "Unlock this finding to test its offer.")
        try:
            return build_study(report, rank)
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc

    async def execute(run: Run) -> None:
        stage = "CREEM test checkout"
        try:
            checkout = await asyncio.wait_for(get_test_checkout(run.experiment), timeout=75)
            stage = "Boat and Verda shopper sessions"
            await asyncio.wait_for(
                run_pair_sessions({**run.experiment, "checkout_url": checkout}, run.record, settings),
                timeout=600,
            )
            expected = {(p["id"], variant) for p in run.experiment["profiles"] for variant in ("A", "B")}
            finished = {(e["profile"], e["variant"]) for e in run.events if e["action"] in ("leave", "checkout")}
            if expected != finished or any(e["action"] == "error" for e in run.events):
                raise RuntimeError("Incomplete shopper sessions")
            run.status = "completed"
        except Exception as exc:
            log.warning("Experiment %s failed during %s (%s)", run.run_id, stage, type(exc).__name__)
            run.status = "failed"
            run.error = f"{stage} did not finish. You can inspect any recorded steps and retry."
        finally:
            run.task = None

    def find(run_id: str) -> Run:
        if run_id not in runs:
            raise HTTPException(404, "Experiment expired or not found.")
        return runs[run_id]

    @router.get("/runs/{run_id}")
    async def result(run_id: str) -> dict:
        return find(run_id).snapshot()

    @router.get("/runs/{run_id}/frames/{index}")
    async def frame(run_id: str, index: int) -> Response:
        image = find(run_id).frames.get(index)
        if image is None:
            raise HTTPException(404, "Frame not found.")
        return Response(image[1], media_type=image[0], headers={"Cache-Control": "private, max-age=300"})

    @router.get("/runs/{run_id}/human-trial.zip")
    async def export_trial(run_id: str) -> Response:
        run = find(run_id)
        if run.status != "completed":
            raise HTTPException(409, "Finish the shopper experiment before exporting its variants.")
        folder = Path(__file__).parent
        output = io.BytesIO()
        with zipfile.ZipFile(output, mode="w", compression=zipfile.ZIP_DEFLATED) as bundle:
            for source, target in (("human_trial.py", "human_trial.py"), ("HUMAN_TRIAL.md", "RUN.md")):
                bundle.write(folder / source, target)
            public = {key: run.experiment[key] for key in ("product", "variants")}
            bundle.writestr("experiment.json", json.dumps(public, indent=2, ensure_ascii=False))
        return Response(output.getvalue(), media_type="application/zip", headers={
            "Content-Disposition": 'attachment; filename="simplefix-visitor-test.zip"',
            "Cache-Control": "no-store",
        })

    @router.get("/{job_id}/{rank}/preview")
    async def preview(job_id: str, rank: int) -> dict:
        return prepare(job_id, rank)

    @router.post("/{job_id}/{rank}")
    async def start(job_id: str, rank: int) -> dict[str, Any]:
        experiment = prepare(job_id, rank)
        for existing in runs.values():
            if (existing.job_id, existing.rank) == (job_id, rank) and existing.status != "failed":
                return existing.snapshot()
        missing = [name for name, value in [
            ("Boat", settings.boat_api_key), ("Verda", settings.verda_inference_api_key)
        ] if not value.strip()]
        if missing:
            raise HTTPException(503, f"Configure {' and '.join(missing)} credentials to run the shoppers.")
        if sum(r.status == "running" for r in runs.values()) >= MAX_ACTIVE:
            raise HTTPException(429, "Two experiments are running. Try again when one finishes.")
        if len(runs) >= MAX_RETAINED:
            oldest = next(key for key, r in runs.items() if r.status != "running")
            del runs[oldest]
        run = Run(job_id, rank, experiment)
        runs[run.run_id] = run
        run.task = asyncio.create_task(execute(run))
        return run.snapshot()

    return router
