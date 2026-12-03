from __future__ import annotations

import re
from typing import Any, Callable

from app.models import (
    BusinessProfile,
    Citation,
    CompetitorChangeSignal,
    CompetitorRecord,
    ImprovementCard,
    MarketingTrendInsight,
    RevenueImpactMath,
    SiteTechSignals,
)
from app.services.partner_catalog import match_partner_recommendation
from app.services.site_xray import extract_domain, normalize_url

PLACEHOLDER_RE = re.compile(
    r"^\s*(?:n/?a|none|null|unknown|pending|tbd|tbc|placeholder|puuttuu|ei tiedossa|täydennä|-+)\s*$",
    re.I,
)


def safe_int(val: Any, default: int, lo: int, hi: int) -> int:
    if isinstance(val, bool):
        return default
    if isinstance(val, (int, float)):
        return max(lo, min(hi, int(round(val))))
    if isinstance(val, str):
        cleaned = re.sub(r"[^\d.\-]", "", val.replace(",", ""))
        if cleaned:
            try:
                return max(lo, min(hi, int(round(float(cleaned)))))
            except ValueError:
                pass
    return default


def is_placeholder(text: Any) -> bool:
    s = str(text or "").strip()
    return len(s) < 3 or bool(PLACEHOLDER_RE.match(s))


def build_default_starter_product(
    profile: BusinessProfile,
    missing_online_payments: bool,
    missing_subscriptions: bool,
) -> dict[str, Any]:
    ind = f"{profile.industry} {profile.business_model}".lower()
    offering = profile.core_offerings[0] if profile.core_offerings else profile.industry

    if any(k in ind for k in ("coffee", "roast", "kahvi", "paahtimo", "food", "bakery")):
        if not missing_online_payments:
            return {
                "name": f"{profile.business_name} Monthly Roaster's Club",
                "price_eur": 34,
                "billing_type": "recurring",
                "description": f"Freshly roasted monthly coffee delivery from {profile.business_name} with easy pause or cancel.",
            }
        return {
            "name": f"{profile.business_name} Signature Tasting Box",
            "price_eur": 39,
            "billing_type": "onetime",
            "description": f"A ready-to-gift tasting box featuring {profile.business_name}'s favorite {offering}.",
        }

    if any(k in ind for k in ("salon", "hair", "barber", "kampaamo", "parturi", "beauty", "spa", "wellness")):
        return {
            "name": f"{profile.business_name} Digital Gift Card (€50)",
            "price_eur": 50,
            "billing_type": "onetime",
            "description": f"Instant email gift card redeemable for any service or product at {profile.business_name}.",
        }

    if any(k in ind for k in ("clinic", "dental", "physio", "health", "therapy", "terapia", "lääkäri", "hammas")):
        return {
            "name": f"{profile.business_name} First Visit & Care Plan",
            "price_eur": 95,
            "billing_type": "onetime",
            "description": f"Book and prepay your initial consultation at {profile.business_name} with instant confirmation.",
        }

    if any(k in ind for k in ("agency", "consult", "studio", "design", "marketing", "toimisto", "b2b", "legal", "accounting")):
        return {
            "name": f"{profile.business_name} Fixed-Price Starter Audit",
            "price_eur": 290,
            "billing_type": "onetime",
            "description": f"Clear fixed-price starter package from {profile.business_name} that new clients can book online immediately.",
        }

    if missing_subscriptions and not missing_online_payments:
        return {
            "name": f"{profile.business_name} Monthly VIP Club",
            "price_eur": 49,
            "billing_type": "recurring",
            "description": f"Monthly member perks and priority access for regular customers of {profile.business_name}.",
        }

    return {
        "name": f"{profile.business_name} Starter Package",
        "price_eur": 69,
        "billing_type": "onetime",
        "description": f"Ready-to-buy fixed-price starter offer for {offering} at {profile.business_name}.",
    }


