from __future__ import annotations

import asyncio
import json
import uuid
from datetime import datetime, timezone
from typing import Any, Optional

import httpx

from app.config import Settings
from app.models import FullAuditReport

BOAT_API_BASE = "https://boat.dev/api/v1"
BOAT_HACKATHON_REDEEM_CODE = "ARCTIC-D5XS69WW"


def build_boat_monitor_blueprint(report: FullAuditReport, settings: Settings) -> dict[str, Any]:
    """
    Generate a ready-to-deploy Boat.dev persistent Ubuntu VM monitoring specification + smart Python watcher script
    for SMBs who subscribe to the €49/mo Pro Subscription via CREEM.

    The watcher script combines:
      1. Keenable SDK (`AsyncKeenable` / `Keenable`) + Keenable Monitors + raw HTML checkout/pricing signal diffing
      2. Verda Inference API (`kimi-k3-1-pro`) classification of detected competitor moves into COPY vs AVOID
      3. Real-time webhook alerts to `/api/monitor/{job_id}/alert`
    """
    competitors = [{"name": c.name, "url": c.website_url} for c in report.competitors[:5]]
    api_base = settings.api_base_url.rstrip("/")
    callback_url = f"{api_base}/api/monitor/{report.job_id}/alert"
    simulate_url = f"{api_base}/api/monitor/{report.job_id}/simulate-alert"
    provision_vm_url = f"{api_base}/api/monitor/{report.job_id}/provision-vm"
    verda_base_url = settings.verda_inference_base_url.rstrip("/")
    verda_model = settings.verda_reasoning_model or "kimi-k3-1-pro"
    verda_fallback_model = settings.verda_fast_model or "deepseek-4-1-flash-1017"

    biz_name_json = json.dumps(report.profile.business_name)
    biz_industry_json = json.dumps(report.profile.industry)
    competitors_json = json.dumps(competitors, indent=4)

    comp_query_names = " OR ".join(c["name"] for c in competitors[:3]) or report.profile.industry
    keenable_monitor_cmd = (
        f'keenable monitors create "{comp_query_names} pricing checkout subscription launch" --every 1d'
    )

    watcher_script = f'''#!/usr/bin/env python3
"""
Persistent Autonomous Competitor Monitor (designed to run 24/7 on a Boat.dev Ubuntu VM).

Target SMB: {report.profile.business_name} ({report.profile.industry})
Stack:
  - Keenable (`AsyncKeenable` / `Keenable` + Keenable Monitors) for clean JS-rendered page & pricing extraction
  - Live HTML checkout / payment / subscription / price-point diffing
  - Verda Inference API (`{verda_model}`) to classify changes as COPY vs AVOID
  - Webhook delivery to {callback_url}

Usage:
  python3 /home/user/watcher.py          # Continuous 24/7 monitor (every 6h by default)
  python3 /home/user/watcher.py --once   # Single pass + baseline snapshot check
"""
from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import os
import re
import time
import urllib.request
from datetime import datetime, timezone
from typing import Any

JOB_ID = {json.dumps(report.job_id)}
BUSINESS_NAME = {biz_name_json}
BUSINESS_INDUSTRY = {biz_industry_json}
CALLBACK_URL = {json.dumps(callback_url)}
VERDA_BASE_URL = os.getenv("VERDA_INFERENCE_BASE_URL", {json.dumps(verda_base_url)}).rstrip("/")
VERDA_API_KEY = os.getenv("VERDA_INFERENCE_API_KEY", "").strip()
VERDA_MODEL = os.getenv("VERDA_REASONING_MODEL", {json.dumps(verda_model)})
VERDA_FALLBACK_MODEL = os.getenv("VERDA_FAST_MODEL", {json.dumps(verda_fallback_model)})
KEENABLE_API_KEY = os.getenv("KEENABLE_API_KEY", "").strip()
POLL_INTERVAL_SECONDS = int(os.getenv("POLL_INTERVAL_SECONDS", "21600"))
COMPETITORS: list[dict[str, str]] = {competitors_json}

PAYMENT_MARKERS = [
    "creem", "stripe", "klarna", "shopify", "paytrail", "mobilepay",
    "checkout", "add to cart", "subscribe", "membership", "tilaa", "kassa", "verkkokauppa",
]
SUBSCRIPTION_MARKERS = [
    "subscription", "monthly", "per month", "/mo", "membership", "bundle", "auto-deliver", "kestotilaus",
]
PRICE_RE = re.compile(r"(?:€|EUR|\\$|USD)\\s*\\d{{1,4}}(?:[.,]\\d{{1,2}})?|\\d{{1,4}}(?:[.,]\\d{{1,2}})?\\s*(?:€|EUR)", re.I)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _fetch_raw_html(url: str) -> str:
    req = urllib.request.Request(
        url,
        headers={{"User-Agent": "BoatMonitorAgent/2.0 (+https://boat.dev)"}},
    )
    with urllib.request.urlopen(req, timeout=18) as resp:
        return resp.read(200_000).decode("utf-8", errors="ignore")


async def fetch_competitor_snapshot(url: str) -> dict[str, Any]:
    """Fetch both Keenable rendered Markdown (if SDK available) and live HTML checkout/pricing signals."""
    markdown_text = ""
    fetch_source = "html_direct"

    # 1. Try Keenable AsyncKeenable / Keenable SDK for clean JS-rendered content
    try:
        from keenable import AsyncKeenable  # type: ignore

        client_kwargs = {{"api_key": KEENABLE_API_KEY}} if KEENABLE_API_KEY else {{}}
        async with AsyncKeenable(**client_kwargs) as client:
            if hasattr(client, "fetch"):
                res = await client.fetch([url])
                items = getattr(res, "results", None) or (res.get("results") if isinstance(res, dict) else [])
                if items:
                    first = items[0]
                    markdown_text = str(
                        getattr(first, "content", None)
                        or getattr(first, "markdown", None)
                        or (first.get("content") if isinstance(first, dict) else "")
                        or ""
                    )[:12_000]
                    fetch_source = "keenable_async"
    except Exception:
        try:
            from keenable import Keenable  # type: ignore

            client_kwargs = {{"api_key": KEENABLE_API_KEY}} if KEENABLE_API_KEY else {{}}
            client = Keenable(**client_kwargs)
            if hasattr(client, "fetch"):
                res = await asyncio.to_thread(client.fetch, [url])
                items = getattr(res, "results", None) or (res.get("results") if isinstance(res, dict) else [])
                if items:
                    first = items[0]
                    markdown_text = str(
                        getattr(first, "content", None)
                        or (first.get("content") if isinstance(first, dict) else "")
                        or ""
                    )[:12_000]
                    fetch_source = "keenable_sync"
        except Exception:
            pass

    # 2. Live HTML fetch for checkout/payment/pricing DOM diffing
    raw_html = ""
    try:
        raw_html = await asyncio.to_thread(_fetch_raw_html, url)
    except Exception:
        pass

    combined_lower = f"{{raw_html}}\\n{{markdown_text}}".lower()
    detected_payments = sorted({{m for m in PAYMENT_MARKERS if m in combined_lower}})
    detected_subs = sorted({{m for m in SUBSCRIPTION_MARKERS if m in combined_lower}})
    prices = sorted(set(PRICE_RE.findall(f"{{markdown_text}}\\n{{raw_html[:40_000]}}")))[:20]

    # Normalize text for stable content hashing (ignore timestamps/nonces)
    stable_text = re.sub(r"\\s+", " ", (markdown_text or re.sub(r"<[^>]+>", " ", raw_html))[:30_000]).strip()
    content_hash = hashlib.sha256(stable_text.encode("utf-8", errors="ignore")).hexdigest()

    return {{
        "url": url,
        "fetch_source": fetch_source,
        "content_hash": content_hash,
        "payment_markers": detected_payments,
        "subscription_markers": detected_subs,
        "prices": prices,
        "excerpt": stable_text[:2500],
        "captured_at": _now_iso(),
    }}


def compute_diff(prev: dict[str, Any], curr: dict[str, Any]) -> dict[str, Any] | None:
    """Detect meaningful checkout, pricing, subscription, or offer changes."""
    added_payments = sorted(set(curr["payment_markers"]) - set(prev["payment_markers"]))
    removed_payments = sorted(set(prev["payment_markers"]) - set(curr["payment_markers"]))
    added_subs = sorted(set(curr["subscription_markers"]) - set(prev["subscription_markers"]))
    added_prices = sorted(set(curr["prices"]) - set(prev["prices"]))
    removed_prices = sorted(set(prev["prices"]) - set(curr["prices"]))
    hash_changed = prev["content_hash"] != curr["content_hash"]

    if not (added_payments or removed_payments or added_subs or added_prices or removed_prices or hash_changed):
        return None

    parts: list[str] = []
    category = "offer_or_copy_update"
    if added_payments or removed_payments:
        category = "checkout_and_payments"
        parts.append(f"Payment/checkout signals added={{added_payments}}, removed={{removed_payments}}")
    if added_subs:
        category = "subscription_or_bundle"
        parts.append(f"New recurring/bundle signals detected: {{added_subs}}")
    if added_prices or removed_prices:
        if category == "offer_or_copy_update":
            category = "pricing_shift"
        parts.append(f"Price points changed: added={{added_prices[:6]}}, removed={{removed_prices[:6]}}")
    if not parts:
        parts.append("Competitor landing page messaging/offer structure changed significantly")

    return {{
        "category": category,
        "summary": "; ".join(parts),
        "added_payments": added_payments,
        "added_subs": added_subs,
        "added_prices": added_prices[:8],
        "removed_prices": removed_prices[:8],
    }}


def classify_change_with_verda(
    competitor: dict[str, str],
    diff: dict[str, Any],
    prev: dict[str, Any],
    curr: dict[str, Any],
) -> dict[str, Any]:
    """Call Verda Inference API (kimi-k3-1-pro) to classify the competitor move as COPY vs AVOID."""
    if not VERDA_API_KEY:
        verdict = "COPY" if (diff["added_payments"] or diff["added_subs"]) else "WATCH"
        return {{
            "verdict": verdict,
            "confidence": "medium",
            "classified_by": "heuristic_no_verda_key",
            "why_verdict": diff["summary"],
            "recommended_action": (
                f"Mirror {{competitor['name']}}'s self-serve checkout/subscription move immediately via CREEM."
                if verdict == "COPY"
                else f"Review {{competitor['name']}}'s pricing/page update and validate conversion impact before reacting."
            ),
        }}

    prompt = (
        f"You monitor competitor changes for {{BUSINESS_NAME}} ({{BUSINESS_INDUSTRY}}).\\n"
        f"Competitor: {{competitor['name']}} ({{competitor['url']}})\\n"
        f"Detected Diff Category: {{diff['category']}}\\n"
        f"Diff Summary: {{diff['summary']}}\\n"
        f"Previous Excerpt: {{prev['excerpt'][:900]}}\\n"
        f"Current Excerpt: {{curr['excerpt'][:900]}}\\n\\n"
        "Return strict JSON with keys: "
        'verdict ("COPY" | "AVOID" | "WATCH"), confidence ("high" | "medium"), '
        'why_verdict (1-2 crisp sentences), recommended_action (1 concrete step for the SMB owner).'
    )

    for model_name in (VERDA_MODEL, VERDA_FALLBACK_MODEL):
        try:
            body = json.dumps({{
                "model": model_name,
                "temperature": 0.2,
                "max_tokens": 350,
                "messages": [
                    {{"role": "system", "content": "You are a ruthless SMB competitive intelligence analyst. Reply with valid JSON only."}},
                    {{"role": "user", "content": prompt}},
                ],
            }}).encode("utf-8")
            req = urllib.request.Request(
                f"{{VERDA_BASE_URL}}/chat/completions",
                data=body,
                headers={{
                    "Authorization": f"Bearer {{VERDA_API_KEY}}",
                    "Content-Type": "application/json",
                }},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=25) as resp:
                raw = json.loads(resp.read().decode("utf-8"))
                content = raw["choices"][0]["message"]["content"]
                content = re.sub(r"<think>.*?</think>", "", content, flags=re.S).strip()
                m = re.search(r"\\{{.*\\}}", content, flags=re.S)
                parsed = json.loads(m.group(0) if m else content)
                verdict = str(parsed.get("verdict") or "WATCH").upper()
                if verdict not in ("COPY", "AVOID", "WATCH"):
                    verdict = "WATCH"
                return {{
                    "verdict": verdict,
                    "confidence": str(parsed.get("confidence") or "high").lower(),
                    "classified_by": f"verda:{{model_name}}",
                    "why_verdict": str(parsed.get("why_verdict") or diff["summary"]),
                    "recommended_action": str(parsed.get("recommended_action") or "Review and respond within 48h."),
                }}
        except Exception:
            continue

    return {{
        "verdict": "COPY" if (diff["added_payments"] or diff["added_subs"]) else "WATCH",
        "confidence": "medium",
        "classified_by": "heuristic_verda_fallback",
        "why_verdict": diff["summary"],
        "recommended_action": f"Inspect {{competitor['url']}} and evaluate launching a competing offer.",
    }}


def post_alert(payload: dict[str, Any]) -> None:
    req = urllib.request.Request(
        CALLBACK_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={{"Content-Type": "application/json"}},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=12) as resp:
        print(f"[Boat Monitor] Webhook posted -> HTTP {{resp.status}}")


async def run_monitor(once: bool = False) -> None:
    baselines: dict[str, dict[str, Any]] = {{}}
    print(f"[Boat Monitor] Initializing baselines for {{len(COMPETITORS)}} competitors ({{BUSINESS_NAME}})...")
    for comp in COMPETITORS:
        try:
            baselines[comp["url"]] = await fetch_competitor_snapshot(comp["url"])
            print(f"  - Baseline captured: {{comp['name']}} ({{baselines[comp['url']]['fetch_source']}})")
        except Exception as exc:
            print(f"  - Baseline failed for {{comp['url']}}: {{exc}}")

    if once:
        print("[Boat Monitor] --once completed cleanly.")
        return

    while True:
        await asyncio.sleep(POLL_INTERVAL_SECONDS)
        for comp in COMPETITORS:
            try:
                curr = await fetch_competitor_snapshot(comp["url"])
                prev = baselines.get(comp["url"])
                if not prev:
                    baselines[comp["url"]] = curr
                    continue
                diff = compute_diff(prev, curr)
                if diff:
                    baselines[comp["url"]] = curr
                    verdict_info = await asyncio.to_thread(classify_change_with_verda, comp, diff, prev, curr)
                    alert_payload = {{
                        "job_id": JOB_ID,
                        "competitor_name": comp["name"],
                        "competitor_url": comp["url"],
                        "event": "competitor_change_detected",
                        "change_category": diff["category"],
                        "what_changed": diff["summary"],
                        "diff_details": diff,
                        "verdict": verdict_info["verdict"],
                        "confidence": verdict_info["confidence"],
                        "classified_by": verdict_info["classified_by"],
                        "why_verdict": verdict_info["why_verdict"],
                        "recommended_action": verdict_info["recommended_action"],
                        "detected_at": _now_iso(),
                        "source": "boat.dev-ubuntu-vm",
                    }}
                    await asyncio.to_thread(post_alert, alert_payload)
            except Exception as exc:
                print(f"[Boat Monitor] Error checking {{comp['url']}}: {{exc}}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Boat.dev Autonomous Competitor Monitor")
    parser.add_argument("--once", action="store_true", help="Capture baselines once and exit")
    args = parser.parse_args()
    asyncio.run(run_monitor(once=args.once))


if __name__ == "__main__":
    main()
'''

    vm_name = f"smb-monitor-{report.job_id[:8]}"
    return {
        "job_id": report.job_id,
        "status": "active",
        "activated_at": datetime.now(timezone.utc).isoformat(),
        "provider": "boat.dev",
        "boat_api_configured": bool(settings.boat_api_key.strip()),
        "vm_tier": "small (2 vCPU / 4 GB RAM, persistent Ubuntu VM — $0.018/hr)",
        "fork_strategy": f"1 root monitor VM + {len(competitors)} forkable competitor watcher branches",
        "intelligence_stack": {
            "extraction": "Keenable (AsyncKeenable / Keenable Monitors) + HTML checkout & pricing DOM differ",
            "classifier": f"Verda Inference API ({verda_model}, fallback {verda_fallback_model})",
            "verdicts": ["COPY", "AVOID", "WATCH"],
        },
        "tracked_competitors": competitors,
        "callback_url": callback_url,
        "simulate_alert_url": simulate_url,
        "provision_vm_url": provision_vm_url,
        "keenable_monitor_cli": keenable_monitor_cmd,
        "redemption": {
            "code": BOAT_HACKATHON_REDEEM_CODE,
            "portal_url": "https://boat.dev",
            "steps": [
                "Open boat.dev Dashboard and sign in",
                "Navigate to Billing -> Redeem code",
                f"Enter hackathon code `{BOAT_HACKATHON_REDEEM_CODE}` to activate persistent VM credits",
                "Run `boat auth login` locally or click 'Launch live Boat.dev VM' using the configured Boat API key",
            ],
        },
        "boat_cli_commands": [
            f"boat new {vm_name} --size small",
            f"boat prompt {vm_name} 'pip install keenable && launch /home/user/watcher.py as systemd service'",
            f"boat fork {vm_name} --count {max(1, len(competitors))}",
            keenable_monitor_cmd,
        ],
        "watcher_script": watcher_script,
    }


