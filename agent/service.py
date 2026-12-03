"""
THE AGENT PROCESS. A small HTTP service around the ADK agent team. Listens on 127.0.0.1 only:
the web process is its one client (src/lib/agents/adk.ts). It never serves the public and holds no report data.

  POST /v1/runs                 {"id"?, "url", "instagram"?}  -> 202 {"id"}     starts a check-up
  GET  /v1/runs/{id}/events     ?after=N -> one JSON event per line, as they happen, until the run is over
                                  {"type":"progress","key":"social","label":"..."}   {"type":"progress","key":"social","done":true}
                                  {"type":"finding","key":"social","id":"social.f1","title":"..."}
                                  {"type":"done","result":{business, sections},"stats":{...}}     {"type":"failed","error":"..."}
  GET  /v1/runs/{id}            status, and the result once it is done
  GET  /v1/health               what is connected (names only, never key values)

Start:  .venv/bin/python service.py        (port: AGENT_PORT, default 8700)
"""
import asyncio
import json
import logging
import os
import re
import time
import uuid

import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from checkup import settings
from checkup.engine import execute
from checkup.run import RUNS, Run

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s", datefmt="%H:%M:%S")
logging.getLogger("LiteLLM").setLevel(logging.WARNING)
app = FastAPI(title="Check-up agent service", version="1")
KEEP_SECONDS = 30 * 60
_tasks: set[asyncio.Task] = set()


class StartRun(BaseModel):
    url: str
    id: str | None = None
    instagram: str | None = None


@app.post("/v1/runs", status_code=202)
async def start_run(body: StartRun) -> dict:
    if not re.match(r"^https?://[^\s/]+\.[^\s/]+", body.url):
        raise HTTPException(400, "url must be a full web address")
    for run_id, old in list(RUNS.items()):
        if time.time() - old.started > KEEP_SECONDS:
            del RUNS[run_id]
    run_id = body.id or uuid.uuid4().hex
    if run_id in RUNS and RUNS[run_id].status == "running":
        return {"id": run_id}  # asked twice (a retry): the run that is already going is the answer
    instagram = (body.instagram or "").strip().lstrip("@")
    run = Run(id=run_id, url=body.url, instagram=instagram if re.fullmatch(r"[A-Za-z0-9._]{1,30}", instagram) else "")
    RUNS[run_id] = run
    task = asyncio.create_task(execute(run))
    _tasks.add(task)
    task.add_done_callback(_tasks.discard)
    return {"id": run_id}


@app.get("/v1/runs/{run_id}/events")
async def events(run_id: str, after: int = 0) -> StreamingResponse:
    run = RUNS.get(run_id)
    if not run:
        raise HTTPException(404, "no such run")

    async def lines():
        async for event in run.stream(max(0, after)):
            yield json.dumps(event, ensure_ascii=False) + "\n"

    return StreamingResponse(lines(), media_type="application/x-ndjson")


@app.get("/v1/runs/{run_id}")
async def get_run(run_id: str) -> dict:
    run = RUNS.get(run_id)
    if not run:
        raise HTTPException(404, "no such run")
    return {"id": run.id, "status": run.status, "seconds": round(run.seconds()), "findings": len(run.findings),
            "error": run.error, "result": run.result}


@app.get("/v1/health")
async def health() -> dict:
    return {
        "ok": True,
        "engine": "google-adk",
        "fastModel": settings.FAST_MODEL if os.environ.get("VERDA_INFERENCE_API_KEY") else "(no Verda key: uses the final model)",
        "finalModel": settings.FINAL_MODEL if os.environ.get("ANTHROPIC_API_KEY") else "(no Anthropic key: uses the fast model)",
        "keenable": "key" if os.environ.get("KEENABLE_API_KEY") else "keyless",
        "running": sum(1 for run in RUNS.values() if run.status == "running"),
    }


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=settings.PORT, log_level="warning")