def normalize_llm_synthesis(
    parsed: dict[str, Any],
    profile: BusinessProfile,
    site_signals: SiteTechSignals,
    missing_online_payments: bool,
    missing_subscriptions: bool,
    comp_with_pay: int,
    total_comps: int,
    comp_signal_map: dict[str, SiteTechSignals],
    comp_meta_map: dict[str, dict[str, Any]],
    candidate_competitors: list[dict[str, str]],
    all_citations: list[Citation],
    is_blocked_domain: Callable[[str], bool],
) -> dict[str, Any]:
    citation_by_url = {c.url: c for c in all_citations}
    comp_names_fallback = ", ".join(c["name"] for c in candidate_competitors[:3]) or f"local {profile.industry} peers"
    comp_sig_by_domain = {extract_domain(u): sig for u, sig in comp_signal_map.items()}
    comp_meta_by_domain = {extract_domain(u): m for u, m in comp_meta_map.items()}

    improvements: list[ImprovementCard] = []
    for idx, raw in enumerate(parsed.get("improvements") or []):
        if not isinstance(raw, dict):
            continue
        rm = raw.get("revenue_math") if isinstance(raw.get("revenue_math"), dict) else {}
        low = safe_int(rm.get("monthly_uplift_low_eur"), 600, 150, 250_000)
        high = safe_int(rm.get("monthly_uplift_high_eur"), low * 2, low + 200, 500_000)
        payback = safe_int(rm.get("payback_days"), 21, 1, 365)

        category = str(raw.get("category") or "Growth")
        diagnosis = str(raw.get("diagnosis") or raw.get("short_hook") or "").strip()
        if is_placeholder(diagnosis):
            diagnosis = (
                f"When we visited {profile.website_url} as a new customer, this part of the buying journey "
                f"created unnecessary friction compared to {comp_names_fallback}."
            )

        comp_proof = str(raw.get("competitor_proof") or "").strip()
        if is_placeholder(comp_proof):
            comp_proof = (
                f"Local competitors such as {comp_names_fallback} already make this easier for customers."
            )

        formula = str(rm.get("formula_explanation") or "").strip()
        if is_placeholder(formula):
            formula = (
                f"Winning a modest number of extra orders each month from existing visitors "
                f"adds roughly €{low:,} to €{high:,} per month in new revenue."
            )

        card_cits: list[Citation] = []
        for u in raw.get("citation_urls") or []:
            u_str = str(u).strip()
            if u_str in citation_by_url:
                card_cits.append(citation_by_url[u_str])
            elif u_str.startswith(("http://", "https://")):
                card_cits.append(Citation(title=extract_domain(u_str) or u_str[:60], url=u_str))

        sev = str(raw.get("severity") or "high").lower()
        if sev not in ("critical", "high", "opportunity"):
            sev = "high"

        eff = str(raw.get("effort") or "quick_win").lower()
        if eff not in ("quick_win", "medium", "strategic"):
            eff = "medium"

        conf = str(rm.get("confidence") or "medium").lower()
        if conf not in ("high", "medium", "directional"):
            conf = "medium"

        partner = match_partner_recommendation(
            category=category,
            diagnosis_text=f"{raw.get('title', '')} {diagnosis}",
            competitors_with_payments=comp_with_pay,
            total_competitors=total_comps,
        )

        steps = [str(s).strip() for s in (raw.get("action_steps") or []) if not is_placeholder(s)][:5]
        if not steps:
            steps = [
                f"Make this update directly on {profile.website_url} this week.",
                "Highlight the new offer on your Instagram, Facebook, and Google Business Profile.",
            ]

        improvements.append(
            ImprovementCard(
                id=str(raw.get("id") or f"imp-{idx + 1}"),
                rank=idx + 1,
                title=str(raw.get("title") or f"Growth Idea #{idx + 1}"),
                category=category,
                severity=sev,  # type: ignore[arg-type]
                short_hook=str(raw.get("short_hook") or diagnosis[:160]),
                estimated_monthly_impact_label=str(
                    raw.get("estimated_monthly_impact_label") or f"+€{low:,} – €{high:,} / mo"
                ),
                diagnosis=diagnosis,
                competitor_proof=comp_proof,
                why_it_matters=str(raw.get("why_it_matters") or "Makes it easier for interested visitors to choose your business over local alternatives."),
                action_steps=steps,
                revenue_math=RevenueImpactMath(
                    monthly_uplift_low_eur=low,
                    monthly_uplift_high_eur=high,
                    payback_days=payback,
                    formula_explanation=formula,
                    confidence=conf,  # type: ignore[arg-type]
                ),
                effort=eff,  # type: ignore[arg-type]
                time_to_ship=str(raw.get("time_to_ship") or "2–3 days"),
                partner_recommendation=partner,
                citations=card_cits or all_citations[:2],
            )
        )

    competitors: list[CompetitorRecord] = []
    for c in parsed.get("competitors") or []:
        if not isinstance(c, dict):
            continue
        c_url = normalize_url(str(c.get("website_url") or ""))
        c_dom = extract_domain(c_url)
        if c_dom and is_blocked_domain(c_dom):
            continue
        ground_sig = comp_sig_by_domain.get(c_dom)
        ground_meta = comp_meta_by_domain.get(c_dom, {})
        has_pay = bool(c.get("has_online_payments")) or bool(ground_sig and ground_sig.has_online_checkout)
        has_subs = bool(c.get("has_subscriptions_or_bundles")) or bool(ground_meta.get("has_subscriptions"))
        has_ads = bool(c.get("has_active_ads_or_social")) or bool(
            ground_sig and (ground_sig.has_meta_pixel or ground_sig.has_tiktok_pixel or ground_sig.social_links)
        )
        competitors.append(
            CompetitorRecord(
                name=str(c.get("name") or "Competitor"),
                website_url=c_url,
                positioning=str(c.get("positioning") or ""),
                pricing_summary=str(c.get("pricing_summary") or ""),
                has_online_payments=has_pay,
                has_subscriptions_or_bundles=has_subs,
                has_active_ads_or_social=has_ads,
                key_advantage=str(c.get("key_advantage") or ""),
                weakness=str(c.get("weakness") or ""),
            )
        )

    if not competitors and candidate_competitors:
        for c in candidate_competitors:
            sig = comp_signal_map.get(c["url"])
            competitors.append(
                CompetitorRecord(
                    name=c["name"],
                    website_url=c["url"],
                    positioning=f"Local competitor in {profile.industry}",
                    pricing_summary="Public prices listed on website" if (sig and sig.has_pricing_page) else "Prices shared on request",
                    has_online_payments=bool(sig and sig.has_online_checkout),
                    has_subscriptions_or_bundles=bool(comp_meta_map.get(c["url"], {}).get("has_subscriptions")),
                    has_active_ads_or_social=bool(sig and (sig.has_meta_pixel or sig.social_links)),
                    key_advantage="Established local competitor",
                    weakness="Room to stand out with clearer offers and easier ordering",
                )
            )

    changes: list[CompetitorChangeSignal] = []
    for ch in parsed.get("competitor_changes") or []:
        if not isinstance(ch, dict):
            continue
        what_changed = str(ch.get("what_changed") or "").strip()
        if is_placeholder(what_changed):
            continue
        verdict = str(ch.get("verdict") or "watch").lower()
        if verdict not in ("copy", "avoid", "watch"):
            verdict = "watch"
        changes.append(
            CompetitorChangeSignal(
                competitor_name=str(ch.get("competitor_name") or "Competitor"),
                competitor_url=normalize_url(str(ch.get("competitor_url") or "")),
                timeframe=str(ch.get("timeframe") or "Over the past year"),
                what_changed=what_changed,
                observed_outcome=str(ch.get("observed_outcome") or "Shifted how they present offers to local buyers."),
                verdict=verdict,  # type: ignore[arg-type]
                recommended_action=str(ch.get("recommended_action") or ""),
                evidence_urls=[str(u) for u in (ch.get("evidence_urls") or []) if str(u).startswith("http")],
            )
        )

    trends: list[MarketingTrendInsight] = []
    for tr in parsed.get("marketing_trends") or []:
        if not isinstance(tr, dict):
            continue
        trends.append(
            MarketingTrendInsight(
                channel=str(tr.get("channel") or "Instagram"),
                trend_title=str(tr.get("trend_title") or "Local Customer Trend"),
                what_is_working=str(tr.get("what_is_working") or ""),
                concrete_hook_or_campaign=str(tr.get("concrete_hook_or_campaign") or ""),
                evidence_urls=[str(u) for u in (tr.get("evidence_urls") or []) if str(u).startswith("http")],
            )
        )

    default_prod = build_default_starter_product(profile, missing_online_payments, missing_subscriptions)
    raw_prod = parsed.get("suggested_starter_product")
    if isinstance(raw_prod, dict) and not is_placeholder(raw_prod.get("name")):
        billing = str(raw_prod.get("billing_type") or default_prod["billing_type"]).lower()
        if billing not in ("onetime", "recurring"):
            billing = default_prod["billing_type"]
        starter_product = {
            "name": str(raw_prod.get("name")).strip()[:110],
            "price_eur": safe_int(raw_prod.get("price_eur"), default_prod["price_eur"], 9, 2500),
            "billing_type": billing,
            "description": str(raw_prod.get("description") or default_prod["description"]).strip()[:240],
        }
    else:
        starter_product = default_prod

    review_intel = _normalize_review_intelligence(parsed.get("review_intelligence"))
    price_benchmark = _normalize_price_benchmark(parsed.get("price_benchmark"), profile, competitors)
    google_maps = _normalize_google_maps(parsed.get("google_maps"), profile, competitors)
    recommended_first_ad = str(parsed.get("recommended_first_ad") or "").strip()
    if is_placeholder(recommended_first_ad):
        recommended_first_ad = (
            f"Test a €10/day local radius ad in {profile.location} promoting '{starter_product['name']}' "
            f"(€{starter_product['price_eur']}) with a direct link to buy or book."
        )

    return {
        "overall_growth_score": safe_int(parsed.get("overall_growth_score"), 58, 15, 95),
        "executive_summary": str(parsed.get("executive_summary") or ""),
        "improvements": improvements[:6],
        "competitors": competitors,
        "competitor_changes": changes,
        "marketing_trends": trends,
        "suggested_starter_product": starter_product,
        "review_intelligence": review_intel,
        "price_benchmark": price_benchmark,
        "google_maps": google_maps,
        "recommended_first_ad": recommended_first_ad[:260],
    }


