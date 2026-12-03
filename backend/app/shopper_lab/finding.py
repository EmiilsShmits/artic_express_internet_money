"""Resolve a displayed recommendation from its report, including access checks."""
import hashlib
from fastapi import HTTPException
from app.models import Citation, ImprovementCard
from app.services.job_store import apply_paywall_view


def alert_ref(alert):
    identity = "\n".join([alert["url"], alert["observed_at"], alert["action"]])
    return "watch-" + hashlib.sha256(identity.encode()).hexdigest()[:24]


def resolve_finding(store, watches, job_id, reference):
    job = store.get(job_id)
    if not job or not job.report or job.status != "completed":
        raise HTTPException(404, "Open a completed report to test a change.")
    report = apply_paywall_view(job.report)
    if reference.isdecimal():
        card = next((c for c in report.improvements if c.rank == int(reference)), None)
        if not card:
            raise HTTPException(404, "This recommendation is no longer available.")
        if card.is_locked:
            raise HTTPException(402, "Unlock this recommendation to test its changes.")
        return report, card

    kind, _, key = reference.partition("-")
    if not report.unlocked and (reference in ("maps", "ad") or kind in ("review", "social")):
        raise HTTPException(402, "Unlock the full plan via CREEM to test this finding.")
    urls, evidence = [], []
    intel = report.engine_telemetry.get("deep_intel") or {}
    try:
        index = int(key) if key.isdecimal() else None
        if kind == "move" and index is not None:
            move = report.competitor_changes[index]
            text, context, urls = move.recommended_action, move.what_changed, move.evidence_urls
        elif kind == "campaign" and index is not None:
            trend = report.marketing_trends[index]
            text, context, urls = trend.concrete_hook_or_campaign, trend.trend_title, trend.evidence_urls
        elif reference == "maps":
            data = intel["google_maps"]
            text, context = data["quick_fix"], data.get("competitor_comparison") or ""
        elif reference == "ad":
            data = intel["paid_ads"]
            text, context = data["recommended_first_ad"], data.get("plain_verdict") or ""
        elif kind == "review" and index is not None:
            data = intel["review_intelligence"]["competitor_weaknesses"][index]
            text, context, urls = data["how_to_win_them"], data["complaint"], [data.get("evidence_url")]
        elif kind == "social" and index is not None:
            data = intel["social_presence"]["channels"][index]
            text, context = data["next_move"], data["observed_activity"]
        elif kind == "watch":
            state = watches.read(job_id) if watches else None
            if not report.monitoring_active or not state or not state["entitled"]:
                raise HTTPException(402, "An active competitor watch is needed to test this update.")
            alert = next(a for a in state["alerts"] if alert_ref(a) == reference)
            text, context = alert["action"], alert["reason"]
            evidence.append(Citation(title=alert["name"], url=alert["url"], snippet=alert["after"], source_type="keenable_fetch"))
        else:
            raise KeyError
        if not isinstance(text,str) or not text.strip():
            raise KeyError
    except (IndexError, KeyError, TypeError, StopIteration, ValueError):
        raise HTTPException(404, "This recommendation is no longer available in the report.") from None
    evidence.extend(c for c in report.all_citations if c.url in urls)
    card = ImprovementCard(id=reference, rank=0, title=text, category=kind, severity="opportunity",
                           short_hook=text, diagnosis=context, citations=evidence, estimated_monthly_impact_label="")
    return report, card
