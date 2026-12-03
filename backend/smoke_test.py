from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path

# Allow running from any working directory (e.g. repo root or backend/)
_BACKEND_DIR = Path(__file__).resolve().parent
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from app.config import get_settings
from app.models import ChannelInput, ResearchStartRequest
from app.services.creem_client import CreemPaymentService
from app.services.job_store import apply_paywall_view
from app.services.llm_router import extract_json_object
from app.services.research_orchestrator import SMBResearchOrchestrator
from app.services.site_xray import enrich_signals_from_markdown, inspect_site_signals_detailed


def _run_offline_unit_checks() -> None:
    print("=== OFFLINE EDGE-CASE UNIT CHECKS ===")
    # 1. <think> + markdown fence + trailing comma
    raw1 = '<think>Let me analyze Kaffa Roastery carefully...</think>\n```json\n{"ok": true, "score": 82,}\n```'
    p1 = extract_json_object(raw1)
    assert p1 == {"ok": True, "score": 82}, f"Failed <think>+fence parse: {p1}"

    # 2. Truncated JSON recovery
    raw2 = '{"overall_growth_score": 71, "executive_summary": "Solid store", "improvements": [{"id": "imp-1", "title": "Add Sub'
    p2 = extract_json_object(raw2)
    assert p2 is not None and p2.get("overall_growth_score") == 71, f"Failed truncated JSON parse: {p2}"

    print("  [PASS] extract_json_object handles <think>, fences, trailing commas, and truncated JSON.")


async def _run_edge_xray_checks() -> None:
    # 3. Social-only SMB check (must NOT falsely mark instagram.com pixels/checkout as SMB checkout!)
    sig_soc, meta_soc = await inspect_site_signals_detailed("https://instagram.com/helsinkibarber")
    assert meta_soc["is_social_only"] is True
    assert sig_soc.has_online_checkout is False
    print("  [PASS] Social-only SMB detection avoids false checkout/pixel positives.")

    # 4. SPA Markdown merge check (simulates JS-only Framer/React/Shopify site with empty HTML shell)
    sig_spa, meta_spa = await inspect_site_signals_detailed("https://nonexistent-spa-demo.invalid")
    assert sig_spa.reachable is False
    sig_spa, meta_spa = enrich_signals_from_markdown(
        sig_spa,
        meta_spa,
        markdown="Tervetuloa verkkokauppaan! Lisää ostoskoriin kahvitilaus 14,90 € / kk. Hinnasto 19,90 €. Maksutavat: Paytrail, MobilePay, Klarna. " + ("erikoiskahvi " * 500),
        links=[{"url": "https://example.fi/verkkokauppa", "text": "Verkkokauppa"}, {"url": "https://example.fi/hinnasto", "text": "Hinnasto"}],
        page_title="Helsinki Roasters Verkkokauppa",
    )
    assert sig_spa.reachable is True
    assert sig_spa.has_online_checkout is True
    assert sig_spa.has_pricing_page is True
    assert meta_spa["js_only_spa"] is True
    assert meta_spa["has_subscriptions"] is True
    assert meta_spa["detected_language"] == "fi"
    assert "Paytrail" in sig_spa.detected_payment_providers
    print("  [PASS] JS-rendered SPA + Finnish Markdown/links merge prevents false negatives.")


async def _run_live_case(
    orch: SMBResearchOrchestrator,
    job_id: str,
    label: str,
    req: ResearchStartRequest,
) -> dict:
    print(f"\n============================================================")
    print(f"LIVE AUDIT CASE: {label} ({req.website_url})")
    print(f"============================================================")

    async def on_event(ev):
        print(f"  [{ev.progress_pct:3d}%] ({ev.provider}) {ev.message}")

    report, dossier = await orch.run_audit(job_id=job_id, req=req, emit=on_event)

    gated = apply_paywall_view(report)
    print("\n--- PAYWALL CHECK (LOCKED VIEW) ---")
    for c in gated.improvements:
        print(
            f"  #{c.rank} locked={c.is_locked} free={c.is_free_teaser} "
            f"cat={c.category!r} title={c.title!r} steps_visible={len(c.action_steps)} "
            f"impact={c.estimated_monthly_impact_label}"
        )

    print("\n--- FULL UNLOCKED IMPROVEMENTS & CFO MATH ---")
    for c in report.improvements:
        formula = c.revenue_math.formula_explanation if c.revenue_math else ""
        partner = c.partner_recommendation.partner_name if c.partner_recommendation else "None"
        print(f"  #{c.rank} [{c.severity}] {c.title} ({c.estimated_monthly_impact_label}) -> Partner: {partner}")
        print(f"      Proof: {c.competitor_proof}")
        print(f"      Math:  {formula}")

    print("\n--- COMPETITORS DISCOVERED ---")
    for comp in report.competitors:
        print(
            f"  - {comp.name} ({comp.website_url}) "
            f"payments={comp.has_online_payments} subs={comp.has_subscriptions_or_bundles} "
            f"| {comp.pricing_summary[:80]}"
        )

    print("\n--- KEENABLE TIME MACHINE CHANGES ---")
    for ch in report.competitor_changes:
        print(f"  - [{ch.verdict.upper()}] {ch.competitor_name} ({ch.timeframe}): {ch.what_changed[:140]}")

    print("\n--- ENGINE TELEMETRY ---")
    print(json.dumps(report.engine_telemetry, indent=2, ensure_ascii=False))

    return {
        "job_id": job_id,
        "elapsed_seconds": report.engine_telemetry.get("elapsed_seconds"),
        "synthesis_provider": report.engine_telemetry.get("synthesis_provider"),
        "missing_online_payments": report.engine_telemetry.get("missing_online_payments"),
        "competitors_count": len(report.competitors),
        "changes_count": len(report.competitor_changes),
        "improvements_count": len(report.improvements),
        "report": report,
        "dossier": dossier,
    }