def _normalize_review_intelligence(raw: Any) -> dict[str, Any]:
    if not isinstance(raw, dict):
        return {"smb_praise": [], "smb_complaints": [], "competitor_weaknesses": []}

    praise = [str(x).strip() for x in (raw.get("smb_praise") or []) if not is_placeholder(x)][:4]
    complaints = [str(x).strip() for x in (raw.get("smb_complaints") or []) if not is_placeholder(x)][:3]
    weaknesses: list[dict[str, str]] = []
    for item in (raw.get("competitor_weaknesses") or [])[:4]:
        if not isinstance(item, dict):
            continue
        comp_name = str(item.get("competitor_name") or "").strip()
        complaint = str(item.get("complaint") or "").strip()
        how_to_win = str(item.get("how_to_win_them") or "").strip()
        ev_url = str(item.get("evidence_url") or "").strip()
        if is_placeholder(comp_name) or is_placeholder(complaint):
            continue
        weaknesses.append(
            {
                "competitor_name": comp_name[:80],
                "complaint": complaint[:260],
                "how_to_win_them": how_to_win[:260] if not is_placeholder(how_to_win) else "Highlight faster, clearer service directly on your homepage.",
                "evidence_url": ev_url if ev_url.startswith(("http://", "https://")) else "",
            }
        )
    return {
        "smb_praise": praise,
        "smb_complaints": complaints,
        "competitor_weaknesses": weaknesses,
    }


def _normalize_price_benchmark(
    raw: Any,
    profile: BusinessProfile,
    competitors: list[CompetitorRecord],
) -> dict[str, Any]:
    raw_dict = raw if isinstance(raw, dict) else {}
    anchor_prices = [str(x).strip() for x in (raw_dict.get("smb_anchor_prices") or []) if not is_placeholder(x)][:5]
    comp_offers: list[dict[str, str]] = []
    for item in (raw_dict.get("competitor_offers") or [])[:5]:
        if not isinstance(item, dict):
            continue
        cname = str(item.get("competitor_name") or "").strip()
        prange = str(item.get("price_range_eur") or "").strip()
        hook = str(item.get("standout_hook") or "").strip()
        if is_placeholder(cname):
            continue
        comp_offers.append(
            {
                "competitor_name": cname[:80],
                "price_range_eur": prange[:80] if not is_placeholder(prange) else "Prices on request",
                "standout_hook": hook[:180] if not is_placeholder(hook) else "Standard local offer",
            }
        )

    if not comp_offers and competitors:
        for c in competitors[:4]:
            comp_offers.append(
                {
                    "competitor_name": c.name[:80],
                    "price_range_eur": (c.pricing_summary[:60] if c.pricing_summary else "Prices on request"),
                    "standout_hook": c.key_advantage[:140] or ("Online checkout available" if c.has_online_payments else "Local service provider"),
                }
            )

    verdict = str(raw_dict.get("pricing_verdict") or "").strip()
    if is_placeholder(verdict):
        paid_peers = sum(1 for c in competitors if c.has_online_payments)
        if competitors:
            verdict = f"{paid_peers} of {len(competitors)} local competitors let customers buy or prepay online directly."
        else:
            verdict = f"Clear public pricing and ready-to-buy packages help {profile.business_name} stand out locally."

    return {
        "smb_anchor_prices": anchor_prices,
        "competitor_offers": comp_offers,
        "pricing_verdict": verdict[:240],
    }


def _normalize_google_maps(
    raw: Any,
    profile: BusinessProfile,
    competitors: list[CompetitorRecord],
) -> dict[str, Any]:
    d = raw if isinstance(raw, dict) else {}
    rating_summary = str(d.get("rating_summary") or "").strip()
    if is_placeholder(rating_summary):
        rating_summary = "Not clearly shown in public search"
    review_volume_note = str(d.get("review_volume_note") or "").strip()
    if is_placeholder(review_volume_note):
        review_volume_note = f"Public review volume for {profile.business_name} was not clearly listed; fresh recent reviews help push you higher on Google Maps."
    gaps = [str(x).strip() for x in (d.get("profile_gaps") or []) if not is_placeholder(x)][:3]
    if not gaps:
        gaps = [
            "Make sure your Google Business Profile lists opening hours, top services with Euro prices, and a direct booking or shop link."
        ]
    comp_cmp = str(d.get("competitor_comparison") or "").strip()
    if is_placeholder(comp_cmp):
        top_names = ", ".join(c.name for c in competitors[:2]) or "nearby competitors"
        comp_cmp = f"Local peers such as {top_names} compete directly for the same Google Maps searches in {profile.location}."
    quick_fix = str(d.get("quick_fix") or "").strip()
    if is_placeholder(quick_fix):
        quick_fix = f"Upload 5 bright recent photos and add your top 5 {profile.industry} offers with Euro prices to your Google Business Profile."
    return {
        "rating_summary": rating_summary[:180],
        "review_volume_note": review_volume_note[:220],
        "profile_gaps": gaps,
        "competitor_comparison": comp_cmp[:240],
        "quick_fix": quick_fix[:240],
    }


def build_social_presence_intel(
    profile: BusinessProfile,
    site_signals: SiteTechSignals,
    user_channels: list[Any],
    social_citations: list[Citation],
    comp_signal_map: dict[str, SiteTechSignals],
    comp_social_citations: list[Citation],
) -> dict[str, Any]:
    """Build strictly grounded social_presence.channels[] across IG, FB, TikTok, LinkedIn, YouTube."""
    platform_specs = [
        ("Instagram", "instagram", "instagram.com", "Pin a 3-slide price and bestsellers guide plus a direct link to buy or book in your bio."),
        ("Facebook", "facebook", "facebook.com", "Keep opening hours, seasonal offers, and a direct website button updated for local searchers."),
        ("TikTok", "tiktok", "tiktok.com", "Post two 15-second behind-the-scenes clips a week showing real work and local prices."),
        ("LinkedIn", "linkedin", "linkedin.com", "Share company story updates and corporate or gift-order options for local offices."),
        ("YouTube", "youtube", "youtube.com", "Repurpose your best short Instagram/TikTok clips as YouTube Shorts for local discovery."),
    ]

    user_by_plat: dict[str, str] = {}
    for ch in user_channels or []:
        ctype = str(getattr(ch, "type", "") or "").lower().strip()
        cval = str(getattr(ch, "value", "") or "").strip()
        if ctype and cval:
            user_by_plat[ctype] = cval

    total_comps = max(1, len(comp_signal_map))
    channels_out: list[dict[str, str]] = []

    for label, key, dom_hint, default_move in platform_specs:
        site_link = site_signals.social_links.get(key, "")
        user_val = user_by_plat.get(key, "")
        indexed_cit = next((c for c in social_citations if dom_hint in c.url.lower()), None)

        handle_or_url = site_link or user_val or (indexed_cit.url if indexed_cit else "")

        # Count how many competitors have this platform on their site OR in social search
        comp_hits = sum(1 for s in comp_signal_map.values() if key in s.social_links)
        comp_search_hits = len({c.url.split("?")[0] for c in comp_social_citations if dom_hint in c.url.lower()})
        comp_active_count = min(total_comps, max(comp_hits, min(total_comps, comp_search_hits)))

        if site_link and (indexed_cit or user_val):
            status = "active"
            observed = "Linked on your website and visible in public search results."
        elif site_link or user_val:
            status = "active" if key in ("instagram", "facebook") else "weak"
            observed = (
                "Linked directly from your website."
                if site_link
                else f"Provided profile ({user_val}), but not prominently linked on your website."
            )
        elif indexed_cit:
            status = "weak"
            observed = "Found in public search results, but not linked on your website homepage."
        else:
            status = "missing"
            observed = "No public profile found on your website or in top search results."

        if comp_active_count > 0:
            benchmark = f"{comp_active_count} of {total_comps} local competitors appear active on {label}."
        else:
            benchmark = f"Few local competitors stand out on {label}, making it an easy channel to own."

        # Include core 3 channels always (IG/FB/TikTok) + LinkedIn/YouTube if active/weak or competitor-relevant
        if key in ("instagram", "facebook", "tiktok") or status != "missing" or comp_active_count > 0:
            channels_out.append(
                {
                    "platform": label,
                    "handle_or_url": handle_or_url[:180],
                    "status": status,
                    "observed_activity": observed,
                    "competitor_benchmark": benchmark,
                    "next_move": default_move,
                }
            )

    return {"channels": channels_out}