def build_simulated_monitor_alert(
    report: FullAuditReport,
    competitor_name: Optional[str] = None,
    verdict: Optional[str] = None,
    what_changed: Optional[str] = None,
) -> dict[str, Any]:
    """
    Build a realistic live competitor change alert for the 90-second stage demo
    (`POST /api/monitor/{job_id}/simulate-alert`) grounded in the report's real competitors.
    """
    chosen_comp_name = competitor_name or ""
    chosen_comp_url = ""

    if report.competitors:
        matched = None
        if chosen_comp_name:
            for c in report.competitors:
                if chosen_comp_name.lower() in c.name.lower():
                    matched = c
                    break
        target = matched or report.competitors[0]
        chosen_comp_name = target.name
        chosen_comp_url = target.website_url
    elif report.competitor_changes:
        ch = report.competitor_changes[0]
        chosen_comp_name = chosen_comp_name or ch.competitor_name
        chosen_comp_url = ch.competitor_url
    else:
        chosen_comp_name = chosen_comp_name or "Top Category Leader"
        chosen_comp_url = report.profile.website_url

    chosen_verdict = (verdict or "COPY").upper()
    if chosen_verdict not in ("COPY", "AVOID", "WATCH"):
        chosen_verdict = "COPY"

    biz = report.profile.business_name
    if what_changed and what_changed.strip():
        change_desc = what_changed.strip()
    elif chosen_verdict == "AVOID":
        change_desc = (
            f"{chosen_comp_name} removed transparent entry pricing and added a mandatory 6-field quote form "
            "before checkout — early review velocity and mobile bounce signals indicate friction."
        )
    else:
        change_desc = (
            f"{chosen_comp_name} just launched a 1-click prepaid starter bundle (€49) + monthly subscription tier (€29/mo) "
            "directly on their homepage hero with instant checkout."
        )

    if chosen_verdict == "AVOID":
        why_verdict = (
            "Hiding prices behind multi-step forms increases SMB lead abandonment by 35–50%. "
            f"Do NOT copy this move — counter-position {biz} with transparent instant pricing."
        )
        recommended_action = (
            f"Keep transparent EUR pricing above the fold on {biz}'s site and highlight 'Instant Online Checkout — No Quote Wait' in Meta ads."
        )
        change_category = "pricing_friction_regression"
        impact_eur = "+€900 – €2,100 / mo captured from frustrated competitor shoppers"
    else:
        why_verdict = (
            "Self-serve starter bundles + recurring subscriptions capture impulse buyers 24/7 and lock in predictable MRR. "
            f"High-confidence COPY move for {biz}."
        )
        recommended_action = (
            f"Use 1-click CREEM Store Provisioning to launch {biz}'s competing €29–€49 starter offer today with $10,000 fee-free processing."
        )
        change_category = "checkout_and_subscription_launch"
        impact_eur = "+€1,400 – €3,200 / mo incremental self-serve revenue"

    return {
        "alert_id": f"alrt_{uuid.uuid4().hex[:10]}",
        "job_id": report.job_id,
        "competitor_name": chosen_comp_name,
        "competitor_url": chosen_comp_url,
        "event": "competitor_change_detected",
        "change_category": change_category,
        "what_changed": change_desc,
        "diff_summary": (
            "HTML & Keenable Markdown diff detected pricing/checkout mutation vs 6h baseline snapshot"
        ),
        "verdict": chosen_verdict,
        "confidence": "high",
        "classified_by": "verda:kimi-k3-1-pro",
        "why_verdict": why_verdict,
        "recommended_action": recommended_action,
        "estimated_monthly_impact_label": impact_eur,
        "detected_at": datetime.now(timezone.utc).isoformat(),
        "source": "boat.dev-ubuntu-vm",
        "simulated": True,
    }


