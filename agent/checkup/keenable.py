"""Keenable: web search and page reading. The only way this process looks at the web."""
import asyncio
import os

import httpx

from . import settings

BASE = "https://api.keenable.ai"
_gate = asyncio.Semaphore(settings.KEENABLE_IN_FLIGHT)
_client: httpx.AsyncClient | None = None


def _http() -> httpx.AsyncClient:
    global _client
    if _client is None:
        _client = httpx.AsyncClient(timeout=30)
    return _client


async def _post(kind: str, body: dict, timeout: float) -> dict:
    key = os.environ.get("KEENABLE_API_KEY")
    url = f"{BASE}/v1/{kind}" if key else f"{BASE}/v1/{kind}/public"
    headers = {"X-API-Key": key} if key else {"X-Keenable-Title": "checkup-agent"}
    async with _gate:
        for attempt in range(3):
            response = await _http().post(url, json=body, headers=headers, timeout=timeout)
            if response.status_code in (429, 500, 502, 503) and attempt < 2:
                await asyncio.sleep(1.5 * (attempt + 1))
                continue
            if response.status_code >= 400:
                raise RuntimeError(f"Keenable {kind} failed with HTTP {response.status_code}: {response.text[:200]}")
            return response.json()
    raise RuntimeError(f"Keenable {kind} failed")


async def search(query: str, site: str = "", max_results: int = 8) -> list[dict]:
    body = {"query": query, "max_results": max_results}
    if site:
        body["site"] = site
    data = await _post("search", body, 20)
    return [
        {
            "url": item["url"],
            "title": item.get("title") or "",
            "snippet": (item.get("snippet") or item.get("description") or "")[:500],
            "published": str(item.get("published_at") or item.get("publishedAt") or item.get("published") or "")[:10],
        }
        for item in data.get("results") or []
        if item.get("url")
    ]


async def fetch(url: str, live: bool) -> dict:
    """The page's own text. `live` reads it now; otherwise Keenable's stored copy."""
    body: dict = {"urls": [url]}
    if live:
        body["retrieval"] = {"max_age_hours": 0}
    data = await _post("fetch", body, 10 if live else 20)
    page = (data.get("results") or [None])[0]
    if not page:
        raise RuntimeError("Keenable returned nothing")
    if page.get("error"):
        raise RuntimeError(f"Keenable could not read the page: {str(page['error'])[:200]}")
    return {"url": page.get("url") or url, "title": page.get("title") or "", "content": (page.get("content") or "").strip()}