def build_paid_ads_intel(
    profile: BusinessProfile,
    site_signals: SiteTechSignals,
    candidate_competitors: list[dict[str, str]],
    comp_signal_map: dict[str, SiteTechSignals],
    paid_ad_citations: list[Citation],
    recommended_first_ad: str,
) -> dict[str, Any]:
    """Build strictly grounded, plain-English paid_ads intelligence from live ad tracking + public ad libraries."""
    smb_has_tracking = site_signals.has_meta_pixel or site_signals.has_tiktok_pixel
    smb_name_l = profile.business_name.lower()
    smb_lib_hit = any(
        ("facebook.com/ads/library" in c.url.lower() or "adstransparency.google.com" in c.url.lower())
        and (smb_name_l in f"{c.title} {c.snippet}".lower())
        for c in paid_ad_citations
    )

    if smb_has_tracking and smb_lib_hit:
        smb_signal = "Your website has ad visitor reminders installed and public ad library activity appeared."
    elif smb_has_tracking:
        smb_signal = "Your website has visitor ad-reminder tracking installed, ready to run local Instagram/Facebook campaigns."
    elif smb_lib_hit:
        smb_signal = "Public ad library listings appeared, but your website lacks visitor reminder tracking for follow-up ads."
    else:
        smb_signal = "No active Instagram, Facebook, or TikTok ad tracking found on your site, and no public ad library listings appeared."

    competitors_running: list[str] = []
    for comp in candidate_competitors:
        u = comp["url"]
        cname = comp["name"]
        sig = comp_signal_map.get(u)
        c_lib = any(
            ("facebook.com/ads/library" in c.url.lower() or "adstransparency.google.com" in c.url.lower())
            and cname.lower() in f"{c.title} {c.snippet}".lower()
            for c in paid_ad_citations
        )
        reasons: list[str] = []
        if sig and sig.has_meta_pixel:
            reasons.append("Instagram/Facebook ad reminders active")
        if sig and sig.has_tiktok_pixel:
            reasons.append("TikTok ad reminders active")
        if c_lib:
            reasons.append("public ad library listing seen")
        if reasons:
            competitors_running.append(f"{cname} ({', '.join(reasons)})")

    total_comps = max(1, len(candidate_competitors))
    if competitors_running and not smb_has_tracking:
        plain_verdict = (
            f"{len(competitors_running)} of {total_comps} local competitors show active paid-ad setup "
            f"while {profile.business_name} relies solely on organic visits."
        )
    elif competitors_running and smb_has_tracking:
        plain_verdict = (
            f"Both {profile.business_name} and {len(competitors_running)} of {total_comps} local competitors "
            f"have paid-ad tracking ready; sharper local offers and video hooks will win cheaper clicks."
        )
    elif not smb_has_tracking:
        plain_verdict = (
            f"Most local competitors in {profile.location} are not running systematic paid reminders yet — "
            f"a small €10/day local ad gives you an easy first-mover edge."
        )
    else:
        plain_verdict = (
            f"You are ahead of local peers on ad tracking; focus spend on promoting your highest-margin offer locally."
        )

    return {
        "smb_running_ads_signal": smb_signal,
        "competitors_running_ads": competitors_running[:5],
        "plain_verdict": plain_verdict,
        "recommended_first_ad": recommended_first_ad,
    }


