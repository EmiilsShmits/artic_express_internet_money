from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends

from app.container import ServiceContainer, get_container

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
async def health(container: ServiceContainer = Depends(get_container)) -> dict[str, Any]:
    s = container.settings
    return {
        "status": "ok",
        "keenable_mode": "keyed" if s.keenable_api_key else "keyless_public",
        "llm_providers": container.orchestrator.llm.active_providers,
        "creem_mode": "configured" if s.creem_api_key else "auto_keyless_sandbox",
        "creem_provisioned_smb_stores": len(container.creem_service.provisioned_store_ids),
        "boat_configured": bool(s.boat_api_key),
        "boat_provisioned_vms": len(container.boat_service.provisioned_vm_ids),
        "verda_brain_configured": bool(s.verda_brain_url.strip()),
        "jobs_count": len(container.store.list_ids()),
    }
