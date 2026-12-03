from __future__ import annotations

import os
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.container import ServiceContainer
from app.owner_watch.routes import router as owner_watch_router
from app.routers import creem_router, health_router, monitor_router, research_router
from app.shopper_lab.routes import shopper_router
from app.shopper_lab.site_routes import site_router


def _parse_cors_origins() -> tuple[list[str], bool]:
    raw = os.getenv("CORS_ORIGINS", "*").strip()
    if not raw or raw == "*":
        return ["*"], False
    origins = [o.strip() for o in raw.split(",") if o.strip()]
    return origins or ["*"], bool(origins)


def create_app(service_container: Optional[ServiceContainer] = None) -> FastAPI:
    active_container = service_container or ServiceContainer()

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        application.state.container = active_container
        await active_container.owner_watches.start_scheduler()
        try:
            yield
        finally:
            await active_container.owner_watches.stop_scheduler()

    application = FastAPI(
        title="Arctic SMB Deep Research & Business Logic Engine",
        version="0.3.0",
        description=(
            "Multi-agent SMB Deep Research, Competitor Change Intelligence (Keenable + Time Machine), "
            "Verda/Claude Business Logic Synthesizer, MeMo 3-Turn Company Brain, Two-Sided CREEM Engine & Boat.dev Monitor."
        ),
        lifespan=lifespan,
    )
    application.state.container = active_container

    origins, allow_credentials = _parse_cors_origins()
    application.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=allow_credentials,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    for r in (health_router, research_router, creem_router, monitor_router):
        application.include_router(r)
    application.include_router(shopper_router(active_container.store, active_container.settings))
    application.include_router(site_router(active_container.store, active_container.settings, active_container.owner_watches))
    application.include_router(owner_watch_router)

    return application


container = ServiceContainer()
app = create_app(container)

# Backwards-compatible module exports for existing tests and scripts
settings = container.settings
store = container.store
orchestrator = container.orchestrator
creem_service = container.creem_service
boat_service = container.boat_service
