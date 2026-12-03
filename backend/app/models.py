from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


class ResearchModule(str, Enum):
    COMPETITORS = "competitors"
    PRICING_PAYMENTS = "pricing_payments"
    MARKETING_ADS = "marketing_ads"
    WEBSITE_UX = "website_ux"
    TRENDS = "trends"
    TIME_MACHINE = "time_machine"


class ChannelInput(BaseModel):
    type: str = Field(..., description="website | instagram | facebook | tiktok | linkedin | google_maps | custom")
    label: str = Field(..., description="Display label for the channel card")
    value: str = Field(..., description="URL or @handle")


class ResearchStartRequest(BaseModel):
    business_name: Optional[str] = Field(default=None, description="Optional SMB name (inferred from site if omitted)")
    website_url: str = Field(..., description="Primary SMB website URL or domain")
    location: Optional[str] = Field(default=None, description="City / Country / Market (inferred if omitted)")
    industry: Optional[str] = Field(default=None, description="Niche or industry (inferred if omitted)")
    channels: list[ChannelInput] = Field(default_factory=list, description="Additional social/web channels")
    competitor_urls: list[str] = Field(default_factory=list, description="Optional known competitor URLs")
    modules: list[ResearchModule] = Field(
        default_factory=lambda: [
            ResearchModule.COMPETITORS,
            ResearchModule.PRICING_PAYMENTS,
            ResearchModule.MARKETING_ADS,
            ResearchModule.WEBSITE_UX,
            ResearchModule.TRENDS,
            ResearchModule.TIME_MACHINE,
        ]
    )


class Citation(BaseModel):
    title: str
    url: str
    snippet: str = ""
    source_type: str = "keenable_search"  # keenable_search | keenable_fetch | time_machine | site_xray


class SiteTechSignals(BaseModel):
    url: str
    reachable: bool = True
    has_ssl: bool = False
    has_online_checkout: bool = False
    detected_payment_providers: list[str] = Field(default_factory=list)
    has_booking_or_calendar: bool = False
    has_pricing_page: bool = False
    has_meta_pixel: bool = False
    has_google_analytics: bool = False
    has_tiktok_pixel: bool = False
    has_newsletter_or_lead_capture: bool = False
    has_mobile_viewport: bool = False
    has_schema_org: bool = False
    title: str = ""
    meta_description: str = ""
    social_links: dict[str, str] = Field(default_factory=dict)
    cms_or_stack: list[str] = Field(default_factory=list)


class BusinessProfile(BaseModel):
    business_name: str
    website_url: str
    industry: str
    location: str
    business_model: str
    core_offerings: list[str] = Field(default_factory=list)
    pricing_summary: str = ""
    estimated_stage: str = "SMB"
    online_readiness_score: int = Field(ge=0, le=100, default=50)
    strengths: list[str] = Field(default_factory=list)
    critical_gaps: list[str] = Field(default_factory=list)
    tech_signals: Optional[SiteTechSignals] = None


class CompetitorRecord(BaseModel):
    name: str
    website_url: str
    positioning: str = ""
    pricing_summary: str = ""
    has_online_payments: bool = False
    has_subscriptions_or_bundles: bool = False
    has_active_ads_or_social: bool = False
    key_advantage: str = ""
    weakness: str = ""
    citations: list[Citation] = Field(default_factory=list)


class CompetitorChangeSignal(BaseModel):
    competitor_name: str
    competitor_url: str
    timeframe: str
    what_changed: str
    observed_outcome: str
    verdict: Literal["copy", "avoid", "watch"]
    recommended_action: str
    evidence_urls: list[str] = Field(default_factory=list)
    powered_by: str = "Keenable Time Machine"


class MarketingTrendInsight(BaseModel):
    channel: str  # Meta Ads | TikTok | Google Trends | Instagram | Content/SEO
    trend_title: str
    what_is_working: str
    concrete_hook_or_campaign: str
    evidence_urls: list[str] = Field(default_factory=list)


