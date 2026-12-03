from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.shopper_lab.finding import alert_ref
from app.container import ServiceContainer, get_container

router = APIRouter(prefix="/api/owner-watch", tags=["competitor watch"])


class WatchPreferences(BaseModel):
    competitor_urls: list[str] = Field(min_length=1, max_length=5)
    preferences: str = Field(default="", max_length=800)
    enabled: bool


def _state(container: ServiceContainer, job_id: str):
    watch = container.owner_watches.read(job_id)
    job = container.store.get(job_id)
    if job and job.report:
        business = job.report.profile.business_name
        available = [{"name": c.name, "url": c.website_url} for c in job.report.competitors
                     if c.website_url.startswith(("https://", "http://"))]
        entitled = job.report.monitoring_active
    elif watch:
        business = watch["business"]
        available = watch["available"]
        entitled = watch["entitled"]
    else:
        raise HTTPException(404, "This report could not be found. Open your saved watch link or start a new business check.")
    if watch and not watch["entitled"]:
        entitled = False
    unique = {item["url"]: item for item in available}
    return job, business, list(unique.values()), entitled, watch


def _view(available, subscribed, watch):
    if watch:
        fields = ("targets", "preferences", "enabled", "status", "last_checked_at", "next_check_at", "message")
        public = {key: watch.get(key) for key in fields}
        public["error"] = watch["message"] if watch["status"] == "error" else None
        public["alerts"] = [{**a, "at": a["observed_at"], "fix_ref": alert_ref(a)} for a in watch["alerts"]]
    else:
        public = None
    return {"available": available, "subscribed": subscribed, "watch": public}


@router.get("/{job_id}")
async def read_watch(job_id: str, container: ServiceContainer = Depends(get_container)):
    _, _, options, active, watch = _state(container, job_id)
    return _view(options, active, watch)


@router.put("/{job_id}")
async def save_watch(job_id: str, req: WatchPreferences, container: ServiceContainer = Depends(get_container)):
    job, business, options, active, old = _state(container, job_id)
    if not active:
        raise HTTPException(402, "Your monthly plan includes competitor tracking. Activate it to start your watch.")
    by_url = {item["url"]: item for item in options}
    if any(url not in by_url for url in req.competitor_urls):
        raise HTTPException(422, "Choose competitors from your business report.")
    targets = [by_url[url] for url in dict.fromkeys(req.competitor_urls)]
    subscription_id = job.watch_subscription_id if job else None
    if req.enabled and container.creem_service.is_live and not (subscription_id or old):
        raise HTTPException(402, "Your payment hasn't been confirmed yet. Return to your report and check your payment.")
    try:
        watch = container.owner_watches.save(job_id, business, targets, req.preferences.strip(),
                                            req.enabled, available=options, subscription_id=subscription_id)
    except PermissionError as exc:
        raise HTTPException(402, "An active monthly plan is needed to start this watch.") from exc
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    return _view(options, active, watch)


@router.post("/{job_id}/check")
async def check_now(job_id: str, container: ServiceContainer = Depends(get_container)):
    _, _, options, active, current = _state(container, job_id)
    if not active:
        raise HTTPException(402, "Activate your monthly plan to check competitors.")
    if not current or not current["enabled"]:
        raise HTTPException(409, "Start your watch before checking for changes.")
    try:
        watch = await container.owner_watches.check(job_id)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
    return _view(options, active, watch)