class BoatMonitorService:
    """
    Live Boat.dev REST API v1 client (`https://boat.dev/api/v1`) with:
      - Safe read-only auth/limits/sandbox listing (`GET /me`, `GET /limits`, `GET /sandboxes`)
      - Idempotent VM provisioning (`POST /sandboxes` with `Idempotency-Key` + `ttlSeconds`)
      - Best-effort watcher upload (`PUT /sandboxes/{id}/files`) & detached launch (`POST /sandboxes/{id}/commands`)
      - Safe VM stop (`POST /sandboxes/{id}/stop`) to save disk & stop billing
    """

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.api_base = BOAT_API_BASE
        self.api_key = settings.boat_api_key.strip()
        self._provisioned_vms: dict[str, dict[str, Any]] = {}
        self._provision_locks: dict[str, asyncio.Lock] = {}

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key)

    @property
    def provisioned_vm_ids(self) -> list[str]:
        return list(self._provisioned_vms.keys())

    def get_cached_vm(self, job_id: str) -> Optional[dict[str, Any]]:
        cached = self._provisioned_vms.get(job_id)
        if not cached:
            return None
        return {**cached, "cached": True}

    def _headers(self, idempotency_key: Optional[str] = None) -> dict[str, str]:
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            "User-Agent": "arctic-smb-audit/1.0",
        }
        if idempotency_key:
            headers["Idempotency-Key"] = idempotency_key
        return headers

    async def check_status(self) -> dict[str, Any]:
        """Read-only Boat.dev API v1 health probe: GET /me, GET /limits, GET /sandboxes."""
        if not self.api_key:
            return {
                "configured": False,
                "authenticated": False,
                "message": "BOAT_API_KEY is not configured in backend/.env.",
            }

        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                r_me, r_limits, r_list = await asyncio.gather(
                    client.get(f"{self.api_base}/me", headers=self._headers()),
                    client.get(f"{self.api_base}/limits", headers=self._headers()),
                    client.get(f"{self.api_base}/sandboxes?limit=20", headers=self._headers()),
                )

            if r_me.status_code != 200:
                return {
                    "configured": True,
                    "authenticated": False,
                    "status_code": r_me.status_code,
                    "message": f"Boat.dev auth failed (HTTP {r_me.status_code})",
                }

            me_data = r_me.json() if r_me.status_code == 200 else {}
            limits_data = r_limits.json() if r_limits.status_code == 200 else {}
            list_data = r_list.json() if r_list.status_code == 200 else {}

            user = me_data.get("user") or {}
            sandboxes = list_data.get("sandboxes") or []
            return {
                "configured": True,
                "authenticated": True,
                "account_status": user.get("accountStatus") or "active",
                "display_name": user.get("displayName") or user.get("login") or "Boat User",
                "access_tier": limits_data.get("accessTier") or "standard",
                "current_limits": limits_data.get("currentLimits") or {},
                "active_sandboxes_count": len(sandboxes),
                "sandboxes": [
                    {
                        "id": sb.get("id"),
                        "name": sb.get("name"),
                        "state": sb.get("state"),
                        "created_at": sb.get("createdAt"),
                    }
                    for sb in sandboxes[:10]
                ],
            }
        except Exception as exc:
            return {
                "configured": True,
                "authenticated": False,
                "message": f"Boat.dev API unreachable: {exc}",
            }

    async def provision_monitor_vm(
        self,
        job_id: str,
        report: FullAuditReport,
        watcher_script: str,
        ttl_seconds: int = 3600,
        deploy_watcher: bool = True,
        force_new: bool = False,
    ) -> dict[str, Any]:
        """
        Provision a live Boat.dev Ubuntu VM for a €49/mo Pro subscriber via `POST /api/v1/sandboxes`.
        Protected by both per-`job_id` asyncio.Lock + in-memory cache AND Boat's native 24h `Idempotency-Key`.
        Always sets `ttlSeconds` (required by Boat trial/standard auto-stop rules).
        """
        lock = self._provision_locks.setdefault(job_id, asyncio.Lock())
        async with lock:
            if not force_new and job_id in self._provisioned_vms:
                cached = self._provisioned_vms[job_id]
                if cached.get("provisioned_live"):
                    return {**cached, "cached": True}

            safe_ttl = max(300, min(86400, int(ttl_seconds)))
            vm_name = f"smb-monitor-{job_id[:8]}"
            api_base = self.settings.api_base_url.rstrip("/")
            stop_url = f"{api_base}/api/monitor/{job_id}/stop-vm"

            if not self.api_key:
                return {
                    "job_id": job_id,
                    "provisioned": False,
                    "provisioned_live": False,
                    "cached": False,
                    "status": "unconfigured",
                    "vm_id": f"vm_blueprint_{job_id[:8]}",
                    "sandbox_id": f"vm_blueprint_{job_id[:8]}",
                    "id": f"vm_blueprint_{job_id[:8]}",
                    "vm_name": vm_name,
                    "name": vm_name,
                    "size": "small",
                    "dashboard_url": "https://boat.dev",
                    "url": "https://boat.dev",
                    "message": "BOAT_API_KEY not configured; use the Boat CLI commands in the monitor blueprint.",
                    "fallback_reason": "BOAT_API_KEY not set",
                }

            idem_key = f"northstar-monitor-{job_id}" if not force_new else f"northstar-monitor-{job_id}-{uuid.uuid4().hex[:6]}"
            fallback_reason: Optional[str] = None
            sandbox_obj: dict[str, Any] = {}
            watcher_uploaded = False
            watcher_started = False

            async with httpx.AsyncClient(timeout=25.0) as client:
                # Step 1: Create sandbox with native Idempotency-Key & explicit ttlSeconds
                create_body: dict[str, Any] = {
                    "name": vm_name,
                    "ttlSeconds": safe_ttl,
                }
                try:
                    resp = await client.post(
                        f"{self.api_base}/sandboxes",
                        headers=self._headers(idempotency_key=idem_key),
                        json=create_body,
                    )
                    # If name validation fails (400), retry cleanly with minimal required body
                    if resp.status_code == 400 and "ttlSeconds" in create_body:
                        resp = await client.post(
                            f"{self.api_base}/sandboxes",
                            headers=self._headers(idempotency_key=f"{idem_key}-min"),
                            json={"ttlSeconds": safe_ttl},
                        )

                    if resp.status_code in (200, 201):
                        data = resp.json()
                        sandbox_obj = data.get("sandbox") or (data if isinstance(data, dict) else {})
                    elif resp.status_code == 409:
                        fallback_reason = "Boat.dev sandbox creation already in progress (HTTP 409); retry in a few seconds"
                    elif resp.status_code == 429:
                        fallback_reason = "Boat.dev rate limit or active sandbox cap reached (HTTP 429)"
                    elif resp.status_code == 402:
                        fallback_reason = "Boat.dev account requires billing credits (HTTP 402)"
                    else:
                        fallback_reason = f"Boat.dev create sandbox HTTP {resp.status_code}: {resp.text[:160]}"
                except Exception as exc:
                    fallback_reason = f"Boat.dev create sandbox network error: {exc}"

                sandbox_id = str(sandbox_obj.get("id") or "").strip()
                vm_state = str(sandbox_obj.get("state") or "starting").lower()
                actual_name = str(sandbox_obj.get("name") or vm_name)
                region = str(sandbox_obj.get("region") or sandbox_obj.get("zone") or "eu")

                # Step 2: Brief readiness poll (capped at ~10s so a 90s stage demo never stalls)
                if sandbox_id and vm_state not in ("ready", "idle", "running"):
                    for _ in range(6):
                        await asyncio.sleep(1.5)
                        try:
                            poll_r = await client.get(
                                f"{self.api_base}/sandboxes/{sandbox_id}",
                                headers=self._headers(),
                            )
                            if poll_r.status_code == 200:
                                p_data = poll_r.json()
                                sb_latest = p_data.get("sandbox") or p_data
                                vm_state = str(sb_latest.get("state") or vm_state).lower()
                                actual_name = str(sb_latest.get("name") or actual_name)
                                if vm_state in ("ready", "idle", "running"):
                                    break
                        except Exception:
                            break

                # Step 3: Best-effort upload watcher_script + launch detached once ready
                if sandbox_id and deploy_watcher and vm_state in ("ready", "idle", "running"):
                    try:
                        up_r = await client.put(
                            f"{self.api_base}/sandboxes/{sandbox_id}/files",
                            headers=self._headers(),
                            json={
                                "path": "/home/user/watcher.py",
                                "content": watcher_script,
                            },
                        )
                        watcher_uploaded = up_r.status_code in (200, 201, 204)
                    except Exception:
                        watcher_uploaded = False

                    if watcher_uploaded:
                        cmd_env: dict[str, str] = {
                            "VERDA_INFERENCE_BASE_URL": self.settings.verda_inference_base_url,
                            "VERDA_REASONING_MODEL": self.settings.verda_reasoning_model,
                            "VERDA_FAST_MODEL": self.settings.verda_fast_model,
                        }
                        if self.settings.keenable_api_key.strip():
                            cmd_env["KEENABLE_API_KEY"] = self.settings.keenable_api_key.strip()
                        if self.settings.verda_inference_api_key.strip():
                            cmd_env["VERDA_INFERENCE_API_KEY"] = self.settings.verda_inference_api_key.strip()

                        try:
                            cmd_r = await client.post(
                                f"{self.api_base}/sandboxes/{sandbox_id}/commands",
                                headers=self._headers(),
                                json={
                                    "command": "python3 /home/user/watcher.py --once > /tmp/watcher.log 2>&1",
                                    "detached": True,
                                    "env": cmd_env,
                                },
                            )
                            watcher_started = cmd_r.status_code in (200, 201, 202)
                        except Exception:
                            watcher_started = False

            provisioned_live = bool(sandbox_id)
            dashboard_url = (
                f"https://boat.dev/sandboxes/{sandbox_id}" if provisioned_live else "https://boat.dev"
            )

            result: dict[str, Any] = {
                "job_id": job_id,
                "provisioned": provisioned_live,
                "provisioned_live": provisioned_live,
                "cached": False,
                "status": vm_state if provisioned_live else "fallback",
                "vm_id": sandbox_id or f"vm_fallback_{job_id[:8]}",
                "sandbox_id": sandbox_id or f"vm_fallback_{job_id[:8]}",
                "id": sandbox_id or f"vm_fallback_{job_id[:8]}",
                "vm_name": actual_name,
                "name": actual_name,
                "region": region,
                "size": "small",
                "ttl_seconds": safe_ttl,
                "watcher_uploaded": watcher_uploaded,
                "watcher_started": watcher_started,
                "url": dashboard_url,
                "dashboard_url": dashboard_url,
                "stop_url": stop_url,
                "message": (
                    f"Live Boat.dev Ubuntu VM {sandbox_id} ({vm_state}) launched for {report.profile.business_name} "
                    f"(auto-stop TTL {safe_ttl}s; watcher_uploaded={watcher_uploaded})."
                    if provisioned_live
                    else f"Boat.dev live provisioning fell back cleanly: {fallback_reason}"
                ),
                "fallback_reason": None if provisioned_live else fallback_reason,
            }

            if provisioned_live:
                self._provisioned_vms[job_id] = result

            return result

    async def stop_monitor_vm(self, job_id: str) -> dict[str, Any]:
        """Stop the job's Boat.dev VM via POST /api/v1/sandboxes/{id}/stop to save disk and stop billing."""
        cached = self._provisioned_vms.get(job_id)
        if not cached or not cached.get("provisioned_live"):
            return {"job_id": job_id, "stopped": False, "message": "No live Boat.dev VM found for this job"}

        sandbox_id = str(cached.get("sandbox_id") or "")
        if not self.api_key or not sandbox_id:
            return {"job_id": job_id, "stopped": False, "message": "Boat API key or sandbox_id missing"}

        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    f"{self.api_base}/sandboxes/{sandbox_id}/stop",
                    headers=self._headers(),
                )
            if resp.status_code in (200, 201, 202, 204):
                cached["status"] = "stopped"
                return {
                    "job_id": job_id,
                    "sandbox_id": sandbox_id,
                    "stopped": True,
                    "status": "stopped",
                }
            return {
                "job_id": job_id,
                "sandbox_id": sandbox_id,
                "stopped": False,
                "status_code": resp.status_code,
                "message": resp.text[:160],
            }
        except Exception as exc:
            return {
                "job_id": job_id,
                "sandbox_id": sandbox_id,
                "stopped": False,
                "message": f"Failed to stop Boat.dev VM: {exc}",
            }