class PartnerRecommendation(BaseModel):
    partner_name: str
    category: str
    reason: str
    discount_offer: str
    cta_label: str
    cta_url: str
    is_featured_sponsor: bool = False


class RevenueImpactMath(BaseModel):
    monthly_uplift_low_eur: int
    monthly_uplift_high_eur: int
    payback_days: int
    formula_explanation: str
    confidence: Literal["high", "medium", "directional"] = "medium"


class ImprovementCard(BaseModel):
    id: str
    rank: int
    title: str
    category: str  # Payments & Checkout | Competitor Copy | Ads & Growth | Website UX | Pricing & Offers | Retention
    severity: Literal["critical", "high", "opportunity"]
    is_locked: bool = False
    is_free_teaser: bool = False
    short_hook: str = Field(..., description="Always visible even when locked (drives paywall conversion)")
    estimated_monthly_impact_label: str = Field(..., description="e.g. '+€1,200 – €3,400 / mo'")
    # The fields below are STRIPPED server-side when is_locked=True!
    diagnosis: Optional[str] = None
    competitor_proof: Optional[str] = None
    why_it_matters: Optional[str] = None
    action_steps: list[str] = Field(default_factory=list)
    revenue_math: Optional[RevenueImpactMath] = None
    effort: Optional[Literal["quick_win", "medium", "strategic"]] = None
    time_to_ship: Optional[str] = None
    partner_recommendation: Optional[PartnerRecommendation] = None
    citations: list[Citation] = Field(default_factory=list)


class AuditSummaryMetrics(BaseModel):
    overall_growth_score: int = Field(ge=0, le=100)
    total_estimated_monthly_upside_low_eur: int
    total_estimated_monthly_upside_high_eur: int
    competitors_analyzed: int
    sources_cited: int
    changes_detected: int
    quick_wins_count: int


class FullAuditReport(BaseModel):
    job_id: str
    created_at: datetime
    unlocked: bool = False
    monitoring_active: bool = False
    profile: BusinessProfile
    metrics: AuditSummaryMetrics
    executive_summary: str
    improvements: list[ImprovementCard]
    competitors: list[CompetitorRecord] = Field(default_factory=list)
    competitor_changes: list[CompetitorChangeSignal] = Field(default_factory=list)
    marketing_trends: list[MarketingTrendInsight] = Field(default_factory=list)
    all_citations: list[Citation] = Field(default_factory=list)
    engine_telemetry: dict[str, Any] = Field(default_factory=dict)


class ProgressEvent(BaseModel):
    timestamp: str
    stage: str
    message: str
    progress_pct: int
    provider: str = "orchestrator"  # keenable | verda | anthropic | creem | boat | orchestrator
    detail: Optional[dict[str, Any]] = None


class JobStatusResponse(BaseModel):
    job_id: str
    status: Literal["queued", "running", "completed", "failed"]
    progress_pct: int = 0
    current_stage: str = "queued"
    events: list[ProgressEvent] = Field(default_factory=list)
    error: Optional[str] = None
    report: Optional[FullAuditReport] = None


class CreemCheckoutRequest(BaseModel):
    job_id: str
    plan: Literal["one_time_audit", "realtime_tracking"] = "one_time_audit"
    customer_email: Optional[str] = None


class CreemCheckoutResponse(BaseModel):
    checkout_url: str
    checkout_id: str
    plan: str
    price_label: str
    sandbox_mode: bool
    claim_url: Optional[str] = None


class BrainQuestionRequest(BaseModel):
    question: str
    use_three_turn_memo: bool = True


class MemoTurn(BaseModel):
    turn: int
    stage: str  # Stage 1: Grounding | Stage 2: Evidence & Entity ID | Stage 3: Executive Synthesis
    detective_query: str
    witness_evidence: str


class BrainQuestionResponse(BaseModel):
    answer: str
    turns: list[MemoTurn] = Field(default_factory=list)
    citations: list[Citation] = Field(default_factory=list)
    provider_used: str = "verda"
