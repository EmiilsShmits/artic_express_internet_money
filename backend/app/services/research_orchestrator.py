from __future__ import annotations

import asyncio
from datetime import datetime, timezone
from typing import Any, Awaitable, Callable
from urllib.parse import urlparse

from app.config import Settings
from app.models import (
    AuditSummaryMetrics,
    BrainQuestionResponse,
    BusinessProfile,
    Citation,
    CompetitorChangeSignal,
    CompetitorRecord,
    FullAuditReport,
    ImprovementCard,
    MarketingTrendInsight,
    MemoTurn,
    ProgressEvent,
    ResearchModule,
    ResearchStartRequest,
    SiteTechSignals,
)
from app.services.audit_fallback import (
    build_deterministic_audit,
    build_paid_ads_intel,
    build_social_presence_intel,
    compute_channel_matrix,
    compute_health_pillars,
    compute_local_visibility,
    is_placeholder,
    normalize_llm_synthesis,
    safe_int,
)
from app.services.audit_prompts import (
    COMPETITOR_SELECT_SYSTEM_PROMPT,
    MEMO_DETECTIVE_SYSTEM_PROMPT,
    PROFILE_SYSTEM_PROMPT,
    build_audit_synthesis_prompts,
    build_competitor_select_user_prompt,
    build_exec_verdict_prompts,
    build_memo_detective_user_prompt,
    build_profile_user_prompt,
)
from app.services.keenable_client import KeenableResearchClient
from app.services.llm_router import LLMRouter
from app.services.seo_signals import discover_sitemap_key_urls, lookup_domain_age_rdap
from app.services.site_xray import (
    enrich_signals_from_markdown,
    extract_domain,
    inspect_site_signals_detailed,
    is_social_only_url,
    normalize_url,
)

EmitFn = Callable[[ProgressEvent], Awaitable[None]]

# Comprehensive blocklist so competitor discovery never pulls virtual offices, directories,
# review aggregators, booking marketplaces, or news/social pages instead of real direct competitors.
AGGREGATOR_DOMAINS = {
    "facebook.com",
    "fb.com",
    "instagram.com",
    "tiktok.com",
    "linkedin.com",
    "youtube.com",
    "youtu.be",
    "twitter.com",
    "x.com",
    "pinterest.com",
    "reddit.com",
    "medium.com",
    "wikipedia.org",
    "yelp.com",
    "tripadvisor.com",
    "tripadvisor.fi",
    "trustpilot.com",
    "g2.com",
    "capterra.com",
    "glassdoor.com",
    "crunchbase.com",
    "clutch.co",
    "goodfirms.co",
    "sortlist.com",
    "yellowpages.com",
    "finder.fi",
    "fonecta.fi",
    "asiakastieto.fi",
    "kauppalehti.fi",
    "ytj.fi",
    "yritystele.fi",
    "vainu.io",
    "proff.fi",
    "suomi24.fi",
    "suomiguide.fi",
    "suomenparas.com",
    "regus.com",
    "iwgplc.com",
    "wework.com",
    "spacesworks.com",
    "davincivirtual.com",
    "oikotie.fi",
    "etuovi.com",
    "myhelsinki.fi",
    "visitfinland.com",
    "visithelsinki.fi",
    "wolt.com",
    "foodora.fi",
    "timma.fi",
    "timma.com",
    "vello.fi",
    "booksalon.fi",
    "booksalon.com",
    "slotti.fi",
    "avoinna24.fi",
    "varaaheti.fi",
    "johku.com",
    "fresha.com",
    "treatwell.fi",
    "treatwell.co.uk",
    "booksy.com",
    "tableonline.fi",
    "quandoo.fi",
    "amazon.com",
    "amazon.de",
    "ebay.com",
    "etsy.com",
    "bloomberg.com",
    "forbes.com",
    "hs.fi",
    "yle.fi",
    "is.fi",
    "iltalehti.fi",
    "mtvuutiset.fi",
    "talouselama.fi",
}

PRIORITY_EXCLUDE_DOMAINS = [
    "regus.com",
    "finder.fi",
    "fonecta.fi",
    "asiakastieto.fi",
    "tripadvisor.com",
    "tripadvisor.fi",
    "yelp.com",
    "trustpilot.com",
    "facebook.com",
    "instagram.com",
    "linkedin.com",
    "wikipedia.org",
    "myhelsinki.fi",
    "wolt.com",
    "timma.fi",
    "booksalon.fi",
    "vello.fi",
    "kauppalehti.fi",
    "reddit.com",
]


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _is_blocked_competitor_domain(domain: str) -> bool:
    d = domain.lower().strip()
    if not d:
        return True
    return any(d == agg or d.endswith(f".{agg}") for agg in AGGREGATOR_DOMAINS)


def _derive_brand_hint(req: ResearchStartRequest, target_url: str, target_domain: str) -> str:
    if req.business_name and req.business_name.strip():
        return req.business_name.strip()
    if is_social_only_url(target_url):
        path_parts = [p for p in urlparse(target_url).path.strip("/").split("/") if p]
        if path_parts:
            return path_parts[0].lstrip("@").replace(".", " ").replace("_", " ").replace("-", " ").title()
    if target_domain:
        return target_domain.split(".")[0].replace("-", " ").title()
    return "Target SMB"


def _dedupe_citations(citations: list[Citation], limit: int = 35) -> list[Citation]:
    seen: set[str] = set()
    out: list[Citation] = []
    for c in citations:
        if not c.url or c.url in seen:
            continue
        seen.add(c.url)
        out.append(c)
        if len(out) >= limit:
            break
    return out


