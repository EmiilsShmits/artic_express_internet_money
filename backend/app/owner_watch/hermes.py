"""Summarize a batch of page changes inside one disposable, tool-free Hermes runtime."""
from __future__ import annotations

import asyncio
import json
import re
import uuid
from pathlib import Path

import httpx

from app.config import Settings

# Official Nous Research v0.23.6 multi-architecture release image.
IMAGE = "nousresearch/hermes-agent@sha256:0baca7f8fc79c3cac0b06d3537e8d2e98b5ee1283f2d7d73a763d42cabfa579b"
BOAT = "https://boat.dev/api/v1/"
WORKER = Path(__file__).with_name("hermes_worker.py")
WORKER_PATH = "/tmp/simplefix-watch.py"


class WatchRuntimeError(RuntimeError):
    """Safe message for a failed monitor check."""


def _parse(stdout: str, size: int) -> list[dict]:
    try:
        last = next(line for line in reversed(stdout.splitlines()) if line.startswith("WATCH_RESULT "))
        raw = json.loads(last.removeprefix("WATCH_RESULT ")).strip()
        if raw.startswith("```") and raw.endswith("```"):
            raw = raw.split("\n", 1)[1].rsplit("```", 1)[0]
        items = json.loads(raw)
        if not isinstance(items, list) or len(items) > size:
            raise ValueError()
        result = []
        seen = set()
        for item in items:
            index = item["index"]
            if type(index) is not int or not 0 <= index < size or index in seen:
                raise ValueError()
            reason, action = item["reason"].strip(), item["action"].strip()
            if not (reason and action) or max(len(reason), len(action)) > 1200:
                raise ValueError()
            result.append(dict(index=index, reason=reason, action=action))
            seen.add(index)
        return result
    except (TypeError, AttributeError, KeyError, IndexError, StopIteration, ValueError):
        raise WatchRuntimeError("The watch could not read the summary. Please try again.") from None


async def _run(client, machine, command, timeout, **fields):
    response = await client.post(f"sandboxes/{machine}/commands",
                                 json={"command": command, "timeoutSeconds": timeout, **fields},
                                 timeout=timeout+30)
    response.raise_for_status()
    data = response.json()
    if data.get("exitCode") != 0 or data.get("stdoutTruncated"):
        raise WatchRuntimeError("The watch could not finish its private review.")
    return data.get("stdout", "")


async def summarize(settings: Settings, preferences: str, changes: list[dict]) -> list[dict]:
    if not changes:
        return []
    if not settings.boat_api_key or not settings.verda_inference_api_key:
        raise WatchRuntimeError("Competitor monitoring is temporarily unavailable.")
    payload = {"preferences": preferences[:4000], "changes": [
        {"index": i, "name": row["name"][:180], "url": row["url"][:1500],
         "before": row["before"][:4500], "after": row["after"][:4500]}
        for i, row in enumerate(changes)
    ]}
    async with httpx.AsyncClient(base_url=BOAT, headers={"Authorization": f"Bearer {settings.boat_api_key}"},
                                 timeout=35) as client:
        create_key = uuid.uuid4().hex
        for attempt in range(2):
            try:
                resp = await client.post("sandboxes", headers={"Idempotency-Key": create_key},
                                         json={"noEnv": True, "ttlSeconds": 900,
                                               "labels": {"purpose": "simplefix-owner-watch"}})
                resp.raise_for_status()
                break
            except httpx.TransportError:
                if attempt:
                    raise
        machine = resp.json().get("sandbox", {}).get("id", "")
        if not re.fullmatch(r"bx_[A-Za-z0-9]+", machine):
            raise WatchRuntimeError("The watch could not open a private workspace.")
        try:
            for attempt in range(18):
                uploaded = await client.put(f"sandboxes/{machine}/files",
                                            json={"path": WORKER_PATH, "content": WORKER.read_text()})
                if uploaded.status_code != 409 or attempt == 17:
                    uploaded.raise_for_status()
                    break
                await asyncio.sleep(2)
            await _run(client, machine, f"docker pull -q {IMAGE}", 300)
            # Only the inference key enters the VM, after installation. None of it is in the prompt.
            command = ("docker run --rm -i --cap-drop=ALL --security-opt=no-new-privileges "
                       "-e VERDA_INFERENCE_API_KEY -e WATCH_MODEL -e PYTHONPATH=/opt/hermes "
                       f"-v {WORKER_PATH}:/tmp/watch.py:ro --entrypoint /opt/hermes/.venv/bin/python "
                       f"{IMAGE} /tmp/watch.py")
            out = await _run(client, machine, command, 180,
                             stdin=json.dumps(payload, ensure_ascii=False),
                             env={"VERDA_INFERENCE_API_KEY": settings.verda_inference_api_key,
                                  "WATCH_MODEL": settings.verda_fast_model})
            return _parse(out, len(changes))
        finally:
            response = await client.delete(f"sandboxes/{machine}", headers={"X-Ascii-Confirm-Delete": machine})
            if response.status_code != 404:
                response.raise_for_status()
