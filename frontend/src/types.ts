export type ResearchModule =
  | 'competitors'
  | 'pricing_payments'
  | 'marketing_ads'
  | 'website_ux'
  | 'trends'
  | 'time_machine';

export interface ChannelInput {
  type: string;
  label: string;
  value: string;
}

export interface ResearchStartRequest {
  business_name?: string;
  website_url: string;
  location?: string;
  industry?: string;
  channels: ChannelInput[];
  competitor_urls: string[];
  modules: ResearchModule[];
}

export interface Citation {
  title: string;
  url: string;
  snippet: string;
  source_type: string;
}

export interface SiteTechSignals {
  url: string;
  reachable: boolean;
  has_ssl: boolean;
  has_online_checkout: boolean;
  detected_payment_providers: string[];
  has_booking_or_calendar: boolean;
  has_pricing_page: boolean;
  has_meta_pixel: boolean;
  has_google_analytics: boolean;
  has_tiktok_pixel: boolean;
  has_newsletter_or_lead_capture: boolean;
  has_mobile_viewport: boolean;
  has_schema_org: boolean;
  title: string;
  meta_description: string;
  social_links: Record<string, string>;
  cms_or_stack: string[];
}

export interface BusinessProfile {
  business_name: string;
  website_url: string;
  industry: string;
  location: string;
  business_model: string;
  core_offerings: string[];
  pricing_summary: string;
  estimated_stage: string;
  online_readiness_score: number;
  strengths: string[];
  critical_gaps: string[];
  tech_signals?: SiteTechSignals;
}

export interface CompetitorRecord {
  name: string;
  website_url: string;
  positioning: string;
  pricing_summary: string;
  has_online_payments: boolean;
  has_subscriptions_or_bundles: boolean;
  has_active_ads_or_social: boolean;
  key_advantage: string;
  weakness: string;
}

export interface CompetitorChangeSignal {
  competitor_name: string;
  competitor_url: string;
  timeframe: string;
  what_changed: string;
  observed_outcome: string;
  verdict: 'copy' | 'avoid' | 'watch';
  recommended_action: string;
  evidence_urls: string[];
  powered_by: string;
}

export interface MarketingTrendInsight {
  channel: string;
  trend_title: string;
  what_is_working: string;
  concrete_hook_or_campaign: string;
  evidence_urls: string[];
}

export interface PartnerRecommendation {
  partner_name: string;
  category: string;
  reason: string;
  discount_offer: string;
  cta_label: string;
  cta_url: string;
  is_featured_sponsor: boolean;
}

export interface RevenueImpactMath {
  monthly_uplift_low_eur: number;
  monthly_uplift_high_eur: number;
  payback_days: number;
  formula_explanation: string;
  confidence: 'high' | 'medium' | 'directional';
}

export interface ImprovementCard {
  id: string;
  rank: number;
  title: string;
  category: string;
  severity: 'critical' | 'high' | 'opportunity';
  is_locked: boolean;
  is_free_teaser: boolean;
  short_hook: string;
  estimated_monthly_impact_label: string;
  diagnosis?: string;
  competitor_proof?: string;
  why_it_matters?: string;
  action_steps: string[];
  revenue_math?: RevenueImpactMath;
  effort?: 'quick_win' | 'medium' | 'strategic';
  time_to_ship?: string;
  partner_recommendation?: PartnerRecommendation;
  citations: Citation[];
}

export interface AuditSummaryMetrics {
  overall_growth_score: number;
  total_estimated_monthly_upside_low_eur: number;
  total_estimated_monthly_upside_high_eur: number;
  competitors_analyzed: number;
  sources_cited: number;
  changes_detected: number;
  quick_wins_count: number;
}

export interface FullAuditReport {
  job_id: string;
  created_at: string;
  unlocked: boolean;
  monitoring_active: boolean;
  profile: BusinessProfile;
  metrics: AuditSummaryMetrics;
  executive_summary: string;
  improvements: ImprovementCard[];
  competitors: CompetitorRecord[];
  competitor_changes: CompetitorChangeSignal[];
  marketing_trends: MarketingTrendInsight[];
  all_citations: Citation[];
  engine_telemetry: Record<string, unknown>;
}

export interface ProgressEvent {
  timestamp: string;
  stage: string;
  message: string;
  progress_pct: number;
  provider: string;
  detail?: Record<string, unknown>;
}

export interface JobStatusResponse {
  job_id: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  progress_pct: number;
  current_stage: string;
  events: ProgressEvent[];
  error?: string;
  report?: FullAuditReport;
}

export interface CreemCheckoutResponse {
  checkout_url: string;
  checkout_id: string;
  plan: string;
  price_label: string;
  sandbox_mode: boolean;
  claim_url?: string;
}

export interface MemoTurn {
  turn: number;
  stage: string;
  detective_query: string;
  witness_evidence: string;
}

export interface BrainQuestionResponse {
  answer: string;
  turns: MemoTurn[];
  citations: Citation[];
  provider_used: string;
}

export interface ProvisionSmbStoreRequest {
  product_name?: string;
  product_description?: string;
  price_eur?: number;
  billing_type?: 'onetime' | 'recurring';
  customer_email?: string;
  force_new?: boolean;
}

export interface ProvisionedSmbStoreProduct {
  id: string;
  name: string;
  description: string;
  price_eur: number;
  price_cents: number;
  currency: string;
  billing_type: string;
  billing_period: string;
  price_label: string;
}

export interface ProvisionedSmbStoreCheckout {
  id: string;
  checkout_url: string;
  status: string;
  mode: string;
}

