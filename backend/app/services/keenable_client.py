from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timedelta, timezone
from typing import Any, Iterable, Optional
from urllib.parse import urlparse

import httpx

from app.config import Settings
from app.models import Citation

try:
    from keenable import AsyncKeenable, KeenableRateLimitError  # type: ignore
except Exception:  # pragma: no cover
    AsyncKeenable = None  # type: ignore
    KeenableRateLimitError = Exception  # type: ignore

logger = logging.getLogger(__name__)


def _clean_domain(raw: str) -> str:
    s = raw.strip().lower()
    if not s:
        return ""
    if "://" in s:
        s = urlparse(s).netloc.lower()
    s = s.split("/")[0].split(":")[0]
    return s[4:] if s.startswith("www.") else s


def _canonical_url_key(raw: str) -> str:
    parsed = urlparse(raw.strip())
    host = parsed.netloc.lower()
    if host.startswith("www."):
        host = host[4:]
    path = parsed.path.rstrip("/")
    return f"{host}{path}"


class KeenableResearchClient:
    """
    Native async wrapper over keenable==0.5.0:
      - AsyncKeenable Search (with objective, site, exclude_domains, query_time Time Machine)
      - AsyncKeenable Fetch (rendered Markdown + SPA links extraction)
      - Parallel Time Machine past-vs-present comparison with clean timeouts & rate-limit resilience
    """

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.api_key = settings.keenable_api_key.strip()
        self._sdk = None
        if AsyncKeenable is not None:
            self._sdk = AsyncKeenable(api_key=self.api_key or None, timeout=16.0, max_retries=1)

    def _headers(self) -> dict[str, str]:
        headers = {"Content-Type": "application/json", "User-Agent": "arctic-smb-research/1.0"}
        if self.api_key:
            headers["X-API-Key"] = self.api_key
            headers["Authorization"] = f"Bearer {self.api_key}"
        return headers

    async def search(
        self,
        query: str,
        max_results: int = 6,
        source_type: str = "keenable_search",
        *,
        objective: Optional[str] = None,
        site: Optional[str] = None,
        exclude_domains: Optional[Iterable[str]] = None,
        query_time: Optional[str] = None,
        timeout_sec: float = 15.0,
    ) -> tuple[list[Citation], str]:
        """Run native AsyncKeenable Search with bounded timeout and 429 retry."""
        if self._sdk is None or not query.strip():
            return [], ""

        kwargs: dict[str, Any] = {"max_results": max_results}
        if objective:
            kwargs["objective"] = objective[:400]
        if site:
            clean_site = _clean_domain(site)
            if clean_site:
                kwargs["site"] = clean_site
        if exclude_domains:
            cleaned = [d for d in dict.fromkeys(_clean_domain(x) for x in exclude_domains) if d][:20]
            if cleaned:
                kwargs["exclude_domains"] = cleaned
        if query_time:
            kwargs["query_time"] = query_time

        for attempt in range(2):
            try:
                res = await asyncio.wait_for(self._sdk.search(query, **kwargs), timeout=timeout_sec)
                citations = [
                    Citation(
                        title=str(item.title or item.url)[:160],
                        url=str(item.url),
                        snippet=str(item.snippet or getattr(item, "description", "") or "")[:400],
                        source_type=source_type,
                    )
                    for item in (res.results or [])
                    if item.url
                ]
                context = ""
                if hasattr(res, "to_context"):
                    try:
                        context = str(res.to_context())
                    except Exception:
                        context = ""
                if not context:
                    context = "\n".join(f"- [{c.title}]({c.url}): {c.snippet}" for c in citations)
                return citations, context
            except KeenableRateLimitError:
                if attempt == 0:
                    await asyncio.sleep(0.9)
                    continue
                logger.warning("Keenable search rate-limited; continuing with partial results.")
                return [], ""
            except Exception as exc:
                # If exclude_domains or objective caused an invalid request on an edge case, retry bare once
                if attempt == 0 and ("exclude_domains" in kwargs or "objective" in kwargs) and "400" in str(exc):
                    kwargs.pop("exclude_domains", None)
                    kwargs.pop("objective", None)
                    continue
                logger.warning("Keenable search failed (%s).", type(exc).__name__)
                return [], ""

        return [], ""

    async def fetch_pages(
        self,
        urls: list[str],
        max_chars: int = 9000,
        include_links: int = 35,
        timeout_sec: float = 18.0,
        prompt: Optional[str] = None,
    ) -> dict[str, dict[str, Any]]:
        """
        Batch-fetch rendered clean Markdown + links via native AsyncKeenable Fetch.
        Supports Keenable's `prompt` extraction parameter for high-signal pricing/offer extraction.
        Returns a mapping keyed by requested/returned URL with {title, content, links}.
        """
        clean_urls = [u for u in dict.fromkeys(urls) if u.startswith(("http://", "https://"))][:10]
        if not clean_urls or self._sdk is None:
            return {}

        pages: dict[str, dict[str, Any]] = {}
        by_canonical: dict[str, dict[str, Any]] = {}

        for attempt in range(2):
            try:
                fetch_kwargs: dict[str, Any] = {"max_chars": max_chars}
                if include_links > 0 and not prompt:
                    fetch_kwargs["links"] = include_links
                if prompt:
                    fetch_kwargs["prompt"] = prompt[:400]
                res = await asyncio.wait_for(
                    self._sdk.fetch(clean_urls, **fetch_kwargs),
                    timeout=timeout_sec,
                )
                for item in res.results or []:
                    if item.error:
                        continue
                    content = str(item.content or "")[:max_chars]
                    raw_links = item.links if isinstance(getattr(item, "links", None), list) else []
                    if item.url and (content or raw_links):
                        entry: dict[str, Any] = {
                            "url": str(item.url),
                            "title": str(item.title or item.url)[:160],
                            "content": content,
                            "links": raw_links[:include_links],
                        }
                        pages[str(item.url)] = entry
                        by_canonical[_canonical_url_key(str(item.url))] = entry
                break
            except KeenableRateLimitError:
                if attempt == 0:
                    await asyncio.sleep(0.9)
                    continue
                logger.warning("Keenable fetch rate-limited; continuing.")
                break
            except Exception as exc:
                logger.warning("Keenable fetch failed (%s).", type(exc).__name__)
                break

        # Ensure every requested URL that matched canonically (e.g. trailing slash or www redirect) resolves directly
        for req_url in clean_urls:
            if req_url not in pages:
                canon = _canonical_url_key(req_url)
                if canon in by_canonical:
                    pages[req_url] = by_canonical[canon]

        return pages

    async def time_machine_versions(
        self,
        url: str,
        domain: str,
        competitor_name: str,
        months_back: int = 8,
    ) -> dict[str, Any]:
        """
        Compare a competitor's historical web state vs current web state using:
          1. Parallel Keenable Search with `query_time` (Time Machine rewind) vs current state
          2. Direct `/v1/time-machine/fetch` REST fallback when keyed
          3. Multilingual temporal change + outcome search fallback
        """
        as_of_dt = datetime.now(timezone.utc) - timedelta(days=30 * months_back)
        as_of_iso = as_of_dt.strftime("%Y-%m-%dT00:00:00Z")

        # Run historical rewind (query_time) and current snapshot in parallel for speed!
        past_query = (
            f"site:{domain} pricing OR hinnasto OR products OR tuotteet OR services "
            f"OR palvelut OR checkout OR verkkokauppa OR subscription OR tilaus"
        )
        now_query = (
            f'"{competitor_name}" OR site:{domain} pricing OR hinnasto OR subscription '
            f'OR tilaus OR reviews OR arvostelut OR launch OR uusi'
        )
        (past_cits, past_ctx), (now_cits, now_ctx) = await asyncio.gather(
            self.search(
                past_query,
                max_results=4,
                source_type="time_machine",
                query_time=as_of_iso,
                timeout_sec=13.0,
            ),
            self.search(
                now_query,
                max_results=4,
                source_type="time_machine",
                timeout_sec=13.0,
            ),
        )

        if past_ctx:
            return {
                "mode": "keenable_query_time_native",
                "as_of": as_of_iso,
                "historical_content": (
                    f"HISTORICAL SNAPSHOT (as_of={as_of_iso[:10]}):\n{past_ctx}\n\n"
                    f"CURRENT STATE & OUTCOMES:\n{now_ctx}"
                ),
                "citations": past_cits + now_cits,
            }

        # Fallback 2: direct Time Machine REST if keyed
        if self.api_key:
            try:
                async with httpx.AsyncClient(timeout=12.0, headers=self._headers()) as client:
                    hist_resp = await client.post(
                        "https://api.keenable.ai/v1/time-machine/fetch",
                        json={"urls": [url], "as_of": as_of_iso},
                    )
                    if hist_resp.status_code == 200:
                        results = hist_resp.json().get("results") or []
                        if results and not results[0].get("error"):
                            hist_content = str(results[0].get("content") or "")[:6000]
                            return {
                                "mode": "keenable_time_machine_rest",
                                "as_of": as_of_iso,
                                "historical_content": (
                                    f"HISTORICAL FETCH (as_of={as_of_iso[:10]}):\n{hist_content}\n\n"
                                    f"CURRENT SIGNALS:\n{now_ctx}"
                                ),
                                "citations": [
                                    Citation(
                                        title=f"{competitor_name} (Time Machine {as_of_iso[:10]})",
                                        url=url,
                                        snippet=hist_content[:260],
                                        source_type="time_machine",
                                    ),
                                    *now_cits,
                                ],
                            }
            except Exception:
                pass

        # Fallback 3: Multilingual temporal change + outcome search
        q_changes = (
            f'"{competitor_name}" OR site:{domain} '
            f'(new pricing OR launched OR redesign OR subscription OR "online store" '
            f'OR verkkokauppa OR kestotilaus OR uudistus OR hinnasto)'
        )
        q_outcomes = f'"{competitor_name}" (reviews OR arvostelut OR growth OR kasvu OR Trustpilot OR complaints)'
        (c1, ctx1), (c2, ctx2) = await asyncio.gather(
            self.search(q_changes, max_results=4, source_type="time_machine", timeout_sec=12.0),
            self.search(q_outcomes, max_results=4, source_type="time_machine", timeout_sec=12.0),
        )
        return {
            "mode": "keenable_temporal_search",
            "as_of": as_of_iso,
            "historical_content": (
                f"CHANGE SIGNALS:\n{ctx1}\n\n"
                f"CURRENT SNAPSHOT:\n{now_ctx}\n\n"
                f"OUTCOME SIGNALS:\n{ctx2}"
            ),
            "citations": c1 + c2 + now_cits,
        }
