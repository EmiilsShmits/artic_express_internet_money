from __future__ import annotations

from app.routers.creem import router as creem_router
from app.routers.health import router as health_router
from app.routers.monitor import router as monitor_router
from app.routers.research import router as research_router

__all__ = [
    "health_router",
    "research_router",
    "creem_router",
    "monitor_router",
]