export interface ProvisionedSmbStoreResponse {
  job_id: string;
  business_name: string;
  website_url: string;
  missing_online_payments: boolean;
  provisioned_live: boolean;
  fallback_reason?: string | null;
  cached: boolean;
  store_id: string;
  api_key_preview: string;
  sandbox_mode: boolean;
  expires_at?: string | null;
  claim_url: string;
  claim_portal_url: string;
  claim_token?: string | null;
  arctic_express_perk: string;
  product: ProvisionedSmbStoreProduct;
  checkout: ProvisionedSmbStoreCheckout;
  customer_checkout_url: string;
  next_steps: string[];
}

export interface GetProvisionedSmbStoreResponse extends Partial<ProvisionedSmbStoreResponse> {
  job_id: string;
  provisioned: boolean;
}

export interface MonitorAlert {
  alert_id?: string;
  job_id?: string;
  competitor_name: string;
  competitor_url?: string;
  event?: string;
  change_category?: string;
  what_changed: string;
  diff_summary?: string;
  verdict: 'COPY' | 'AVOID' | 'WATCH' | string;
  confidence?: string;
  classified_by?: string;
  why_verdict?: string;
  recommended_action?: string;
  estimated_monthly_impact_label?: string;
  detected_at?: string;
  received_at?: string;
  source?: string;
  simulated?: boolean;
}

export interface MonitorBlueprint {
  job_id?: string;
  status?: string;
  activated_at?: string;
  provider?: string;
  vm_tier: string;
  fork_strategy: string;
  intelligence_stack?: {
    extraction: string;
    classifier: string;
    verdicts: string[];
  };
  tracked_competitors?: Array<{ name: string; url: string }>;
  callback_url?: string;
  simulate_alert_url?: string;
  redemption?: {
    code: string;
    portal_url: string;
    steps: string[];
  };
  boat_cli_commands: string[];
  watcher_script: string;
}

export interface MonitorStatusResponse {
  monitoring_active: boolean;
  blueprint: MonitorBlueprint;
  alerts: MonitorAlert[];
  provisioned_vm?: BoatVmProvisionResponse | null;
}

export interface SimulateMonitorAlertRequest {
  competitor_name?: string;
  verdict?: 'COPY' | 'AVOID' | 'WATCH';
  what_changed?: string;
}

export interface SimulateMonitorAlertResponse {
  received: boolean;
  alert: MonitorAlert;
  alerts_count: number;
  monitoring_active: boolean;
}

export interface BoatVmProvisionResponse {
  job_id?: string;
  provisioned?: boolean;
  provisioned_live?: boolean;
  cached?: boolean;
  status?: string;
  vm_id?: string;
  sandbox_id?: string;
  id?: string;
  vm_name?: string;
  name?: string;
  region?: string;
  size?: string;
  url?: string;
  dashboard_url?: string;
  message?: string;
  fallback_reason?: string | null;
}

export interface CompileBrainResponse {
  job_id: string;
  compiled: boolean;
  mode: 'verda_gpu_lora' | 'verda_inference_memo_3turn' | string;
  verda_brain_url_configured: boolean;
  model_name: string;
  dossier_chars: number;
  message?: string;
  internalize_url?: string;
  fallback_reason?: string;
  upstream_response?: Record<string, unknown>;
}

export interface HealthPillar {
  id: string;
  label: string;
  score: number;
  verdict: string;
}

export interface TopRankingCompetitor {
  name: string;
  domain: string;
  rank: number;
}

export interface LocalVisibilityIntel {
  search_query: string;
  smb_rank: number | null;
  competitors_in_top_10: number;
  top_ranking_competitors: TopRankingCompetitor[];
  ai_search_ready: boolean;
  plain_summary: string;
}

export interface CompetitorWeaknessItem {
  competitor_name: string;
  complaint: string;
  how_to_win_them: string;
  evidence_url?: string;
}

export interface ReviewIntelligence {
  smb_praise: string[];
  smb_complaints: string[];
  competitor_weaknesses: CompetitorWeaknessItem[];
}

export interface PriceBenchmarkOffer {
  competitor_name: string;
  price_range_eur: string;
  standout_hook: string;
}

export interface PriceBenchmarkIntel {
  smb_anchor_prices: string[];
  competitor_offers: PriceBenchmarkOffer[];
  pricing_verdict: string;
}

export interface GoogleMapsIntel {
  rating_summary: string;
  review_volume_note: string;
  profile_gaps: string[];
  competitor_comparison: string;
  quick_fix: string;
}

export interface SocialChannelAudit {
  platform: string;
  handle_or_url: string;
  status: 'active' | 'weak' | 'missing' | string;
  observed_activity: string;
  competitor_benchmark: string;
  next_move: string;
}

export interface SocialPresenceIntel {
  channels: SocialChannelAudit[];
}

export interface PaidAdsIntel {
  smb_running_ads_signal: string;
  competitors_running_ads: string[];
  plain_verdict: string;
  recommended_first_ad: string;
}

export interface ChannelMatrixRow {
  channel: string;
  smb_status: 'Strong' | 'Active' | 'Partial' | 'Missing' | string;
  competitor_status: 'Strong' | 'Active' | 'Partial' | 'Missing' | string;
  gap_note: string;
}

export interface DeepIntelPayload {
  health_pillars?: HealthPillar[];
  local_visibility?: LocalVisibilityIntel;
  review_intelligence?: ReviewIntelligence;
  price_benchmark?: PriceBenchmarkIntel;
  google_maps?: GoogleMapsIntel;
  social_presence?: SocialPresenceIntel;
  paid_ads?: PaidAdsIntel;
  channel_matrix?: ChannelMatrixRow[];
}