async def main() -> None:
    _run_offline_unit_checks()
    await _run_edge_xray_checks()

    settings = get_settings()
    print(f"\nConfigured defaults: reasoning={settings.verda_reasoning_model}, fast={settings.verda_fast_model}, anthropic={settings.anthropic_model}")
    print(f"Keys present: keenable={bool(settings.keenable_api_key)}, verda={bool(settings.verda_inference_api_key)}, anthropic={bool(settings.anthropic_api_key)}")

    orch = SMBResearchOrchestrator(settings)
    creem = CreemPaymentService(settings)

    # Live Case 1: Finnish Specialty E-Commerce SMB (has Shopify checkout)
    case1 = await _run_live_case(
        orch,
        job_id="smoke-kaffa-001",
        label="Finnish E-Comm Roastery (Kaffa Roastery)",
        req=ResearchStartRequest(
            business_name="Kaffa Roastery",
            website_url="https://kaffaroastery.fi",
            location="Helsinki, Finland",
            channels=[ChannelInput(type="instagram", label="Instagram", value="@kaffaroastery")],
        ),
    )

    # Live Case 2: Helsinki Local Service SMB WITHOUT Online Checkout (Salon Klipsi)
    case2 = await _run_live_case(
        orch,
        job_id="smoke-salon-002",
        label="Helsinki Local Service SMB Without Online Checkout (Salon Klipsi)",
        req=ResearchStartRequest(
            business_name="Salon Klipsi",
            website_url="https://www.salonklipsi.fi",
            location="Helsinki, Finland",
        ),
    )

    # Quick MeMo 3-Turn Company Brain check on Case 1
    print("\n=== MEMO 3-TURN COMPANY BRAIN CHECK (KAFFA) ===")
    brain_ans = await orch.ask_company_brain(
        job_id="smoke-kaffa-001",
        question="Which exact Helsinki coffee roastery competitors should Kaffa Roastery copy on subscriptions, and why?",
        dossier_text=case1["dossier"],
        citations=case1["report"].all_citations,
        use_three_turn_memo=True,
    )
    print(f"Provider: {brain_ans.provider_used} | Turns: {len(brain_ans.turns)}")
    print(brain_ans.answer[:600])

    # Quick CREEM sandbox checkout check
    print("\n=== CREEM SANDBOX CHECKOUT CHECK ===")
    chk = await creem.create_checkout(job_id="smoke-salon-002", plan="one_time_audit")
    print(json.dumps(chk.model_dump(), indent=2))

    # Assertions verifying core quality bars
    assert case1["missing_online_payments"] is False, "Kaffa Roastery has Shopify checkout; should NOT be false negative!"
    assert case2["missing_online_payments"] is True, "Salon Klipsi has no online checkout; must flag missing_online_payments=True!"
    assert case1["competitors_count"] >= 3, f"Expected >=3 Kaffa competitors, got {case1['competitors_count']}"
    assert case2["competitors_count"] >= 2, f"Expected >=2 Salon Klipsi competitors, got {case2['competitors_count']}"
    assert case1["improvements_count"] == 5
    assert case2["improvements_count"] == 5
    for c in (case1, case2):
        for comp in c["report"].competitors:
            assert "regus.com" not in comp.website_url.lower(), f"Blocked Regus leaked: {comp.website_url}"
            assert "finder.fi" not in comp.website_url.lower(), f"Blocked finder.fi leaked: {comp.website_url}"

    print("\nALL LIVE SMOKE TESTS & EDGE-CASE ASSERTIONS PASSED!")


if __name__ == "__main__":
    asyncio.run(main())