def compute_channel_matrix(
    site_signals: SiteTechSignals,
    site_meta: dict[str, Any],
    local_visibility: dict[str, Any],
    google_maps: dict[str, Any],
    social_presence: dict[str, Any],
    paid_ads: dict[str, Any],
    comp_signal_map: dict[str, SiteTechSignals],
) -> list[dict[str, str]]:
    """
    Build the exact 6-row 'You vs. Local Competitors' channel scorecard (#69 contract).
    Status values strictly in {"Strong", "Active", "Partial", "Missing"}.
    """
    total_comps = max(1, len(comp_signal_map))
    comp_with_pay = sum(1 for s in comp_signal_map.values() if s.has_online_checkout)

    # 1. Google Maps
    has_gmaps_rating = "not clearly shown" not in str(google_maps.get("rating_summary") or "").lower()
    smb_rank = local_visibility.get("smb_rank")
    if smb_rank is not None and smb_rank <= 5 and has_gmaps_rating:
        gm_smb = "Strong"
    elif smb_rank is not None or has_gmaps_rating or site_meta.get("has_google_maps"):
        gm_smb = "Partial"
    else:
        gm_smb = "Missing"
    gm_comp = "Strong" if (local_visibility.get("competitors_in_top_10") or 0) >= 2 else "Active"
    gm_gap = str(google_maps.get("quick_fix") or "Keep hours, fresh photos, and direct booking link updated on Google.")

    # 2. Website & Online Buying
    has_subs = bool(site_meta.get("has_subscriptions"))
    if site_signals.has_online_checkout and has_subs:
        web_smb = "Strong"
        web_gap = "Online shop and repeat ordering are active; test seasonal bundles to lift order size."
    elif site_signals.has_online_checkout:
        web_smb = "Active"
        web_gap = "Online buying works; add a monthly club or gift bundle to capture repeat income."
    elif site_signals.has_booking_or_calendar:
        web_smb = "Partial"
        web_gap = f"Booking is live, but {comp_with_pay} of {total_comps} local peers let customers pay or buy gift cards online."
    else:
        web_smb = "Missing"
        web_gap = f"{comp_with_pay} of {total_comps} local peers let customers buy or pay online directly."
    web_comp = "Strong" if comp_with_pay >= max(1, total_comps // 2) else ("Active" if comp_with_pay > 0 else "Partial")

    # 3-5. Instagram, Facebook, TikTok from social_presence
    by_plat = {ch["platform"]: ch for ch in (social_presence.get("channels") or [])}

    def _trim_sentence(s: str, limit: int = 180) -> str:
        s = s.strip()
        if len(s) <= limit:
            return s
        cut = s[:limit].rsplit(" ", 1)[0].rstrip(" ,;:-")
        return f"{cut}."

    def _map_social_row(plat: str) -> dict[str, str]:
        ch = by_plat.get(plat) or {}
        st = ch.get("status", "missing")
        smb_st = "Active" if st == "active" else ("Partial" if st == "weak" else "Missing")
        comp_hits = sum(1 for s in comp_signal_map.values() if plat.lower() in s.social_links)
        comp_st = "Strong" if comp_hits >= max(2, total_comps // 2) else ("Partial" if comp_hits > 0 else "Missing")
        return {
            "channel": plat,
            "smb_status": smb_st,
            "competitor_status": comp_st,
            "gap_note": _trim_sentence(str(ch.get("next_move") or f"Build consistent local presence on {plat}.")),
        }

    # 6. Paid Ads
    smb_ads = site_signals.has_meta_pixel or site_signals.has_tiktok_pixel
    comp_ads_cnt = len(paid_ads.get("competitors_running_ads") or [])
    ads_smb = "Active" if smb_ads else "Missing"
    ads_comp = "Strong" if comp_ads_cnt >= 2 else ("Partial" if comp_ads_cnt == 1 else "Missing")
    ads_gap = _trim_sentence(str(paid_ads.get("recommended_first_ad") or "Test a small €10/day local ad promoting your main offer."))

    return [
        {"channel": "Google Maps", "smb_status": gm_smb, "competitor_status": gm_comp, "gap_note": _trim_sentence(gm_gap)},
        {"channel": "Website & Online Buying", "smb_status": web_smb, "competitor_status": web_comp, "gap_note": _trim_sentence(web_gap)},
        _map_social_row("Instagram"),
        _map_social_row("Facebook"),
        _map_social_row("TikTok"),
        {"channel": "Paid Ads", "smb_status": ads_smb, "competitor_status": ads_comp, "gap_note": ads_gap},
    ]


def compute_local_visibility(
    search_query: str,
    industry: str,
    location: str,
    target_domain: str,
    buyer_citations: list[Citation],
    candidate_competitors: list[dict[str, str]],
    site_signals: SiteTechSignals,
    site_meta: dict[str, Any],
) -> dict[str, Any]:
    """Deterministically compute 'When locals search for you' visibility & AI discovery readiness."""
    comp_names_by_domain = {extract_domain(c["url"]): c["name"] for c in candidate_competitors if c.get("url")}
    seen_domains: set[str] = set()
    ranked_domains: list[tuple[int, str, str]] = []

    for cit in buyer_citations:
        d = extract_domain(cit.url)
        if not d or d in seen_domains:
            continue
        seen_domains.add(d)
        rank = len(ranked_domains) + 1
        ranked_domains.append((rank, d, cit.title))
        if len(ranked_domains) >= 10:
            break

    smb_rank: int | None = None
    top_ranking_competitors: list[dict[str, Any]] = []
    for rank, dom, title in ranked_domains:
        if target_domain and dom == target_domain:
            smb_rank = rank
        elif dom in comp_names_by_domain:
            top_ranking_competitors.append(
                {"name": comp_names_by_domain[dom], "domain": dom, "rank": rank}
            )

    seo_audit = site_meta.get("seo_audit") or {}
    sitemap = site_meta.get("sitemap") or {}
    ai_search_ready = bool(
        site_signals.reachable
        and seo_audit.get("is_indexable", True)
        and not site_meta.get("js_only_spa")
        and not sitemap.get("blocked_ai_search_bots")
    )

    comps_in_top_10 = len(top_ranking_competitors)
    if smb_rank is not None:
        if comps_in_top_10 > 0:
            plain_summary = (
                f"When locals search for {industry} in {location}, your site appears at #{smb_rank} "
                f"alongside {comps_in_top_10} nearby competitor{'s' if comps_in_top_10 != 1 else ''} in the top 10."
            )
        else:
            plain_summary = f"When locals search for {industry} in {location}, your site appears at #{smb_rank} in the top 10."
    else:
        if comps_in_top_10 > 0:
            plain_summary = (
                f"When locals search for {industry} in {location}, {comps_in_top_10} nearby "
                f"competitor{'s' if comps_in_top_10 != 1 else ''} appear in the top 10 while your site does not."
            )
        else:
            plain_summary = (
                f"When locals search for {industry} in {location}, your site did not appear in the top 10 results."
            )

    return {
        "search_query": search_query,
        "smb_rank": smb_rank,
        "competitors_in_top_10": comps_in_top_10,
        "top_ranking_competitors": top_ranking_competitors[:5],
        "ai_search_ready": ai_search_ready,
        "plain_summary": plain_summary,
    }


def compute_health_pillars(
    site_signals: SiteTechSignals,
    site_meta: dict[str, Any],
    local_visibility: dict[str, Any],
    review_intel: dict[str, Any],
    comp_with_pay: int,
    total_comps: int,
) -> list[dict[str, Any]]:
    """Compute 5 plain-English 0–100 Business Health Pillars matching the #61 shared contract."""
    seo_audit = site_meta.get("seo_audit") or {}
    seo_issues: list[str] = seo_audit.get("seo_issues") or []
    domain_age_years = (site_meta.get("domain_age") or {}).get("age_years")
    sitemap_count = int((site_meta.get("sitemap") or {}).get("sitemap_url_count") or 0)
    has_subs = bool(site_meta.get("has_subscriptions"))

    # 1. Getting found on Google & AI
    gf = 45
    smb_rank = local_visibility.get("smb_rank")
    if smb_rank is not None:
        gf += 30 if smb_rank <= 3 else (22 if smb_rank <= 6 else 14)
    if local_visibility.get("ai_search_ready"):
        gf += 12
    if sitemap_count >= 10:
        gf += 8
    if seo_audit.get("is_indexable", True) is False:
        gf -= 35
    if any(i.startswith(("missing-meta-description", "meta-description-too-long", "missing-h1", "thin-content")) for i in seo_issues):
        gf -= 10
    gf = max(15, min(96, gf))
    if smb_rank is not None and smb_rank <= 5:
        gf_verdict = f"Visible at #{smb_rank} in local search; tightening your Google snippet can win more clicks."
    elif not local_visibility.get("ai_search_ready"):
        gf_verdict = "Harder for Google and AI assistants to read your site cleanly; fixing page structure boosts discovery."
    else:
        gf_verdict = "Not in the top 10 when locals search for your service; stronger Google text and local terms will help."

    # 2. Website first impression
    fi = 30
    if site_signals.reachable:
        fi += 25
    if site_signals.has_ssl:
        fi += 12
    if site_signals.has_mobile_viewport:
        fi += 12
    resp_ms = seo_audit.get("response_time_ms") or 0
    if 0 < resp_ms <= 1200:
        fi += 10
    elif resp_ms > 1800:
        fi -= 10
    if seo_audit.get("has_og_image"):
        fi += 8
    if site_signals.has_pricing_page:
        fi += 8
    if seo_audit.get("images_missing_alt", 0) > 0:
        fi -= 5
    fi = max(15, min(96, fi))
    if not site_signals.reachable:
        fi_verdict = "Your website could not be opened reliably as a first-time visitor."
    elif not seo_audit.get("has_og_image"):
        fi_verdict = "Clean site on phones, but links shared on WhatsApp or Facebook show no preview photo."
    elif not site_signals.has_pricing_page:
        fi_verdict = "Site loads cleanly, but visitors have to hunt for clear prices upfront."
    else:
        fi_verdict = "Fast, mobile-friendly site with clear offers and prices visible."

    # 3. Making it easy to buy or book
    be = 20
    if site_signals.has_online_checkout:
        be += 42
    if site_signals.has_booking_or_calendar:
        be += 22
    if has_subs:
        be += 16
    if len(site_signals.detected_payment_providers) >= 2:
        be += 6
    be = max(15, min(96, be))
    if not site_signals.has_online_checkout and site_signals.has_booking_or_calendar:
        be_verdict = "Online booking is live, but customers cannot pay online or buy gift cards/packages yet."
    elif not site_signals.has_online_checkout:
        be_verdict = f"No online checkout yet while {comp_with_pay} of {max(1, total_comps)} local peers take online payments."
    elif not has_subs:
        be_verdict = "Single online purchases work well; adding a repeat club or bundle unlocks steady monthly income."
    else:
        be_verdict = "Easy to buy and reorder online with recurring options already active."

    # 4. Customer trust & reviews
    ct = 46
    if site_signals.has_ssl:
        ct += 10
    if isinstance(domain_age_years, int) and domain_age_years >= 5:
        ct += 16
    elif isinstance(domain_age_years, int) and domain_age_years >= 2:
        ct += 8
    if review_intel.get("smb_praise"):
        ct += 14
    if site_meta.get("has_tel_link") or site_meta.get("has_google_maps"):
        ct += 8
    if review_intel.get("smb_complaints"):
        ct -= 6
    ct = max(20, min(96, ct))
    if isinstance(domain_age_years, int) and domain_age_years >= 5 and review_intel.get("smb_praise"):
        ct_verdict = f"Established {domain_age_years}-year track record with positive customer feedback; showcase top quotes near your offers."
    elif review_intel.get("smb_praise"):
        ct_verdict = "Customers praise your quality; putting real review quotes on your homepage will convert more visitors."
    else:
        ct_verdict = "Build stronger local proof by collecting fresh Google reviews and displaying them near your prices."

    # 5. Social media & marketing
    ms = 30
    social_cnt = len(site_signals.social_links)
    ms += min(24, social_cnt * 10)
    if site_signals.has_newsletter_or_lead_capture:
        ms += 18
    if site_signals.has_meta_pixel or site_signals.has_tiktok_pixel:
        ms += 16
    if site_signals.has_google_analytics:
        ms += 8
    ms = max(18, min(95, ms))
    if not site_signals.has_newsletter_or_lead_capture and not (site_signals.has_meta_pixel or site_signals.has_tiktok_pixel):
        ms_verdict = "No email signup or visitor reminder setup yet, so most people who leave never hear from you again."
    elif not (site_signals.has_meta_pixel or site_signals.has_tiktok_pixel):
        ms_verdict = "Good customer list foundation; adding simple reminders for recent site visitors can bring back lost sales."
    else:
        ms_verdict = "Active social channels and audience tracking ready to scale local campaigns."

    return [
        {"id": "getting_found", "label": "Getting found on Google & AI", "score": gf, "verdict": gf_verdict},
        {"id": "first_impression", "label": "Website first impression", "score": fi, "verdict": fi_verdict},
        {"id": "buying_ease", "label": "Making it easy to buy or book", "score": be, "verdict": be_verdict},
        {"id": "customer_trust", "label": "Customer trust & reviews", "score": ct, "verdict": ct_verdict},
        {"id": "marketing_social", "label": "Social media & marketing", "score": ms, "verdict": ms_verdict},
    ]


def build_deterministic_audit(
    profile: BusinessProfile,
    site_signals: SiteTechSignals,
    site_meta: dict[str, Any],
    candidate_competitors: list[dict[str, str]],
    comp_signal_map: dict[str, SiteTechSignals],
    all_citations: list[Citation],
) -> dict[str, Any]:
    """
    Plain-English, business-adapted deterministic fallback if upstream LLMs time out.
    Dynamically tailors all 5 cards to the SMB's actual industry, offerings, website findings, and local competitors.
    """
    comp_with_pay = sum(1 for s in comp_signal_map.values() if s.has_online_checkout)
    total_comps = max(1, len(comp_signal_map))
    comp_names = ", ".join(c["name"] for c in candidate_competitors[:3]) or f"local {profile.industry} competitors"
    missing_online_payments = not site_signals.has_online_checkout
    missing_subscriptions = not bool(site_meta.get("has_subscriptions"))
    primary_offering = profile.core_offerings[0] if profile.core_offerings else profile.industry
    plain_seo_issues = (site_meta.get("seo_audit") or {}).get("seo_issues_plain") or []

    starter_product = build_default_starter_product(profile, missing_online_payments, missing_subscriptions)
    price = starter_product["price_eur"]

    # Card 1 adapts cleanly to whether the business already sells online
    if missing_online_payments:
        card1 = ImprovementCard(
            id="imp-1",
            rank=1,
            title=f"Let customers buy '{starter_product['name']}' online",
            category="Payments & Checkout",
            severity="critical",
            short_hook=f"{comp_with_pay} of {total_comps} local competitors ({comp_names}) already let customers pay online while your site cannot take orders directly.",
            estimated_monthly_impact_label=f"+€{price * 20:,} – €{price * 45:,} / mo",
            diagnosis=(
                f"When we visited {profile.website_url}, customers had no way to pay online or purchase "
                f"a gift card or prepaid package right away."
            ),
            competitor_proof=f"{comp_with_pay} of {total_comps} nearby competitors ({comp_names}) already let visitors purchase online 24/7.",
            why_it_matters="Many local customers browse in the evening or buy gifts last minute. Letting them pay in 30 seconds captures sales that otherwise walk away.",
            action_steps=[
                f"Turn '{starter_product['name']}' into a simple €{price} ready-to-buy online offer.",
                "Place the 'Buy online' button right at the top of your homepage and in your Instagram bio.",
                "Offer instant email delivery for gift buyers and clear redemption instructions.",
                "Share the link with past customers ahead of holidays and weekends.",
            ],
            revenue_math=RevenueImpactMath(
                monthly_uplift_low_eur=price * 20,
                monthly_uplift_high_eur=price * 45,
                payback_days=7,
                formula_explanation=f"Selling 20 to 45 '{starter_product['name']}' orders a month at €{price} brings +€{price * 20:,} to €{price * 45:,}/month.",
                confidence="high",
            ),
            effort="quick_win",
            time_to_ship="1 afternoon",
            partner_recommendation=match_partner_recommendation("Payments & Checkout", "online checkout gift card", comp_with_pay, total_comps),
            citations=all_citations[:3],
        )
    else:
        card1 = ImprovementCard(
            id="imp-1",
            rank=1,
            title=f"Launch a monthly '{starter_product['name']}'",
            category="Retention",
            severity="critical",
            short_hook=f"Customers can buy once from {profile.business_name}, but adding a simple monthly repeat option turns one-time buyers into steady monthly income.",
            estimated_monthly_impact_label=f"+€{price * 25:,} – €{price * 60:,} / mo",
            diagnosis=f"Your online shop already handles single orders well, but there is no easy way for regulars to subscribe automatically for {primary_offering}.",
            competitor_proof=f"Category peers like {comp_names} use repeat bundles and automatic monthly plans to keep loyal customers coming back without re-advertising.",
            why_it_matters="Keeping an existing customer costs a fraction of finding a new one, and predictable monthly orders smooth out quiet weeks.",
            action_steps=[
                f"Create '{starter_product['name']}' at €{price}/month with a simple 'pause or cancel anytime' promise.",
                "Add a small member perk such as free delivery or early access to seasonal specials.",
                "Invite your recent buyers via email and packing slips to switch to the monthly plan.",
            ],
            revenue_math=RevenueImpactMath(
                monthly_uplift_low_eur=price * 25,
                monthly_uplift_high_eur=price * 60,
                payback_days=10,
                formula_explanation=f"Signing up 25 to 60 regular customers at €{price}/month creates +€{price * 25:,} to €{price * 60:,}/month in steady recurring sales.",
                confidence="high",
            ),
            effort="quick_win",
            time_to_ship="2 days",
            partner_recommendation=match_partner_recommendation("Retention", "monthly subscription", comp_with_pay, total_comps),
            citations=all_citations[:3],
        )

    # Card 2: Website / Google discovery & link sharing fixes tailored to actual plain_seo_issues
    seo_detail = " ".join(plain_seo_issues[:2]) if plain_seo_issues else (
        f"Your homepage does not clearly explain your top {primary_offering} offers and {profile.location} location for Google searchers."
    )
    card2 = ImprovementCard(
        id="imp-2",
        rank=2,
        title=f"Fix how {profile.business_name} looks on Google & WhatsApp",
        category="Website UX",
        severity="high",
        short_hook=f"Fixing how your link previews on Google, WhatsApp, and Instagram brings more local {profile.location} buyers straight to your door.",
        estimated_monthly_impact_label="+€650 – €1,500 / mo",
        diagnosis=seo_detail,
        competitor_proof=f"Top local peers ({comp_names}) show crisp headlines, clear service descriptions, and appealing preview photos when customers search or share links.",
        why_it_matters="Most first impressions happen on Google Maps or when a friend forwards your link in WhatsApp — a blank preview or vague snippet costs free walk-in and online clicks.",
        action_steps=[
            f"Write one clear 2-line Google description naming your top {primary_offering} and your neighborhood in {profile.location}.",
            "Set a bright, appetizing preview photo so links shared on WhatsApp, Facebook, and Instagram look inviting.",
            "Add clear photo labels and one bold main headline at the top of your homepage.",
        ],
        revenue_math=RevenueImpactMath(
            monthly_uplift_low_eur=650,
            monthly_uplift_high_eur=1500,
            payback_days=14,
            formula_explanation="Turning 10 to 25 extra local Google searchers per month into paying customers adds roughly €650 to €1,500/month with zero ad spend.",
            confidence="medium",
        ),
        effort="quick_win",
        time_to_ship="1 afternoon",
        partner_recommendation=match_partner_recommendation("Website UX", "website clarity google discovery"),
        citations=all_citations[:2],
    )

    # Card 3: Pricing / Gift / Bundle packaging tailored to offering
    card3 = ImprovementCard(
        id="imp-3",
        rank=3,
        title=f"Package your bestselling {primary_offering} into bundles",
        category="Pricing & Offers",
        severity="high",
        short_hook=f"Bundling your most popular {primary_offering} with a clear gift or multi-pack option lifts what each customer spends per visit.",
        estimated_monthly_impact_label="+€750 – €1,800 / mo",
        diagnosis=(
            "Your website currently does not display clear prices or packaged bundles upfront, forcing buyers to guess."
            if not site_signals.has_pricing_page
            else f"Your prices are visible, but grouping popular items into gift sets or multi-packs makes it easier for customers to spend a little more."
        ),
        competitor_proof=f"Leading competitors ({comp_names}) use seasonal gift bundles and ready-made packages to raise each customer's basket size.",
        why_it_matters="Customers love simple ready-made choices — especially for gifts and first visits — and bundles lift average spend without extra marketing effort.",
        action_steps=[
            f"Create one entry bundle and one gift/family bundle built around your highest-margin {primary_offering}.",
            "Show exact Euro prices clearly next to what is included so buyers never have to call to ask.",
            "Feature the bundle at checkout or reception as an easy add-on.",
        ],
        revenue_math=RevenueImpactMath(
            monthly_uplift_low_eur=750,
            monthly_uplift_high_eur=1800,
            payback_days=14,
            formula_explanation="Adding €15–€25 to 50 to 75 monthly customer orders through ready-made bundles brings +€750 to €1,800/month.",
            confidence="medium",
        ),
        effort="quick_win",
        time_to_ship="2 days",
        partner_recommendation=match_partner_recommendation("Pricing & Offers", "bundle pricing offers"),
        citations=all_citations[:2],
    )

    # Card 4: Follow-up & repeat customer list
    card4 = ImprovementCard(
        id="imp-4",
        rank=4,
        title="Stay in touch with past customers & visitors",
        category="Ads & Growth",
        severity="opportunity",
        short_hook=f"Most people who visit {profile.website_url} leave without buying — simple reminders and a customer list bring them back when they are ready.",
        estimated_monthly_impact_label="+€600 – €1,400 / mo",
        diagnosis=(
            "Your site currently has no email signup offer and no way to gently remind past website visitors on Instagram or Facebook."
            if not site_signals.has_newsletter_or_lead_capture
            else "You collect email signups, but pairing your list with gentle Instagram/Facebook reminders for recent website visitors can recover many lost orders."
        ),
        competitor_proof=f"Active {profile.industry} businesses ({comp_names}) offer a small first-order welcome perk to build a direct customer list they own.",
        why_it_matters="Reaching someone who already visited your website or bought from you once is far cheaper and converts much better than advertising to strangers.",
        action_steps=[
            "Add a friendly welcome perk (e.g. €5 off or a free bonus item) for joining your customer list.",
            "Send one short monthly email showcasing new arrivals, seasonal specials, or open booking slots.",
            "Run a small €5–€10/day local reminder ad on Instagram showing real photos and customer reviews to recent site visitors.",
        ],
        revenue_math=RevenueImpactMath(
            monthly_uplift_low_eur=600,
            monthly_uplift_high_eur=1400,
            payback_days=20,
            formula_explanation="Bringing back 15 to 30 past visitors or customers each month adds roughly €600 to €1,400/month.",
            confidence="medium",
        ),
        effort="quick_win",
        time_to_ship="2–3 days",
        partner_recommendation=match_partner_recommendation("Ads & Growth", "customer list reminder"),
        citations=all_citations[1:4],
    )

    # Card 5: Local Google Reviews & Bilingual / Local Visibility
    card5 = ImprovementCard(
        id="imp-5",
        rank=5,
        title=f"Win more {profile.location} searchers via fresh reviews",
        category="Competitor Copy",
        severity="opportunity",
        short_hook=f"Asking happy customers for a quick Google review and posting local photos pushes {profile.business_name} above nearby rivals on Google Maps.",
        estimated_monthly_impact_label="+€500 – €1,200 / mo",
        diagnosis=f"Local buyers in {profile.location} compare Google Maps ratings and recent photos before choosing between {profile.business_name} and {comp_names}.",
        competitor_proof=f"Top-performing {profile.industry} spots in {profile.location} consistently turn happy visits into fresh 5-star reviews and real customer photos.",
        why_it_matters="Fresh reviews directly boost where you appear on Google Maps and immediately reassure first-time buyers.",
        action_steps=[
            "Place a simple QR code at the counter or inside every receipt email linking straight to your Google review box.",
            "Reply warmly to every review within 48 hours and upload 3 fresh behind-the-scenes photos to Google Maps each month.",
            "Reuse your best customer quotes on your homepage and Instagram posts.",
        ],
        revenue_math=RevenueImpactMath(
            monthly_uplift_low_eur=500,
            monthly_uplift_high_eur=1200,
            payback_days=21,
            formula_explanation="Capturing 10 to 20 extra new customers a month from higher Google Maps visibility adds +€500 to €1,200/month.",
            confidence="directional",
        ),
        effort="medium",
        time_to_ship="1 week",
        partner_recommendation=match_partner_recommendation("Competitor Copy", "local visibility reviews"),
        citations=all_citations[:2],
    )

    cards = [card1, card2, card3, card4, card5]

    competitors = [
        CompetitorRecord(
            name=c["name"],
            website_url=c["url"],
            positioning=f"Direct local competitor in {profile.industry}",
            pricing_summary="Public prices shown on website" if comp_signal_map[c["url"]].has_pricing_page else "Prices shared on request",
            has_online_payments=comp_signal_map[c["url"]].has_online_checkout,
            has_subscriptions_or_bundles=comp_signal_map[c["url"]].has_online_checkout,
            has_active_ads_or_social=comp_signal_map[c["url"]].has_meta_pixel or bool(comp_signal_map[c["url"]].social_links),
            key_advantage=(
                "Lets customers pay and buy online directly"
                if comp_signal_map[c["url"]].has_online_checkout
                else "Strong local presence in search results"
            ),
            weakness="Opportunity to beat them with clearer offers, warmer storytelling, and faster customer service",
        )
        for c in candidate_competitors
        if c["url"] in comp_signal_map
    ]

    changes = [
        CompetitorChangeSignal(
            competitor_name=competitors[0].name if competitors else "Top Local Competitor",
            competitor_url=competitors[0].website_url if competitors else profile.website_url,
            timeframe="Over the past year",
            what_changed="Made popular packages and gift offers easy to buy online with clear prices",
            observed_outcome="Lower buying friction on mobile phones and stronger holiday/gift sales",
            verdict="copy",
            recommended_action=f"Put '{starter_product['name']}' online at €{price} so customers can buy in under a minute.",
            evidence_urls=[competitors[0].website_url] if competitors else [],
        ),
        CompetitorChangeSignal(
            competitor_name=competitors[1].name if len(competitors) > 1 else "Local Peer",
            competitor_url=competitors[1].website_url if len(competitors) > 1 else profile.website_url,
            timeframe="Over the past year",
            what_changed="Kept pricing hidden behind phone calls and contact forms",
            observed_outcome="Slower response times and lost evening/weekend inquiries",
            verdict="avoid",
            recommended_action="Show your starting prices clearly on your website so interested buyers feel confident reaching out or buying right away.",
            evidence_urls=[competitors[1].website_url] if len(competitors) > 1 else [],
        ),
    ]

    trends = [
        MarketingTrendInsight(
            channel="Instagram",
            trend_title="Real Behind-the-Scenes & Clear Price Posts",
            what_is_working=f"Short 15-second phone videos showing your real team, craft, and exact price outperform polished ads in {profile.industry}.",
            concrete_hook_or_campaign=f'"Here is what goes into {primary_offering} at {profile.business_name} — and how you can grab yours this week."',
            evidence_urls=[c.url for c in all_citations[:2]],
        ),
        MarketingTrendInsight(
            channel="Google Search",
            trend_title="Local Buyers Filtering for Instant Online Options",
            what_is_working=f"People searching in {profile.location} strongly favor businesses with fresh reviews, clear prices, and instant online booking or gift cards.",
            concrete_hook_or_campaign="Add your starter offer and fresh customer photos directly to your Google Business Profile.",
            evidence_urls=[c.url for c in all_citations[:2]],
        ),
        MarketingTrendInsight(
            channel="TikTok",
            trend_title="Quick Process Clips & Local Storytelling",
            what_is_working="Authentic 20-second clips showing before/after results or daily craft earn local shares and saves.",
            concrete_hook_or_campaign="Film a 3-clip reel of your bestselling service/product and link directly to your offer in bio.",
            evidence_urls=[c.url for c in all_citations[1:3]],
        ),
    ]

    total_low = sum(c.revenue_math.monthly_uplift_low_eur for c in cards if c.revenue_math)
    total_high = sum(c.revenue_math.monthly_uplift_high_eur for c in cards if c.revenue_math)

    return {
        "overall_growth_score": profile.online_readiness_score,
        "executive_summary": (
            f"We compared {profile.business_name} against {len(competitors)} local competitors ({comp_names}) "
            f"and found roughly €{total_low:,} to €{total_high:,} per month in realistic growth opportunities. "
            f"Your single fastest win is launching '{starter_product['name']}' (€{price}) while tightening how your website "
            f"shows up on Google and WhatsApp."
        ),
        "improvements": cards,
        "competitors": competitors,
        "competitor_changes": changes,
        "marketing_trends": trends,
        "suggested_starter_product": starter_product,
        "review_intelligence": {"smb_praise": [], "smb_complaints": [], "competitor_weaknesses": []},
        "price_benchmark": _normalize_price_benchmark({}, profile, competitors),
        "google_maps": _normalize_google_maps({}, profile, competitors),
        "recommended_first_ad": (
            f"Test a €10/day local radius ad in {profile.location} promoting '{starter_product['name']}' "
            f"(€{price}) with a direct link to buy or book."
        ),
    }
