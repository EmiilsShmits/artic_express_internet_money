from __future__ import annotations

import json
import httpx
from typing import Any, Literal, Optional

from fastapi import APIRouter, Body, Depends, Header, HTTPException, Request
from pydantic import BaseModel, Field

from app.container import ServiceContainer, get_container
from app.models import CreemCheckoutRequest, CreemCheckoutResponse

router = APIRouter(prefix="/api/creem", tags=["creem"])


class ProvisionSmbStoreRequest(BaseModel):
    product_name: Optional[str] = Field(default=None, description="Optional override for the SMB starter product name")
    product_description: Optional[str] = Field(default=None, description="Optional override for product description")
    price_eur: Optional[float] = Field(default=None, gt=0, description="Optional EUR price override (e.g. 29 or 49)")
    billing_type: Optional[Literal["onetime", "recurring"]] = Field(
        default=None,
        description="Optional override: 'onetime' or 'recurring' (monthly)",
    )
    customer_email: Optional[str] = Field(default=None, description="Optional test buyer email for checkout preview")
    force_new: bool = Field(
        default=False,
        description="Set true only to force provisioning a brand-new sandbox store instead of returning cached store",
    )


@router.post("/checkout", response_model=CreemCheckoutResponse)
async def create_creem_checkout(
    req: CreemCheckoutRequest,
    container: ServiceContainer = Depends(get_container),
) -> CreemCheckoutResponse:
    job = container.store.get(req.job_id)
    if not job or not job.report:
        raise HTTPException(status_code=404, detail="Completed research job not found")
    result = await container.creem_service.create_checkout(
        job_id=req.job_id,
        plan=req.plan,
        customer_email=req.customer_email,
    )
    if container.creem_service.is_live and result.sandbox_mode:
        raise HTTPException(503, "Checkout is unavailable right now. Please try again shortly.")
    if container.creem_service.is_live:
        product_id = (container.creem_service.sub_product_id if req.plan == "realtime_tracking"
                      else container.creem_service.audit_product_id)
        container.billing_records.bind(job, req.plan, result.checkout_id, product_id)
        return result
    history = job.checkout_ids.setdefault(req.plan, [])
    history.append(result.checkout_id)
    del history[:-8]
    return result


@router.post("/provision-smb-store/{job_id}")
async def provision_smb_creem_store(
    job_id: str,
    req: Optional[ProvisionSmbStoreRequest] = Body(default=None),
    container: ServiceContainer = Depends(get_container),
) -> dict[str, Any]:
    """
    KILLER TWO-SIDED CREEM FEATURE:
    Autonomously opens a brand-new CREEM store for the audited SMB (`POST /v1/sandboxes`),
    creates their #1 recommended starter product/subscription inside THEIR store,
    returns a live working customer checkout URL + their personal `creem.io/claim` takeover link
    and `$10,000 fee-free` Arctic Express pass. Idempotent per `job_id`.
    """
    job = container.store.get(job_id)
    if not job or not job.report:
        raise HTTPException(status_code=404, detail="Completed research job not found")

    opts = req or ProvisionSmbStoreRequest()
    provisioned = await container.creem_service.provision_smb_store(
        job_id=job_id,
        report=job.report,
        product_name=opts.product_name,
        product_description=opts.product_description,
        price_eur=opts.price_eur,
        billing_type=opts.billing_type,
        customer_email=opts.customer_email,
        force_new=opts.force_new,
    )

    # Record non-secret provisioning metadata in report telemetry
    job.report.engine_telemetry["creem_smb_store"] = {
        "store_id": provisioned["store_id"],
        "provisioned_live": provisioned["provisioned_live"],
        "claim_url": provisioned["claim_url"],
        "customer_checkout_url": provisioned["customer_checkout_url"],
        "product_name": provisioned["product"]["name"],
        "price_label": provisioned["product"]["price_label"],
    }
    return provisioned


