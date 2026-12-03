from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from typing import Any, Literal, Optional

from app.models import FullAuditReport, ImprovementCard, JobStatusResponse, ProgressEvent


@dataclass
class ResearchJob:
    job_id: str
    status: Literal["queued", "running", "completed", "failed"] = "queued"
    progress_pct: int = 0
    current_stage: str = "queued"
    events: list[ProgressEvent] = field(default_factory=list)
    report: Optional[FullAuditReport] = None
    dossier_text: str = ""
    error: Optional[str] = None
    monitor_blueprint: Optional[dict[str, Any]] = None
    monitor_alerts: list[dict[str, Any]] = field(default_factory=list)
    checkout_ids: dict[str, list[str]] = field(default_factory=dict)
    watch_subscription_id: str | None = None
    subscribers: list[asyncio.Queue[Optional[ProgressEvent]]] = field(default_factory=list)

    async def publish(self, event: ProgressEvent) -> None:
        self.events.append(event)
        self.progress_pct = event.progress_pct
        self.current_stage = event.stage
        for q in list(self.subscribers):
            await q.put(event)

    async def finish_streams(self) -> None:
        for q in list(self.subscribers):
            await q.put(None)


class JobStore:
    def __init__(self) -> None:
        self._jobs: dict[str, ResearchJob] = {}
        self.live_billing = None

    def create(self, job_id: str) -> ResearchJob:
        job = ResearchJob(job_id=job_id)
        self._jobs[job_id] = job
        return job

    def get(self, job_id: str) -> Optional[ResearchJob]:
        job = self._jobs.get(job_id)
        if self.live_billing:
            job = self.live_billing.load(job_id, job)
            if job is not None:
                self._jobs[job_id] = job
        return job

    def list_ids(self) -> list[str]:
        return list(self._jobs.keys())


def apply_paywall_view(report: FullAuditReport) -> FullAuditReport:
    """
    REAL server-side paywall enforcement!
    When report.unlocked is False:
      - Card #1 (free teaser) is returned in FULL (diagnosis, competitor proof, math, steps, CREEM/partner offer).
      - Cards #2..N are STRIPPED of diagnosis, steps, math, proof, partner deal, and citations;
        only title, category, severity, short_hook, and estimated_monthly_impact_label remain visible.
      - Competitor change playbooks are capped to 1 preview item until unlocked.
    """
    if report.unlocked:
        unlocked_copy = report.model_copy(deep=True)
        for card in unlocked_copy.improvements:
            card.is_locked = False
        return unlocked_copy

    gated = report.model_copy(deep=True)
    masked_cards: list[ImprovementCard] = []
    for idx, card in enumerate(gated.improvements):
        if idx == 0 or card.is_free_teaser:
            card.is_free_teaser = True
            card.is_locked = False
            masked_cards.append(card)
        else:
            masked_cards.append(
                ImprovementCard(
                    id=card.id,
                    rank=card.rank,
                    title=card.title,
                    category=card.category,
                    severity=card.severity,
                    is_locked=True,
                    is_free_teaser=False,
                    short_hook=card.short_hook,
                    estimated_monthly_impact_label=card.estimated_monthly_impact_label,
                    effort=card.effort,
                    time_to_ship=card.time_to_ship,
                )
            )
    gated.improvements = masked_cards
    # Show 1 teaser Time Machine change + 1 trend preview before unlock
    gated.competitor_changes = gated.competitor_changes[:1]
    gated.marketing_trends = gated.marketing_trends[:1]
    return gated


def to_status_response(job: ResearchJob) -> JobStatusResponse:
    return JobStatusResponse(
        job_id=job.job_id,
        status=job.status,
        progress_pct=job.progress_pct,
        current_stage=job.current_stage,
        events=job.events,
        error=job.error,
        report=apply_paywall_view(job.report) if job.report else None,
    )