class SMBResearchOrchestrator:
    """
    6-phase multi-agent SMB deep research engine:
      1. Target SMB Site X-Ray + Open-SEO Signals + Sitemap/RDAP + Keenable Fetch Markdown Merge
      2. Bilingual Smart Competitor Discovery + Sitemap Key-Page Prompt Fetch + Parallel Competitor X-Ray
      3. Keenable Time Machine Competitor Change Intelligence (Copy vs. Avoid)
      4. Niche Ads, Meta/TikTok Creative Angles & Demand Trend Radar
      5. Dual-Track Verda (kimi-k3-1-pro + deepseek-4-1-flash-1017) / Claude (claude-opus-5-5) CFO Translator
      6. On-Demand Company Brain (MeMo 3-Turn Detective-Witness Q&A — trained ONLY for €49/mo subscribers)
    """

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.keenable = KeenableResearchClient(settings)
        self.llm = LLMRouter(settings)

    async def run_audit(
        self,
        job_id: str,
        req: ResearchStartRequest,
        emit: EmitFn,
    ) -> tuple[FullAuditReport, str]:
        t0 = datetime.now(timezone.utc)
        target_url = normalize_url(req.website_url)
        target_domain = extract_domain(target_url)
        social_only = is_social_only_url(target_url)
        enabled_modules = set(req.modules or list(ResearchModule))
        all_citations: list[Citation] = []

        async def log(
            stage: str,
            message: str,
            pct: int,
            provider: str = "orchestrator",
            detail: dict[str, Any] | None = None,
        ) -> None:
            await emit(
                ProgressEvent(
                    timestamp=_now_iso(),
                    stage=stage,
                    message=message,
                    progress_pct=pct,
                    provider=provider,
                    detail=detail,
                )
            )

        # ------------------------------------------------------------------
        # PHASE 1: Target X-Ray + Open-SEO + Sitemap/RDAP + Keenable Fetch
        # ------------------------------------------------------------------
        await log(
            "xray",
            f"Checking {target_domain or target_url} as a first-time customer…",
            6,
            "orchestrator",
        )

        brand_hint = _derive_brand_hint(req, target_url, target_domain)
        extra_channels_str = " ".join(f"{c.type}:{c.value}" for c in req.channels if c.value)

        if social_only:
            search_brand_q = f'"{brand_hint}" {req.location or ""} {req.industry or ""} reviews pricing services'.strip()
            search_social_q = f'"{brand_hint}" instagram OR facebook OR tiktok OR website {req.location or ""}'.strip()
            fetch_coro = asyncio.sleep(0, result={})
            sitemap_coro = asyncio.sleep(0, result={"sitemap_url_count": 0, "discovered_key_urls": []})
            rdap_coro = asyncio.sleep(0, result={})
        else:
            search_brand_q = (
                f'"{brand_hint}" OR site:{target_domain} '
                f"reviews OR arvostelut OR pricing OR hinnasto OR products OR tuotteet"
            )
            search_social_q = (
                f'"{brand_hint}" instagram OR facebook OR tiktok OR trustpilot {req.location or ""}'.strip()
            )
            fetch_coro = self.keenable.fetch_pages([target_url], max_chars=9000, include_links=35)
            sitemap_coro = discover_sitemap_key_urls(target_url, timeout_sec=3.0)
            rdap_coro = lookup_domain_age_rdap(target_domain, timeout_sec=3.0)

        search_reviews_q = (
            f'"{brand_hint}" {req.location or ""} '
            f"(reviews OR arvostelut OR kokemuksia OR trustpilot OR suosittelen OR huono)"
        ).strip()
        search_gmaps_q = (
            f'"{brand_hint}" {req.location or ""} '
            f'("google maps" OR arvostelut OR reviews OR rating OR aukioloajat OR "opening hours")'
        ).strip()

        (
            (site_signals, site_meta),
            fetched_target,
            sitemap_info,
            target_rdap,
            (c_brand, ctx_brand),
            (c_soc, ctx_soc),
            (c_rev_target, ctx_rev_target),
            (c_gmaps_target, ctx_gmaps_target),
        ) = await asyncio.gather(
            inspect_site_signals_detailed(target_url),
            fetch_coro,
            sitemap_coro,
            rdap_coro,
            self.keenable.search(search_brand_q, max_results=6),
            self.keenable.search(search_social_q, max_results=5),
            self.keenable.search(search_reviews_q, max_results=5),
            self.keenable.search(search_gmaps_q, max_results=4),
        )
        all_citations.extend(c_brand + c_soc + c_rev_target + c_gmaps_target)

        target_page: dict[str, Any] = {}
        if isinstance(fetched_target, dict) and fetched_target:
            target_page = fetched_target.get(target_url) or next(iter(fetched_target.values()))
        target_md = str(target_page.get("content") or "")
        target_links = target_page.get("links") or []
        target_title = str(target_page.get("title") or "")

        site_signals, site_meta = enrich_signals_from_markdown(
            site_signals,
            site_meta,
            markdown=target_md,
            links=target_links,
            page_title=target_title,
        )
        site_meta["sitemap"] = sitemap_info if isinstance(sitemap_info, dict) else {}
        site_meta["domain_age"] = target_rdap if isinstance(target_rdap, dict) else {}

        discovered_key_urls: list[str] = [
            u for u in (site_meta["sitemap"].get("discovered_key_urls") or [])
            if u.rstrip("/") != target_url.rstrip("/")
        ][:2]

        await log(
            "profile",
            "Understanding what you sell, your pricing, and how new customers find you…",
            18,
            "keenable",
            detail={
                "reachable": site_signals.reachable,
                "is_social_only": social_only,
                "js_only_spa": bool(site_meta.get("js_only_spa")),
                "has_online_checkout": site_signals.has_online_checkout,
                "payment_providers": site_signals.detected_payment_providers,
                "cms_stack": site_signals.cms_or_stack,
                "discovered_key_urls": discovered_key_urls,
            },
        )

        profile, local_search_terms = await self._build_business_profile(
            req=req,
            target_url=target_url,
            brand_hint=brand_hint,
            site_signals=site_signals,
            site_meta=site_meta,
            target_md=target_md,
            brand_ctx=f"{ctx_brand}\n{ctx_soc}\nUser channels: {extra_channels_str}",
        )

        missing_online_payments = not site_signals.has_online_checkout
        missing_subscriptions = not bool(site_meta.get("has_subscriptions"))

        # ------------------------------------------------------------------
        # PHASE 2: Bilingual Smart Competitor Discovery + Sitemap Subpages Fetch
        # ------------------------------------------------------------------
        await log(
            "competitors",
            f"Finding your closest local competitors in {profile.location}…",
            28,
            "keenable",
        )

        exclude_list = [d for d in [target_domain, *PRIORITY_EXCLUDE_DOMAINS] if d]
        comp_objective = (
            f"Find official homepages of direct competing {profile.industry} businesses in {profile.location}. "
            f"Return real competing business websites, NOT directories, virtual offices, coworking spaces, "
            f"tourism guides, delivery apps, or social media profiles."
        )

        comp_q1 = f"{profile.industry} {profile.location} official website pricing OR shop"
        comp_q2 = f'alternatives OR competitors to "{profile.business_name}" {profile.industry} {profile.location}'

        comp_tasks = [
            self.keenable.search(comp_q1, max_results=8, objective=comp_objective, exclude_domains=exclude_list),
            self.keenable.search(comp_q2, max_results=6, objective=comp_objective, exclude_domains=exclude_list),
        ]

        local_q = ""
        if local_search_terms:
            local_q = f"{local_search_terms[0]} {profile.location}"
        elif site_meta.get("detected_language") == "fi" or "finland" in profile.location.lower() or "helsinki" in profile.location.lower():
            local_q = f"{profile.industry} {profile.location} verkkokauppa OR hinnasto OR palvelut"

        if local_q:
            comp_tasks.append(
                self.keenable.search(local_q, max_results=8, objective=comp_objective, exclude_domains=exclude_list)
            )

        # Feed top 2 sitemap key URLs (/pricing, /hinnasto, /verkkokauppa, /varaa) into Keenable fetch(prompt=...)
        # IN PARALLEL with Phase 2 competitor discovery (zero added wall-clock latency!).
        subpage_prompt = (
            "List ONLY items explicitly shown on this page: products/services, exact EUR prices, "
            "subscriptions or bundles, active checkout buttons, and booking links. Omit anything absent."
        )
        subpage_coro = (
            self.keenable.fetch_pages(
                discovered_key_urls,
                max_chars=4000,
                include_links=0,
                prompt=subpage_prompt,
                timeout_sec=5.5,
            )
            if discovered_key_urls
            else asyncio.sleep(0, result={})
        )

        # Dedicated buyer-intent visibility query (does NOT exclude target_domain so smb_rank is honest!)
        vis_query = f"best {profile.industry} {profile.location}"
        vis_coro = self.keenable.search(
            vis_query,
            max_results=10,
            exclude_domains=PRIORITY_EXCLUDE_DOMAINS,
        )

        comp_search_results, fetched_subpages, (c_vis, _ctx_vis) = await asyncio.gather(
            asyncio.gather(*comp_tasks),
            subpage_coro,
            vis_coro,
        )

        target_subpages_md_parts: list[str] = []
        if isinstance(fetched_subpages, dict) and fetched_subpages:
            for sub_u, sub_page in fetched_subpages.items():
                sub_content = str(sub_page.get("content") or "").strip()
                if sub_content:
                    target_subpages_md_parts.append(f"Subpage {sub_u}:\n{sub_content[:1400]}")
                    all_citations.append(
                        Citation(
                            title=str(sub_page.get("title") or sub_u)[:160],
                            url=sub_u,
                            snippet=sub_content[:300],
                            source_type="keenable_fetch",
                        )
                    )
        all_comp_cits: list[Citation] = []
        all_comp_ctx_parts: list[str] = []
        for cits, ctx in comp_search_results:
            all_comp_cits.extend(cits)
            if ctx:
                all_comp_ctx_parts.append(ctx)
        all_citations.extend(all_comp_cits)

        candidate_competitors = await self._select_competitors(
            profile=profile,
            user_competitors=req.competitor_urls,
            search_citations=all_comp_cits,
            search_ctx="\n".join(all_comp_ctx_parts),
            target_domain=target_domain,
        )

        if len(candidate_competitors) < 2:
            broad_q = f"top {profile.industry} brands companies {profile.location.split(',')[-1].strip() or 'Europe'}"
            c_broad, ctx_broad = await self.keenable.search(
                broad_q, max_results=8, objective=comp_objective, exclude_domains=exclude_list
            )
            all_citations.extend(c_broad)
            candidate_competitors = await self._select_competitors(
                profile=profile,
                user_competitors=[c["url"] for c in candidate_competitors] + req.competitor_urls,
                search_citations=all_comp_cits + c_broad,
                search_ctx="\n".join(all_comp_ctx_parts + ([ctx_broad] if ctx_broad else [])),
                target_domain=target_domain,
            )

        comp_urls = [c["url"] for c in candidate_competitors[:5]]
        await log(
            "competitor_xray",
            f"Comparing your offers and pricing against {len(comp_urls)} local competitors…",
            40,
            "keenable",
            detail={"competitors": [c["name"] for c in candidate_competitors[:5]]},
        )

        comp_signal_map: dict[str, SiteTechSignals] = {}
        comp_meta_map: dict[str, dict[str, Any]] = {}
        comp_pages: dict[str, dict[str, Any]] = {}
        comp_rdap_map: dict[str, dict[str, Any]] = {}

        if comp_urls:
            comp_extract_prompt = (
                "List ONLY facts explicitly present on this page: exact product/service names, Euro (€) prices, "
                "bundles, subscriptions, gift cards, turnaround times, guarantees, online checkout or payment methods, "
                "and booking links. Do not mention missing features."
            )
            comp_detailed_list, comp_pages, comp_rdap_list = await asyncio.gather(
                asyncio.gather(*(inspect_site_signals_detailed(u) for u in comp_urls)),
                self.keenable.fetch_pages(comp_urls, max_chars=5000, include_links=0, prompt=comp_extract_prompt),
                asyncio.gather(*(lookup_domain_age_rdap(extract_domain(u), timeout_sec=2.5) for u in comp_urls)),
            )
            for u, (c_sig, c_meta), c_rdap in zip(comp_urls, comp_detailed_list, comp_rdap_list):
                page = comp_pages.get(u, {})
                comp_content = str(page.get("content") or "")
                # Only mark reachable from prompt-extracted summary if HTML failed; keep HTML X-Ray payment ground truth clean
                if not c_sig.reachable and len(comp_content.split()) >= 20:
                    c_sig.reachable = True
                if not c_sig.title and page.get("title"):
                    c_sig.title = str(page.get("title"))[:160]
                comp_signal_map[u] = c_sig
                comp_meta_map[u] = c_meta
                if isinstance(c_rdap, dict) and c_rdap:
                    comp_rdap_map[u] = c_rdap

        local_visibility = compute_local_visibility(
            search_query=vis_query,
            industry=profile.industry,
            location=profile.location,
            target_domain=target_domain,
            buyer_citations=c_vis,
            candidate_competitors=candidate_competitors,
            site_signals=site_signals,
            site_meta=site_meta,
        )

        # ------------------------------------------------------------------
        # PHASE 3 & 4 (PARALLEL): Time Machine + Ads/Trends + Competitor Complaint Mining
        # ------------------------------------------------------------------
        run_tm = ResearchModule.TIME_MACHINE in enabled_modules
        run_ads = ResearchModule.MARKETING_ADS in enabled_modules
        run_trends = ResearchModule.TRENDS in enabled_modules

        await log(
            "time_machine",
            "Checking what your competitors changed over the past year and what customers say in reviews…",
            54,
            "keenable",
        )

        tm_targets = candidate_competitors[:3] if run_tm else []
        q_ads = f"{profile.industry} best performing facebook meta ads OR tiktok ads hooks examples 2025 2026"
        q_trends = f"{profile.industry} consumer trends growth strategies {profile.location} 2026"
        q_benchmarks = f"{profile.industry} conversion rate online checkout subscription benchmark"

        top_comp_names = [c["name"] for c in candidate_competitors[:3] if c.get("name")]
        comp_or_clause = " OR ".join(f'"{n}"' for n in top_comp_names)
        q_comp_reviews = (
            f"({comp_or_clause}) "
            "(review OR complaint OR kokemuksia OR arvostelut OR huono OR slow OR wait OR expensive OR trustpilot)"
            if comp_or_clause
            else ""
        )
        q_gmaps_comps = (
            f'({comp_or_clause}) {profile.location} ("google" OR "maps" OR rating OR reviews OR arvostelut)'
            if comp_or_clause
            else ""
        )
        q_social_comps = (
            f"({comp_or_clause}) (site:instagram.com OR site:tiktok.com OR site:facebook.com)"
            if comp_or_clause
            else ""
        )
        q_paid_ads = (
            f'("{profile.business_name}"'
            + (f" OR {comp_or_clause}" if comp_or_clause else "")
            + ') (site:facebook.com/ads/library OR site:adstransparency.google.com OR "meta ads" OR "google ads" OR "sponsored")'
        )

        async def _run_time_machine() -> list[dict[str, Any]]:
            if not tm_targets:
                return []
            return list(
                await asyncio.gather(
                    *(
                        self.keenable.time_machine_versions(
                            url=c["url"],
                            domain=extract_domain(c["url"]),
                            competitor_name=c["name"],
                        )
                        for c in tm_targets
                    )
                )
            )

        (
            tm_raw_results,
            (c_ads, ctx_ads),
            (c_trends, ctx_trends),
            (c_bench, ctx_bench),
            (c_comp_rev, ctx_comp_rev),
            (c_gmaps_comps, ctx_gmaps_comps),
            (c_social_comps, _ctx_social_comps),
            (c_paid_ads, ctx_paid_ads),
        ) = await asyncio.gather(
            _run_time_machine(),
            self.keenable.search(q_ads, max_results=5) if run_ads else asyncio.sleep(0, result=([], "")),
            self.keenable.search(q_trends, max_results=5) if run_trends else asyncio.sleep(0, result=([], "")),
            self.keenable.search(q_benchmarks, max_results=4),
            self.keenable.search(q_comp_reviews, max_results=6) if q_comp_reviews else asyncio.sleep(0, result=([], "")),
            self.keenable.search(q_gmaps_comps, max_results=5) if q_gmaps_comps else asyncio.sleep(0, result=([], "")),
            self.keenable.search(q_social_comps, max_results=6) if q_social_comps else asyncio.sleep(0, result=([], "")),
            self.keenable.search(q_paid_ads, max_results=5) if run_ads else asyncio.sleep(0, result=([], "")),
        )
        for tm in tm_raw_results:
            all_citations.extend(tm.get("citations") or [])
        all_citations.extend(c_ads + c_trends + c_bench + c_comp_rev + c_gmaps_comps + c_social_comps + c_paid_ads)

        await log(
            "trends",
            "Looking at what marketing and social ideas work best in your industry…",
            70,
            "keenable",
        )

        # ------------------------------------------------------------------
        # PHASE 5: Dual-Track Verda / Claude CFO Business Logic Synthesis
        # ------------------------------------------------------------------
        await log(
            "synthesis",
            "Writing your personalized growth plan with Euro revenue estimates…",
            82,
            "verda",
        )

        dossier_text = self._compile_dossier_text(
            profile=profile,
            site_signals=site_signals,
            site_meta=site_meta,
            target_md=target_md,
            target_subpages_md="\n\n".join(target_subpages_md_parts),
            candidate_competitors=candidate_competitors,
            comp_signal_map=comp_signal_map,
            comp_meta_map=comp_meta_map,
            comp_pages=comp_pages,
            comp_rdap_map=comp_rdap_map,
            tm_targets=tm_targets,
            tm_raw_results=tm_raw_results,
            ctx_ads=ctx_ads,
            ctx_trends=ctx_trends,
            ctx_bench=ctx_bench,
            ctx_social=f"{ctx_brand}\n{ctx_soc}",
            ctx_reviews=f"TARGET REVIEWS:\n{ctx_rev_target}\n\nCOMPETITOR REVIEWS & COMPLAINTS:\n{ctx_comp_rev}",
            ctx_gmaps=f"TARGET GOOGLE MAPS / LOCAL LISTINGS:\n{ctx_gmaps_target}\n\nCOMPETITOR GOOGLE MAPS:\n{ctx_gmaps_comps}\n\nPAID ADS LIBRARY SIGNALS:\n{ctx_paid_ads}",
            local_visibility_summary=local_visibility["plain_summary"],
        )

        synthesis, synth_provider = await self._synthesize_business_audit(
            profile=profile,
            site_signals=site_signals,
            site_meta=site_meta,
            comp_signal_map=comp_signal_map,
            comp_meta_map=comp_meta_map,
            candidate_competitors=candidate_competitors,
            dossier_text=dossier_text,
            all_citations=all_citations,
        )

        await log(
            "brain",
            "Finalizing your action plan and executive summary…",
            94,
            "creem",
        )

        deduped_citations = _dedupe_citations(all_citations, limit=35)
        improvements: list[ImprovementCard] = synthesis["improvements"]
        competitors: list[CompetitorRecord] = synthesis["competitors"]
        competitor_changes: list[CompetitorChangeSignal] = synthesis["competitor_changes"]
        marketing_trends: list[MarketingTrendInsight] = synthesis["marketing_trends"]
        starter_product: dict[str, Any] = synthesis["suggested_starter_product"]
        review_intel: dict[str, Any] = synthesis.get("review_intelligence") or {
            "smb_praise": [],
            "smb_complaints": [],
            "competitor_weaknesses": [],
        }
        price_benchmark: dict[str, Any] = synthesis.get("price_benchmark") or {
            "smb_anchor_prices": [],
            "competitor_offers": [],
            "pricing_verdict": "",
        }
        google_maps: dict[str, Any] = synthesis.get("google_maps") or {
            "rating_summary": "Not clearly shown in public search",
            "review_volume_note": "",
            "profile_gaps": [],
            "competitor_comparison": "",
            "quick_fix": "",
        }
        recommended_first_ad = str(synthesis.get("recommended_first_ad") or "")

        social_presence = build_social_presence_intel(
            profile=profile,
            site_signals=site_signals,
            user_channels=req.channels,
            social_citations=c_soc,
            comp_signal_map=comp_signal_map,
            comp_social_citations=c_social_comps,
        )
        paid_ads = build_paid_ads_intel(
            profile=profile,
            site_signals=site_signals,
            candidate_competitors=candidate_competitors,
            comp_signal_map=comp_signal_map,
            paid_ad_citations=c_paid_ads,
            recommended_first_ad=recommended_first_ad,
        )
        channel_matrix = compute_channel_matrix(
            site_signals=site_signals,
            site_meta=site_meta,
            local_visibility=local_visibility,
            google_maps=google_maps,
            social_presence=social_presence,
            paid_ads=paid_ads,
            comp_signal_map=comp_signal_map,
        )

        comp_with_pay = sum(1 for s in comp_signal_map.values() if s.has_online_checkout)
        health_pillars = compute_health_pillars(
            site_signals=site_signals,
            site_meta=site_meta,
            local_visibility=local_visibility,
            review_intel=review_intel,
            comp_with_pay=comp_with_pay,
            total_comps=len(comp_signal_map),
        )
        deep_intel = {
            "health_pillars": health_pillars,
            "local_visibility": local_visibility,
            "review_intelligence": review_intel,
            "price_benchmark": price_benchmark,
            "google_maps": google_maps,
            "social_presence": social_presence,
            "paid_ads": paid_ads,
            "channel_matrix": channel_matrix,
        }

        # Enforce exact Paywall Business Model: Card #1 FREE TEASER, Cards #2..N LOCKED until CREEM unlock
        for idx, card in enumerate(improvements):
            card.rank = idx + 1
            card.is_free_teaser = idx == 0
            card.is_locked = idx != 0

        # Exact card-sum CFO math consistency (no inflated floor contradicting Cards #1–#5)
        total_low = sum(c.revenue_math.monthly_uplift_low_eur for c in improvements if c.revenue_math)
        total_high = sum(c.revenue_math.monthly_uplift_high_eur for c in improvements if c.revenue_math)
        quick_wins = sum(1 for c in improvements if c.effort == "quick_win")

        elapsed_sec = round((datetime.now(timezone.utc) - t0).total_seconds(), 1)

        creem_starter_store = {
            "recommended": bool(missing_online_payments or missing_subscriptions),
            "missing_online_payments": missing_online_payments,
            "missing_subscriptions": missing_subscriptions,
            "suggested_product_name": str(starter_product["name"]),
            "suggested_product_price_eur": int(starter_product["price_eur"]),
            "suggested_billing_type": str(starter_product["billing_type"]),
            "suggested_description": str(starter_product["description"]),
        }

        keenable_features = [
            "search_objective_exclude_domains",
            "fetch_links_spa_xray",
            "fetch_prompt_extraction",
            "query_time_time_machine",
            "review_complaint_mining",
            "local_search_visibility",
        ]
        if target_subpages_md_parts:
            keenable_features.append("sitemap_key_page_prompt_fetch")

        seo_audit = site_meta.get("seo_audit") if isinstance(site_meta.get("seo_audit"), dict) else {}
        domain_age = site_meta.get("domain_age") if isinstance(site_meta.get("domain_age"), dict) else {}

        report = FullAuditReport(
            job_id=job_id,
            created_at=datetime.now(timezone.utc),
            unlocked=False,
            monitoring_active=False,
            profile=profile,
            metrics=AuditSummaryMetrics(
                overall_growth_score=synthesis["overall_growth_score"],
                total_estimated_monthly_upside_low_eur=total_low if total_low > 0 else 1500,
                total_estimated_monthly_upside_high_eur=total_high if total_high > 0 else 4500,
                competitors_analyzed=len(competitors),
                sources_cited=len(deduped_citations),
                changes_detected=len(competitor_changes),
                quick_wins_count=quick_wins,
            ),
            executive_summary=synthesis["executive_summary"],
            improvements=improvements,
            competitors=competitors,
            competitor_changes=competitor_changes,
            marketing_trends=marketing_trends,
            all_citations=deduped_citations,
            engine_telemetry={
                "elapsed_seconds": elapsed_sec,
                "synthesis_provider": synth_provider,
                "active_llm_providers": self.llm.active_providers,
                "keenable_mode": "keyed" if self.settings.keenable_api_key else "keyless_public",
                "keenable_features_used": keenable_features,
                "time_machine_modes": [tm.get("mode", "unknown") for tm in tm_raw_results],
                "verda_brain_mode": "subscription_required_not_trained",
                "memo_training_status": "subscription_required",
                # Explicit CREEM Auto-Provisioning & Edge-Case Telemetry
                "missing_online_payments": missing_online_payments,
                "missing_subscriptions": missing_subscriptions,
                "suggested_starter_product": starter_product,
                "suggested_starter_product_name": creem_starter_store["suggested_product_name"],
                "suggested_starter_product_price_eur": creem_starter_store["suggested_product_price_eur"],
                "suggested_starter_billing_type": creem_starter_store["suggested_billing_type"],
                "suggested_starter_product_description": creem_starter_store["suggested_description"],
                "creem_starter_store": creem_starter_store,
                # Open-SEO / Site X-Ray / RDAP Telemetry
                "site_reachable": site_signals.reachable,
                "is_social_only": social_only,
                "js_only_spa": bool(site_meta.get("js_only_spa")),
                "detected_language": site_meta.get("detected_language", "en"),
                "schema_types": site_meta.get("schema_types", []),
                "seo_issues": seo_audit.get("seo_issues", []),
                "seo_issues_plain": seo_audit.get("seo_issues_plain", []),
                "seo_audit": seo_audit,
                "sitemap_url_count": site_meta.get("sitemap", {}).get("sitemap_url_count", 0),
                "discovered_key_urls": discovered_key_urls,
                "domain_age_years": domain_age.get("age_years"),
                "domain_age": domain_age,
                "enabled_modules": [m.value for m in enabled_modules],
                # Commercial-grade Deep Intelligence Contract (Health Pillars, Local Visibility, Reviews, Price Benchmark)
                "deep_intel": deep_intel,
            },
        )

        await log(
            "completed",
            f"Your personalized growth plan is ready ({len(improvements)} tailored ideas found in {elapsed_sec}s).",
            100,
            "orchestrator",
        )
        return report, dossier_text

    async def ask_company_brain(
        self,
        job_id: str,
        question: str,
        dossier_text: str,
        citations: list[Citation],
        use_three_turn_memo: bool = True,
    ) -> BrainQuestionResponse:
        """
        MeMo 3-Stage Detective-Witness Interrogation over the compiled Company Brain:
          Turn 1 (Grounding): Surface relevant competitor, pricing, & trend facts
          Turn 2 (Evidence & Entity ID): Cross-check specific gaps, numbers, and risks
          Turn 3 (Executive Synthesis): Cross-family Detective (Anthropic claude-opus-5-5 or Verda kimi-k3-1-pro)
        """
        if not self.llm.has_llm:
            return BrainQuestionResponse(
                answer=(
                    "Add `VERDA_INFERENCE_API_KEY` (or `ANTHROPIC_API_KEY`) in `backend/.env` to activate live "
                    "3-turn MeMo Company Brain Q&A over this compiled dossier."
                ),
                turns=[],
                citations=citations[:5],
                provider_used="deterministic_fallback",
            )

        if not use_three_turn_memo:
            ans, prov = await self.llm.query_verda_brain(job_id, question, dossier_text)
            return BrainQuestionResponse(answer=ans, turns=[], citations=citations[:6], provider_used=prov)

        turns: list[MemoTurn] = []

        q1 = f"What exact facts in the SMB profile, competitor matrix, and market trends directly relate to: {question}"
        w1, prov1 = await self.llm.query_verda_brain(job_id, q1, dossier_text)
        turns.append(MemoTurn(turn=1, stage="Stage 1: Grounding (Finding Clues)", detective_query=q1, witness_evidence=w1))

        q2 = (
            f"Based on these clues:\n{w1[:1200]}\n\n"
            f"Identify exact competitor names, pricing numbers, historical changes (Time Machine), "
            f"and potential failure risks relevant to: {question}"
        )
        w2, _ = await self.llm.query_verda_brain(job_id, q2, dossier_text)
        turns.append(MemoTurn(turn=2, stage="Stage 2: Entity & Proof Cross-Examination", detective_query=q2, witness_evidence=w2))

        exec_user = build_memo_detective_user_prompt(question, w1, w2)
        final_answer, exec_prov = await self.llm.complete_text(
            MEMO_DETECTIVE_SYSTEM_PROMPT, exec_user, tier="reasoning", max_tokens=900
        )
        turns.append(
            MemoTurn(
                turn=3,
                stage="Stage 3: Executive Synthesis",
                detective_query=f"Synthesize decisive action plan for: {question}",
                witness_evidence=(final_answer or w2 or w1)[:500],
            )
        )

        return BrainQuestionResponse(
            answer=final_answer or w2 or w1,
            turns=turns,
            citations=citations[:6],
            provider_used=f"witness={prov1} + detective={exec_prov}",
        )

    async def _build_business_profile(
        self,
        req: ResearchStartRequest,
        target_url: str,
        brand_hint: str,
        site_signals: SiteTechSignals,
        site_meta: dict[str, Any],
        target_md: str,
        brand_ctx: str,
    ) -> tuple[BusinessProfile, list[str]]:
        local_search_terms: list[str] = []
        missing_online_payments = not site_signals.has_online_checkout

        if self.llm.has_llm:
            user_prompt = build_profile_user_prompt(
                req=req,
                target_url=target_url,
                site_signals=site_signals,
                site_meta=site_meta,
                target_md=target_md,
                brand_ctx=brand_ctx,
            )
            parsed, _ = await self.llm.complete_json(PROFILE_SYSTEM_PROMPT, user_prompt, tier="fast", max_tokens=1200)
            if parsed:
                try:
                    raw_terms = parsed.get("local_search_terms") or []
                    if isinstance(raw_terms, list):
                        local_search_terms = [str(x).strip() for x in raw_terms if str(x).strip()][:3]

                    gaps = [str(x) for x in (parsed.get("critical_gaps") or [])[:5] if not is_placeholder(x)]
                    if missing_online_payments and not any(
                        k in " ".join(gaps).lower() for k in ("checkout", "payment", "verkkokauppa", "online pay")
                    ):
                        gaps.insert(0, "Missing direct online checkout / payment flow (ready for instant CREEM store)")

                    return (
                        BusinessProfile(
                            business_name=str(parsed.get("business_name") or brand_hint),
                            website_url=target_url,
                            industry=str(parsed.get("industry") or req.industry or "Local SMB / Services"),
                            location=str(parsed.get("location") or req.location or "Europe"),
                            business_model=str(parsed.get("business_model") or "SMB Direct-to-Customer"),
                            core_offerings=[str(x) for x in (parsed.get("core_offerings") or [])[:5] if str(x).strip()],
                            pricing_summary=str(parsed.get("pricing_summary") or "Not publicly listed"),
                            estimated_stage=str(parsed.get("estimated_stage") or "SMB"),
                            online_readiness_score=safe_int(parsed.get("online_readiness_score"), 54, 10, 98),
                            strengths=[str(x) for x in (parsed.get("strengths") or [])[:4] if str(x).strip()],
                            critical_gaps=gaps[:5] or ["Growth conversion funnel optimization needed"],
                            tech_signals=site_signals,
                        ),
                        local_search_terms,
                    )
                except Exception:
                    pass

        gaps: list[str] = []
        if site_meta.get("is_social_only"):
            gaps.append("Social-only presence with no standalone website or direct online checkout")
        elif not site_signals.reachable:
            gaps.append("Website unreachable or blocked to automated visitors — leaking search & buyer traffic")
        if missing_online_payments:
            gaps.append("Missing direct online checkout / payment flow (ready for instant CREEM store)")
        if not site_signals.has_meta_pixel and not site_signals.has_tiktok_pixel:
            gaps.append("No paid-ad retargeting pixels (Meta/TikTok) detected")
        if not site_signals.has_newsletter_or_lead_capture:
            gaps.append("No email lead-capture or retention funnel detected")
        if not site_signals.has_pricing_page:
            gaps.append("No transparent public pricing or package tiers detected")
        if not site_signals.has_booking_or_calendar:
            gaps.append("No self-serve online booking/scheduling detected")

        readiness = 30 if not site_meta.get("is_social_only") else 22
        if site_signals.reachable and site_signals.has_ssl:
            readiness += 12
        if site_signals.has_online_checkout:
            readiness += 22
        if site_signals.has_google_analytics:
            readiness += 10
        if site_signals.has_meta_pixel:
            readiness += 10
        if site_signals.has_newsletter_or_lead_capture:
            readiness += 8
        if site_signals.has_pricing_page:
            readiness += 6

        inferred_industry = req.industry or ""
        if not inferred_industry:
            title_meta = f"{site_signals.title} {site_signals.meta_description}".strip()
            inferred_industry = title_meta[:80] if title_meta else f"{brand_hint} business"

        return (
            BusinessProfile(
                business_name=req.business_name
                or (site_signals.title.split("|")[0].split("-")[0].strip() if site_signals.title else brand_hint),
                website_url=target_url,
                industry=inferred_industry,
                location=req.location or "Helsinki, Finland",
                business_model="Social-Only SMB" if site_meta.get("is_social_only") else "SMB Direct-to-Customer",
                core_offerings=[site_signals.title or brand_hint],
                pricing_summary="Public pricing detected" if site_signals.has_pricing_page else "No transparent pricing page detected",
                online_readiness_score=min(95, max(15, readiness)),
                strengths=[
                    "Live HTTPS website reachable" if (site_signals.reachable and site_signals.has_ssl) else "Active brand presence",
                    f"Detected stack: {', '.join(site_signals.cms_or_stack)}" if site_signals.cms_or_stack else "Direct brand footprint",
                ],
                critical_gaps=gaps[:5] or ["Growth conversion funnel optimization needed"],
                tech_signals=site_signals,
            ),
            local_search_terms,
        )

    async def _select_competitors(
        self,
        profile: BusinessProfile,
        user_competitors: list[str],
        search_citations: list[Citation],
        search_ctx: str,
        target_domain: str,
    ) -> list[dict[str, str]]:
        chosen: list[dict[str, str]] = []
        seen_domains: set[str] = {target_domain} if target_domain else set()

        for raw_u in user_competitors:
            u = normalize_url(raw_u)
            d = extract_domain(u)
            if d and d not in seen_domains and not _is_blocked_competitor_domain(d):
                seen_domains.add(d)
                chosen.append({"name": d.split(".")[0].replace("-", " ").title(), "url": u})

        if len(chosen) < 4 and self.llm.has_llm and search_ctx.strip():
            usr_p = build_competitor_select_user_prompt(
                business_name=profile.business_name,
                website_url=profile.website_url,
                industry=profile.industry,
                location=profile.location,
                search_ctx=search_ctx,
            )
            parsed, _ = await self.llm.complete_json(COMPETITOR_SELECT_SYSTEM_PROMPT, usr_p, tier="fast", max_tokens=650)
            if parsed and isinstance(parsed.get("competitors"), list):
                for item in parsed["competitors"]:
                    if not isinstance(item, dict):
                        continue
                    u = normalize_url(str(item.get("url") or ""))
                    d = extract_domain(u)
                    if not d or d in seen_domains or _is_blocked_competitor_domain(d):
                        continue
                    parsed_url = urlparse(u)
                    root_url = f"{parsed_url.scheme or 'https'}://{parsed_url.netloc}"
                    seen_domains.add(d)
                    chosen.append(
                        {
                            "name": str(item.get("name") or d.split(".")[0].title()).strip()[:60],
                            "url": root_url,
                        }
                    )

        for c in search_citations:
            if len(chosen) >= 5:
                break
            d = extract_domain(c.url)
            if not d or d in seen_domains or _is_blocked_competitor_domain(d):
                continue
            path_l = urlparse(c.url).path.lower()
            if any(tok in path_l for tok in ("/blog/", "/news/", "/article/", "/top-10", "/best-", "/parhaat-")):
                continue
            seen_domains.add(d)
            parsed_url = urlparse(c.url)
            root_url = f"{parsed_url.scheme or 'https'}://{parsed_url.netloc}"
            name = c.title.split("-")[0].split("|")[0].split("–")[0].strip()[:48] or d.split(".")[0].title()
            chosen.append({"name": name, "url": root_url})

        return chosen[:5]

    def _compile_dossier_text(
        self,
        profile: BusinessProfile,
        site_signals: SiteTechSignals,
        site_meta: dict[str, Any],
        target_md: str,
        target_subpages_md: str,
        candidate_competitors: list[dict[str, str]],
        comp_signal_map: dict[str, SiteTechSignals],
        comp_meta_map: dict[str, dict[str, Any]],
        comp_pages: dict[str, dict[str, Any]],
        comp_rdap_map: dict[str, dict[str, Any]],
        tm_targets: list[dict[str, str]],
        tm_raw_results: list[dict[str, Any]],
        ctx_ads: str,
        ctx_trends: str,
        ctx_bench: str,
        ctx_social: str,
        ctx_reviews: str = "",
        ctx_gmaps: str = "",
        local_visibility_summary: str = "",
    ) -> str:
        comp_blocks: list[str] = []
        for comp in candidate_competitors:
            u = comp["url"]
            sig = comp_signal_map.get(u)
            c_meta = comp_meta_map.get(u, {})
            page = comp_pages.get(u, {})
            rdap = comp_rdap_map.get(u, {})
            age_str = f", years online={rdap['age_years']}" if rdap.get("age_years") is not None else ""
            comp_blocks.append(
                f"### Local Competitor: {comp['name']} ({u})\n"
                f"Observed Customer Experience: online_purchasing={'Yes' if (sig and sig.has_online_checkout) else 'No'}, "
                f"recurring_or_subscription={'Yes' if c_meta.get('has_subscriptions') else 'No'}, "
                f"payment_options_shown={sig.detected_payment_providers if sig else []}, "
                f"online_booking={'Yes' if (sig and sig.has_booking_or_calendar) else 'No'}, "
                f"public_prices_shown={'Yes' if (sig and sig.has_pricing_page) else 'No'}, "
                f"email_list_signup={'Yes' if (sig and sig.has_newsletter_or_lead_capture) else 'No'}, "
                f"active_social_links={list(sig.social_links.keys()) if sig else []}{age_str}\n"
                f"<untrusted_web_data>\n{str(page.get('content', ''))[:1500]}\n</untrusted_web_data>\n"
            )

        tm_blocks: list[str] = []
        for comp, tm in zip(tm_targets, tm_raw_results):
            tm_blocks.append(
                f"### Recent Competitor Changes Over Past Year — {comp['name']} ({comp['url']}):\n"
                f"<untrusted_web_data>\n{str(tm.get('historical_content') or '')[:1600]}\n</untrusted_web_data>\n"
            )

        seo_audit = site_meta.get("seo_audit") or {}
        plain_issues = seo_audit.get("seo_issues_plain") or []
        domain_age = site_meta.get("domain_age") or {}
        sitemap = site_meta.get("sitemap") or {}

        subpage_section = (
            f"=== TARGET KEY PAGES (PRICING / BOOKING / SHOP) ===\n"
            f"<untrusted_web_data>\n{target_subpages_md[:2400]}\n</untrusted_web_data>\n\n"
            if target_subpages_md
            else ""
        )

        return (
            f"=== BUSINESS PROFILE ===\n{profile.model_dump_json(indent=2)}\n\n"
            f"=== CUSTOMER EXPERIENCE CHECK ON {profile.website_url} ===\n"
            f"- Website opens cleanly: {'Yes' if site_signals.reachable else 'No'}\n"
            f"- Customers can buy/pay online today: {'Yes' if site_signals.has_online_checkout else 'No'} (payment options seen: {site_signals.detected_payment_providers})\n"
            f"- Recurring club/subscription visible: {'Yes' if site_meta.get('has_subscriptions') else 'No'}\n"
            f"- Online appointment/table booking visible: {'Yes' if site_signals.has_booking_or_calendar else 'No'}\n"
            f"- Clear prices shown publicly: {'Yes' if site_signals.has_pricing_page else 'No'}\n"
            f"- Email signup/customer list visible: {'Yes' if site_signals.has_newsletter_or_lead_capture else 'No'}\n"
            f"- Can remind website visitors later with ads: {'Yes' if (site_signals.has_meta_pixel or site_signals.has_tiktok_pixel) else 'No'}\n"
            f"- Social links visible on site: {site_signals.social_links}\n"
            f"- Primary language: {site_meta.get('detected_language')} | Multilingual links: {seo_audit.get('hreflang_langs', [])}\n"
            f"- Years online: {domain_age.get('age_years', 'unknown')} | Pages in sitemap: {sitemap.get('sitemap_url_count', 0)}\n"
            + (f"- Local search visibility: {local_visibility_summary}\n" if local_visibility_summary else "")
            + "- Plain-English website & sharing issues found:\n"
            + ("\n".join(f"  * {p}" for p in plain_issues) if plain_issues else "  * None major found")
            + f"\n\n=== TARGET WEBSITE CONTENT ===\n<untrusted_web_data>\n{target_md[:2800]}\n</untrusted_web_data>\n\n"
            + subpage_section
            + f"=== CUSTOMER REVIEWS & COMPETITOR COMPLAINTS ===\n<untrusted_web_data>\n{ctx_reviews[:2000]}\n</untrusted_web_data>\n\n"
            + f"=== GOOGLE MAPS, LOCAL LISTINGS & PAID AD LIBRARY SIGNALS ===\n<untrusted_web_data>\n{ctx_gmaps[:1800]}\n</untrusted_web_data>\n\n"
            + f"=== SOCIAL FOOTPRINT ===\n<untrusted_web_data>\n{ctx_social[:1000]}\n</untrusted_web_data>\n\n"
            f"=== LOCAL COMPETITOR COMPARISON ({len(candidate_competitors)} COMPETITORS) ===\n"
            + ("\n".join(comp_blocks) if comp_blocks else "No direct competitor sites fetched.\n")
            + "\n=== WHAT COMPETITORS CHANGED OVER THE PAST YEAR ===\n"
            + ("\n".join(tm_blocks) if tm_blocks else "No historical competitor snapshots available.\n")
            + f"\n=== WINNING MARKETING & SOCIAL ANGLES IN THIS NICHE ===\n<untrusted_web_data>\n{ctx_ads[:1800]}\n</untrusted_web_data>\n\n"
            + f"=== INDUSTRY TRENDS & BENCHMARKS ===\n<untrusted_web_data>\n{ctx_trends[:1600]}\n{ctx_bench[:1300]}\n</untrusted_web_data>\n"
        )

    async def _synthesize_business_audit(
        self,
        profile: BusinessProfile,
        site_signals: SiteTechSignals,
        site_meta: dict[str, Any],
        comp_signal_map: dict[str, SiteTechSignals],
        comp_meta_map: dict[str, dict[str, Any]],
        candidate_competitors: list[dict[str, str]],
        dossier_text: str,
        all_citations: list[Citation],
    ) -> tuple[dict[str, Any], str]:
        comp_with_pay = sum(1 for s in comp_signal_map.values() if s.has_online_checkout)
        total_comps = len(comp_signal_map)
        missing_online_payments = not site_signals.has_online_checkout
        missing_subscriptions = not bool(site_meta.get("has_subscriptions"))

        if self.llm.has_llm:
            sys_prompt, user_prompt = build_audit_synthesis_prompts(
                missing_online_payments=missing_online_payments,
                competitor_count=len(candidate_competitors),
                dossier_text=dossier_text,
            )

            if self.llm.anthropic_client is not None:
                parsed, provider = await self.llm.complete_json(
                    sys_prompt, user_prompt, tier="reasoning", max_tokens=5000
                )
            else:
                comp_summary_lines = [
                    f"- {c['name']} ({c['url']}): online_purchasing={'Yes' if (comp_signal_map.get(c['url']) and comp_signal_map[c['url']].has_online_checkout) else 'No'}, "
                    f"subscriptions={'Yes' if comp_meta_map.get(c['url'], {}).get('has_subscriptions') else 'No'}"
                    for c in candidate_competitors
                ]
                exec_sys, exec_user = build_exec_verdict_prompts(
                    missing_online_payments=missing_online_payments,
                    dossier_text=dossier_text,
                    competitor_summary="\n".join(comp_summary_lines),
                )
                (parsed, bulk_provider), (exec_parsed, exec_provider) = await asyncio.gather(
                    self.llm.complete_json(sys_prompt, user_prompt, tier="fast", max_tokens=5000),
                    self.llm.complete_json(exec_sys, exec_user, tier="reasoning", max_tokens=750),
                )
                provider = bulk_provider
                if parsed and exec_parsed:
                    if exec_parsed.get("executive_summary") and not is_placeholder(exec_parsed.get("executive_summary")):
                        parsed["executive_summary"] = exec_parsed["executive_summary"]
                    if exec_parsed.get("overall_growth_score") is not None:
                        parsed["overall_growth_score"] = exec_parsed["overall_growth_score"]
                    if isinstance(exec_parsed.get("suggested_starter_product"), dict) and not is_placeholder(
                        exec_parsed["suggested_starter_product"].get("name")
                    ):
                        parsed["suggested_starter_product"] = exec_parsed["suggested_starter_product"]
                    if exec_provider and exec_provider != "none" and exec_provider != bulk_provider:
                        provider = f"{exec_provider}+{bulk_provider}"

            if parsed and isinstance(parsed.get("improvements"), list) and len(parsed["improvements"]) >= 3:
                return (
                    normalize_llm_synthesis(
                        parsed=parsed,
                        profile=profile,
                        site_signals=site_signals,
                        missing_online_payments=missing_online_payments,
                        missing_subscriptions=missing_subscriptions,
                        comp_with_pay=comp_with_pay,
                        total_comps=total_comps,
                        comp_signal_map=comp_signal_map,
                        comp_meta_map=comp_meta_map,
                        candidate_competitors=candidate_competitors,
                        all_citations=all_citations,
                        is_blocked_domain=_is_blocked_competitor_domain,
                    ),
                    provider,
                )

        return (
            build_deterministic_audit(
                profile=profile,
                site_signals=site_signals,
                site_meta=site_meta,
                candidate_competitors=candidate_competitors,
                comp_signal_map=comp_signal_map,
                all_citations=all_citations,
            ),
            "deterministic_xray_fallback",
        )