@router.get("/provision-smb-store/{job_id}")
async def get_provisioned_smb_creem_store(
    job_id: str,
    container: ServiceContainer = Depends(get_container),
) -> dict[str, Any]:
    """Return the cached provisioned CREEM store for an SMB job if already created."""
    job = container.store.get(job_id)
    if not job or not job.report:
        raise HTTPException(status_code=404, detail="Completed research job not found")
    cached = container.creem_service.get_provisioned_smb_store(job_id)
    if not cached:
        return {"job_id": job_id, "provisioned": False}
    return {"provisioned": True, **cached}


@router.post("/webhook")
async def creem_webhook(
    request: Request,
    creem_signature: str = Header(default="", alias="creem-signature"),
    container: ServiceContainer = Depends(get_container),
) -> dict[str, Any]:
    raw_body = await request.body()
    if not container.creem_service.verify_webhook_signature(raw_body, creem_signature):
        raise HTTPException(status_code=401, detail="Invalid CREEM webhook signature")

    try:
        payload = json.loads(raw_body.decode("utf-8") or "{}")
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=400, detail=f"Malformed JSON webhook payload: {exc}")

    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="Webhook payload must be a JSON object")

    event_type = str(payload.get("eventType") or payload.get("event_type") or payload.get("type") or "")
    obj = payload.get("object") or payload.get("data") or {}
    if not isinstance(obj, dict):
        raise HTTPException(400, "Invalid event object.")
    metadata = obj.get("metadata") or payload.get("metadata") or {}
    if not isinstance(metadata, dict):
        raise HTTPException(400, "Invalid event metadata.")
    if container.creem_service.is_live:
        return await _live_event(container, event_type, obj, metadata)
    job_id = str(metadata.get("job_id") or "")
    plan = str(metadata.get("plan") or "one_time_audit")
    if job_id and event_type in ("checkout.completed", "subscription.active", "subscription.paid"):
        job = container.store.get(job_id)
        if job and job.report:
            if plan == "realtime_tracking" or "subscription" in event_type:
                brain_info = await container.activate_pro_subscription(job)
                return {
                    "received": True,
                    "unlocked_job_id": job_id,
                    "monitoring_active": True,
                    "memo_training_status": brain_info.get("memo_training_status", "ready"),
                    "verda_brain_mode": brain_info.get("mode"),
                }
            container.mark_one_time_unlock(job)
            return {
                "received": True,
                "unlocked_job_id": job_id,
                "monitoring_active": job.report.monitoring_active,
            }

    return {"received": True, "event_type": event_type}


def _id(value):
    return value.get("id") if isinstance(value, dict) else value


async def _provider_read(container, resource, params):
    try:
        async with httpx.AsyncClient(timeout=12, trust_env=False) as client:
            response = await client.get(
                f"https://api.creem.io/v1/{resource}", params=params,
                headers={"x-api-key": container.settings.creem_api_key},
            )
            response.raise_for_status()
            data = response.json()
            if not isinstance(data, dict):
                raise ValueError("Invalid response")
            return data
    except (httpx.HTTPError, ValueError):
        raise HTTPException(503, "We couldn't confirm your payment yet. Please check again shortly.") from None


async def _subscription_state(container, binding, sub_id):
    sub = await _provider_read(container, "subscriptions", {"subscription_id": sub_id})
    if sub.get("id") != sub_id or sub.get("mode") != "prod" or _id(sub.get("product")) != binding["product"]:
        raise HTTPException(402, "This subscription could not be matched to your monthly plan.")
    status = sub.get("status")
    if status in {"active", "trialing", "scheduled_cancel"}:
        return True, False
    if status in {"canceled", "expired", "paused", "unpaid", "past_due"}:
        return False, status in {"canceled", "expired"}
    raise HTTPException(402, "Your subscription is still being confirmed.")


