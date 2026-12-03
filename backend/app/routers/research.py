from __future__ import annotations

import asyncio
import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request
from sse_starlette.sse import EventSourceResponse

from app.container import ServiceContainer, get_container
from app.routers.creem import confirmed_checkout
from app.models import (
    BrainQuestionRequest,
    BrainQuestionResponse,
    JobStatusResponse,
    ProgressEvent,
    ResearchStartRequest,
)
from app.services.job_store import apply_paywall_view, to_status_response

router = APIRouter(prefix="/api/research", tags=["research"])


@router.post("/start", response_model=JobStatusResponse)
async def start_research(
    req: ResearchStartRequest,
    container: ServiceContainer = Depends(get_container),
) -> JobStatusResponse:
    job_id = uuid.uuid4().hex[:12]
    job = container.store.create(job_id)
    job.status = "running"

    async def _runner() -> None:
        try:
            report, dossier = await container.orchestrator.run_audit(
                job_id=job_id,
                req=req,
                emit=job.publish,
            )
            job.report = report
            job.dossier_text = dossier
            job.status = "completed"
        except Exception as exc:
            job.status = "failed"
            job.error = str(exc)
        finally:
            await job.finish_streams()

    asyncio.create_task(_runner())
    return to_status_response(job)


@router.get("/{job_id}", response_model=JobStatusResponse)
async def get_research_job(
    job_id: str,
    container: ServiceContainer = Depends(get_container),
) -> JobStatusResponse:
    job = container.store.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Research job not found")
    return to_status_response(job)


@router.get("/{job_id}/stream")
async def stream_research_job(
    job_id: str,
    request: Request,
    container: ServiceContainer = Depends(get_container),
) -> EventSourceResponse:
    job = container.store.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Research job not found")

    queue: asyncio.Queue[ProgressEvent | None] = asyncio.Queue()
    job.subscribers.append(queue)

    async def event_generator():
        try:
            # Replay already-emitted events first
            for ev in list(job.events):
                yield {"event": "progress", "data": ev.model_dump_json()}

            if job.status in ("completed", "failed"):
                yield {
                    "event": job.status,
                    "data": to_status_response(job).model_dump_json(),
                }
                return

            while True:
                if await request.is_disconnected():
                    break
                item = await queue.get()
                if item is None:
                    yield {
                        "event": job.status,
                        "data": to_status_response(job).model_dump_json(),
                    }
                    break
                yield {"event": "progress", "data": item.model_dump_json()}
        finally:
            if queue in job.subscribers:
                job.subscribers.remove(queue)

    return EventSourceResponse(event_generator())


@router.post("/{job_id}/unlock", response_model=JobStatusResponse)
async def unlock_audit(
    job_id: str,
    plan: str = "one_time_audit",
    checkout_id: str | None = None,
    container: ServiceContainer = Depends(get_container),
) -> JobStatusResponse:
    """
    Called after returning from CREEM Checkout success_url (or sandbox verification)
    to unlock cards #2-#5 server-side and, ONLY for €49/mo subscribers (`plan=realtime_tracking`),
    activate Boat.dev 24/7 monitoring & dedicated MeMo Company Brain training.
    """
    job = container.store.get(job_id)
    if not job or not job.report:
        raise HTTPException(status_code=404, detail="Completed research job not found")

    if container.creem_service.is_live:
        if plan == "one_time_audit" and job.report.unlocked:
            return to_status_response(job)
        await confirmed_checkout(container, job, plan, checkout_id)
        return to_status_response(job)
    if plan == "realtime_tracking":
        await container.activate_pro_subscription(job)
    else:
        container.mark_one_time_unlock(job)
    return to_status_response(job)


@router.post("/{job_id}/compile-brain")
async def compile_company_brain(
    job_id: str,
    container: ServiceContainer = Depends(get_container),
) -> dict[str, Any]:
    """
    Compile the SMB research dossier into a Verda GPU MeMo / Doc-to-LoRA Company Brain
    by posting to `VERDA_BRAIN_URL/v1/internalize` when configured.
    STRICT SUBSCRIPTION GATE: Requires active €49/mo Pro Subscription (`monitoring_active == True`).
    """
    job = container.store.get(job_id)
    if not job or not job.report:
        raise HTTPException(status_code=404, detail="Completed research job not found")
    if not job.report.monitoring_active:
        raise HTTPException(
            status_code=402,
            detail=(
                "Dedicated MeMo Company Brain training requires an active €49/mo Pro Subscription via CREEM "
                "(not included in free preview or €29 one-time audit)."
            ),
        )
    if not job.dossier_text:
        raise HTTPException(status_code=400, detail="Research dossier is empty; cannot compile Company Brain")

    return await container.compile_brain_for_job(job, timeout_sec=30.0)


@router.post("/{job_id}/ask", response_model=BrainQuestionResponse)
async def ask_company_brain(
    job_id: str,
    req: BrainQuestionRequest,
    container: ServiceContainer = Depends(get_container),
) -> BrainQuestionResponse:
    job = container.store.get(job_id)
    if not job or not job.report:
        raise HTTPException(status_code=404, detail="Completed research job not found")
    if not job.report.monitoring_active:
        raise HTTPException(
            status_code=402,
            detail=(
                "Dedicated MeMo Company Brain Q&A requires an active €49/mo Pro Subscription via CREEM "
                "(not included in free preview or €29 one-time audit)."
            ),
        )
    return await container.orchestrator.ask_company_brain(
        job_id=job_id,
        question=req.question,
        dossier_text=job.dossier_text,
        citations=job.report.all_citations,
        use_three_turn_memo=req.use_three_turn_memo,
    )


@router.get("/{job_id}/raw-export")
async def export_research_json(
    job_id: str,
    container: ServiceContainer = Depends(get_container),
) -> dict[str, Any]:
    """Convenient JSON export for teammates integrating into another frontend or generating PDFs."""
    job = container.store.get(job_id)
    if not job or not job.report:
        raise HTTPException(status_code=404, detail="Completed research job not found")
    return apply_paywall_view(job.report).model_dump(mode="json")
