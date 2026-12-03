from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Literal, Optional

from fastapi import APIRouter, Body, Depends, HTTPException
from pydantic import BaseModel, Field

from app.container import ServiceContainer, get_container
from app.services.boat_monitor import (
    build_boat_monitor_blueprint,
    build_simulated_monitor_alert,
)

router = APIRouter(prefix="/api/monitor", tags=["monitor"])


class SimulateMonitorAlertRequest(BaseModel):
    competitor_name: Optional[str] = Field(default=None, description="Optional competitor name override")
    verdict: Optional[Literal["COPY", "AVOID", "WATCH"]] = Field(
        default="COPY",
        description="Simulated Verda kimi-k3-1-pro classification verdict",
    )
    what_changed: Optional[str] = Field(default=None, description="Optional custom competitor change description")


class ProvisionBoatVmRequest(BaseModel):
    ttl_seconds: int = Field(default=3600, ge=300, le=86400, description="Auto-stop TTL in seconds (default 3600)")
    deploy_watcher: bool = Field(default=True, description="Upload watcher.py & run initial baseline once ready")
    force_new: bool = Field(default=False, description="Force creating a new VM instead of returning cached VM")


@router.get("/boat/status")
async def get_boat_api_status(
    container: ServiceContainer = Depends(get_container),
) -> dict[str, Any]:
    """Read-only Boat.dev REST API v1 auth, limits & sandbox list check."""
    return await container.boat_service.check_status()


@router.get("/{job_id}")
async def get_monitor_blueprint(
    job_id: str,
    container: ServiceContainer = Depends(get_container),
) -> dict[str, Any]:
    job = container.store.get(job_id)
    if not job or not job.report:
        raise HTTPException(status_code=404, detail="Research job not found")
    if not job.monitor_blueprint:
        job.monitor_blueprint = build_boat_monitor_blueprint(job.report, container.settings)
    return {
        "monitoring_active": job.report.monitoring_active,
        "blueprint": job.monitor_blueprint,
        "alerts": job.monitor_alerts,
        "provisioned_vm": container.boat_service.get_cached_vm(job_id),
    }


@router.post("/{job_id}/provision-vm")
async def provision_boat_monitor_vm(
    job_id: str,
    req: Optional[ProvisionBoatVmRequest] = Body(default=None),
    container: ServiceContainer = Depends(get_container),
) -> dict[str, Any]:
    """
    Launch a live persistent Boat.dev Ubuntu VM (`POST https://boat.dev/api/v1/sandboxes`)
    with native `Idempotency-Key` + `ttlSeconds` and deploy the smart watcher script.
    STRICT SUBSCRIPTION GATE: Requires active €49/mo Pro Subscription (`monitoring_active == True`).
    """
    job = container.store.get(job_id)
    if not job or not job.report:
        raise HTTPException(status_code=404, detail="Completed research job not found")
    if not job.report.monitoring_active:
        raise HTTPException(
            status_code=402,
            detail=(
                "Launching a live 24/7 Boat.dev competitor tracking VM requires an active €49/mo "
                "Pro Subscription via CREEM."
            ),
        )

    if not job.monitor_blueprint:
        job.monitor_blueprint = build_boat_monitor_blueprint(job.report, container.settings)

    opts = req or ProvisionBoatVmRequest()
    result = await container.boat_service.provision_monitor_vm(
        job_id=job_id,
        report=job.report,
        watcher_script=str(job.monitor_blueprint.get("watcher_script") or ""),
        ttl_seconds=opts.ttl_seconds,
        deploy_watcher=opts.deploy_watcher,
        force_new=opts.force_new,
    )

    job.report.engine_telemetry["boat_vm"] = {
        "sandbox_id": result.get("sandbox_id"),
        "status": result.get("status"),
        "provisioned_live": result.get("provisioned_live"),
        "dashboard_url": result.get("dashboard_url"),
    }
    return result


@router.post("/{job_id}/stop-vm")
async def stop_boat_monitor_vm(
    job_id: str,
    container: ServiceContainer = Depends(get_container),
) -> dict[str, Any]:
    """Safely stop the job's Boat.dev VM via POST /api/v1/sandboxes/{id}/stop to stop billing."""
    job = container.store.get(job_id)
    if not job or not job.report:
        raise HTTPException(status_code=404, detail="Research job not found")
    return await container.boat_service.stop_monitor_vm(job_id)


@router.post("/{job_id}/alert")
async def receive_monitor_alert(
    job_id: str,
    payload: dict[str, Any],
    container: ServiceContainer = Depends(get_container),
) -> dict[str, Any]:
    job = container.store.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Research job not found")
    alert = dict(payload)
    alert.setdefault("received_at", datetime.now(timezone.utc).isoformat())
    job.monitor_alerts.insert(0, alert)
    if len(job.monitor_alerts) > 50:
        del job.monitor_alerts[50:]
    return {"received": True, "alerts_count": len(job.monitor_alerts)}


@router.post("/{job_id}/simulate-alert")
async def simulate_monitor_alert(
    job_id: str,
    req: Optional[SimulateMonitorAlertRequest] = Body(default=None),
    container: ServiceContainer = Depends(get_container),
) -> dict[str, Any]:
    """
    Trigger a live real-time competitor change alert (COPY vs AVOID) for the 90-second stage demo,
    grounded in the audited job's actual discovered competitors.
    """
    job = container.store.get(job_id)
    if not job or not job.report:
        raise HTTPException(status_code=404, detail="Completed research job not found")

    if not job.monitor_blueprint:
        job.monitor_blueprint = build_boat_monitor_blueprint(job.report, container.settings)

    opts = req or SimulateMonitorAlertRequest()
    alert = build_simulated_monitor_alert(
        report=job.report,
        competitor_name=opts.competitor_name,
        verdict=opts.verdict,
        what_changed=opts.what_changed,
    )
    job.monitor_alerts.insert(0, alert)
    if len(job.monitor_alerts) > 50:
        del job.monitor_alerts[50:]

    return {
        "received": True,
        "alert": alert,
        "alerts_count": len(job.monitor_alerts),
        "monitoring_active": job.report.monitoring_active,
    }