def _matches_order(info, binding):
    meta = info.get("metadata") or {}
    order = info.get("order") or {}
    if not isinstance(meta, dict) or not isinstance(order, dict):
        return False
    amount = order.get("amount_paid", order.get("amount"))
    return (info.get("id") == binding["id"] and info.get("mode") == "prod"
            and info.get("status") == "completed" and order.get("mode", "prod") == "prod"
            and order.get("status") == "paid" and order.get("currency") == "EUR"
            and type(amount) in (int, float) and amount > 0
            and _id(order.get("product")) == binding["product"]
            and _id(info.get("product", binding["product"])) == binding["product"]
            and meta.get("job_id", binding["job"]) == binding["job"]
            and meta.get("plan", binding["plan"]) == binding["plan"])


async def _apply_checkout(container, binding, info):
    if not _matches_order(info, binding):
        return False
    if binding["plan"] == "one_time_audit":
        return container.billing_records.payment(binding)
    sub_id = _id(info.get("subscription"))
    if not isinstance(sub_id, str) or not sub_id.startswith("sub_"):
        return False
    if binding["subscription"] and binding["subscription"] != sub_id:
        return False
    # Check today's subscription, even for an old, correctly paid checkout.
    active, terminal = await _subscription_state(container, binding, sub_id)
    return container.billing_records.payment(binding, sub_id, active=active, terminal=terminal)


async def _paid_benefits(container, binding):
    job = container.store.get(binding["job"])
    if not job or not job.report:
        return {"unlocked_job_id": binding["job"], "monitoring_active": False}
    if binding["plan"] == "realtime_tracking" and job.report.monitoring_active:
        if container.billing_records.claim_pro_setup(job.job_id):
            await container.activate_pro_subscription(job)
            container.billing_records.finish_pro_setup(job)
        job = container.store.get(job.job_id)
        if not job or not job.report:
            return {"unlocked_job_id": binding["job"], "monitoring_active": False}
    elif binding["plan"] == "one_time_audit":
        container.mark_one_time_unlock(job)
    return {"unlocked_job_id": job.job_id, "monitoring_active": job.report.monitoring_active,
            "memo_training_status": job.report.engine_telemetry.get("memo_training_status"),
            "verda_brain_mode": job.report.engine_telemetry.get("verda_brain_mode")}


async def _live_event(container, event_type, obj, meta):
    received = {"received": True, "event_type": event_type}
    if obj.get("mode") != "prod" or not isinstance(obj.get("id"), str):
        return received
    if event_type == "checkout.completed":
        binding = container.billing_records.checkout(obj.get("id"))
        if binding and await _apply_checkout(container, binding, obj):
            received.update(await _paid_benefits(container, binding))
        return received
    revocations = {"subscription.canceled", "subscription.expired", "subscription.paused", "subscription.unpaid"}
    activations = {"subscription.active", "subscription.paid", "subscription.update", "subscription.scheduled_cancel"}
    if event_type not in revocations | activations:
        return received
    sub_id = obj.get("id")
    binding = container.billing_records.subscription(sub_id)
    if (not binding or binding["plan"] != "realtime_tracking" or not isinstance(sub_id, str)
            or meta.get("job_id", binding["job"]) != binding["job"]
            or meta.get("plan", binding["plan"]) != binding["plan"]
            or _id(obj.get("product", binding["product"])) != binding["product"]):
        return received
    if event_type in {"subscription.canceled", "subscription.expired"}:
        active, terminal = False, True
    else:
        # Pause/resume and renewal events may arrive out of order.
        active, terminal = await _subscription_state(container, binding, sub_id)
    if container.billing_records.payment(binding, sub_id, active=active, terminal=terminal):
        received.update(await _paid_benefits(container, binding))
    return received


async def confirmed_checkout(container: ServiceContainer, job, plan: str, checkout_id: str | None):
    selected = checkout_id or container.billing_records.latest(job.job_id, plan)
    binding = container.billing_records.checkout(selected)
    if not binding or binding["job"] != job.job_id or binding["plan"] != plan:
        raise HTTPException(402, "Please complete checkout for this report first.")
    info = await _provider_read(container, "checkouts", {"checkout_id": selected})
    if not await _apply_checkout(container, binding, info):
        raise HTTPException(402, "This checkout has no current paid access to the requested plan.")
    await _paid_benefits(container, binding)
