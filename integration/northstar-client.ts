/**
 * Northstar / Arctic SMB Deep Research Engine — Zero-Dependency TypeScript Client
 *
 * Drop-in SDK for Next.js, Lovable, Vite/React, or Node 18+ frontends.
 * Copy this file directly into `src/lib/northstar-client.ts` and point `baseUrl`
 * at your local backend (`http://localhost:8000`) or ngrok/deployed URL.
 */

export type ResearchModule =
  | 'competitors'
  | 'pricing_payments'
  | 'marketing_ads'
  | 'website_ux'
  | 'trends'
  | 'time_machine';

export type UnlockPlan = 'one_time_audit' | 'realtime_tracking';

export interface ChannelInput {
  type: 'website' | 'instagram' | 'facebook' | 'tiktok' | 'linkedin' | 'google_maps' | 'custom' | string;
  label: string;
  value: string;
}

export interface ResearchStartRequest {
  business_name?: string;
  website_url: string;
  location?: string;
  industry?: string;
  channels?: ChannelInput[];
  competitor_urls?: string[];
  modules?: ResearchModule[];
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
  error?: string | null;
  report?: FullAuditReport | null;
}

export interface HealthResponse {
  status: string;
  keenable_mode: string;
  llm_providers: string[];
  creem_mode: string;
  creem_provisioned_smb_stores: number;
  boat_configured: boolean;
  boat_provisioned_vms: number;
  verda_brain_configured: boolean;
  jobs_count: number;
}

export interface CreemCheckoutResponse {
  checkout_url: string;
  checkout_id: string;
  plan: UnlockPlan | string;
  price_label: string;
  sandbox_mode: boolean;
  claim_url?: string | null;
}

export interface ProvisionSmbStoreRequest {
  product_name?: string;
  product_description?: string;
  price_eur?: number;
  billing_type?: 'onetime' | 'recurring';
  customer_email?: string;
  force_new?: boolean;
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
  product: {
    id: string;
    name: string;
    description: string;
    price_eur: number;
    price_cents: number;
    currency: string;
    billing_type: string;
    billing_period: string;
    price_label: string;
  };
  checkout: {
    id: string;
    checkout_url: string;
    status: string;
    mode: string;
  };
  customer_checkout_url: string;
  next_steps: string[];
}

export interface CompileBrainResponse {
  job_id: string;
  compiled: boolean;
  mode: 'verda_gpu_lora' | 'verda_inference_memo_3turn' | string;
  memo_training_status?: string;
  verda_brain_url_configured: boolean;
  model_name: string;
  dossier_chars: number;
  message?: string;
  internalize_url?: string;
  fallback_reason?: string;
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

export interface BoatVmProvisionRequest {
  ttl_seconds?: number;
  deploy_watcher?: boolean;
  force_new?: boolean;
}

export interface BoatVmProvisionResponse {
  job_id: string;
  provisioned: boolean;
  provisioned_live: boolean;
  cached: boolean;
  status: string;
  vm_id: string;
  sandbox_id: string;
  id: string;
  vm_name: string;
  name: string;
  region?: string;
  size: string;
  ttl_seconds?: number;
  watcher_uploaded?: boolean;
  watcher_started?: boolean;
  url: string;
  dashboard_url: string;
  stop_url?: string;
  message?: string;
  fallback_reason?: string | null;
}

export interface MonitorStatusResponse {
  monitoring_active: boolean;
  blueprint: {
    job_id: string;
    status: string;
    activated_at: string;
    provider: string;
    boat_api_configured: boolean;
    vm_tier: string;
    fork_strategy: string;
    tracked_competitors: Array<{ name: string; url: string }>;
    callback_url: string;
    simulate_alert_url: string;
    provision_vm_url: string;
    keenable_monitor_cli: string;
    boat_cli_commands: string[];
    watcher_script: string;
  };
  alerts: MonitorAlert[];
  provisioned_vm?: BoatVmProvisionResponse | null;
}

export interface SimulateAlertRequest {
  competitor_name?: string;
  verdict?: 'COPY' | 'AVOID' | 'WATCH';
  what_changed?: string;
}

export interface SimulateAlertResponse {
  received: boolean;
  alert: MonitorAlert;
  alerts_count: number;
  monitoring_active: boolean;
}

export interface StreamResearchHandlers {
  onProgress?: (event: ProgressEvent) => void;
  onCompleted?: (job: JobStatusResponse) => void;
  onFailed?: (errorMessage: string) => void;
  pollIntervalMs?: number;
}

export class NorthstarApiError extends Error {
  readonly status: number;
  readonly detail: string;

  constructor(status: number, detail: string) {
    super(detail || `Northstar API error (${status})`);
    this.name = 'NorthstarApiError';
    this.status = status;
    this.detail = detail;
  }
}

export interface NorthstarClientOptions {
  /** Backend origin without trailing slash, e.g. "http://localhost:8000" or "" for same-origin proxy */
  baseUrl?: string;
  /** Optional custom fetch implementation (useful in SSR or tests) */
  fetchImpl?: typeof fetch;
}

function normalizeBaseUrl(raw?: string): string {
  if (!raw) return '';
  return raw.trim().replace(/\/+$/, '');
}

export function createNorthstarClient(options: NorthstarClientOptions = {}) {
  const baseUrl = normalizeBaseUrl(options.baseUrl);
  const fetcher: typeof fetch = options.fetchImpl ?? globalThis.fetch.bind(globalThis);

  async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetcher(`${baseUrl}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) {
      let detail = `Request failed (${res.status})`;
      try {
        const body = await res.json();
        if (body && typeof body.detail === 'string') {
          detail = body.detail;
        }
      } catch {
        const text = await res.text().catch(() => '');
        if (text) detail = text;
      }
      throw new NorthstarApiError(res.status, detail);
    }
    return (await res.json()) as T;
  }

  return {
    baseUrl,

    health(): Promise<HealthResponse> {
      return requestJson<HealthResponse>('/api/health');
    },

    startResearch(payload: ResearchStartRequest): Promise<JobStatusResponse> {
      return requestJson<JobStatusResponse>('/api/research/start', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },

    getResearch(jobId: string): Promise<JobStatusResponse> {
      return requestJson<JobStatusResponse>(`/api/research/${encodeURIComponent(jobId)}`);
    },

    exportResearchJson(jobId: string): Promise<FullAuditReport> {
      return requestJson<FullAuditReport>(`/api/research/${encodeURIComponent(jobId)}/raw-export`);
    },

    /**
     * Subscribe to real-time SSE audit progress with automatic polling failover
     * if the network drops EventSource mid-audit. Returns an unsubscribe cleanup fn.
     */
    streamResearch(jobId: string, handlers: StreamResearchHandlers): () => void {
      let closed = false;
      let pollTimer: ReturnType<typeof setTimeout> | null = null;
      let es: EventSource | null = null;
      let lastSeenCount = 0;
      const pollMs = handlers.pollIntervalMs ?? 2000;

      const cleanup = () => {
        closed = true;
        if (es) {
          es.close();
          es = null;
        }
        if (pollTimer) {
          clearTimeout(pollTimer);
          pollTimer = null;
        }
      };

      const startPollingFallback = () => {
        if (closed) return;
        const tick = async () => {
          if (closed) return;
          try {
            const job = await requestJson<JobStatusResponse>(`/api/research/${encodeURIComponent(jobId)}`);
            if (closed) return;
            if (job.events.length > lastSeenCount) {
              for (const ev of job.events.slice(lastSeenCount)) {
                handlers.onProgress?.(ev);
              }
              lastSeenCount = job.events.length;
            }
            if (job.status === 'completed') {
              cleanup();
              handlers.onCompleted?.(job);
              return;
            }
            if (job.status === 'failed') {
              cleanup();
              handlers.onFailed?.(job.error || 'Research job failed');
              return;
            }
          } catch {
            // Keep retrying while transient network issue clears
          }
          if (!closed) {
            pollTimer = setTimeout(tick, pollMs);
          }
        };
        pollTimer = setTimeout(tick, pollMs);
      };

      if (typeof EventSource === 'undefined') {
        startPollingFallback();
        return cleanup;
      }

      es = new EventSource(`${baseUrl}/api/research/${encodeURIComponent(jobId)}/stream`);

      es.addEventListener('progress', (e) => {
        if (closed) return;
        try {
          const ev = JSON.parse((e as MessageEvent).data) as ProgressEvent;
          lastSeenCount += 1;
          handlers.onProgress?.(ev);
        } catch {
          // Ignore malformed chunk
        }
      });

      es.addEventListener('completed', (e) => {
        if (closed) return;
        try {
          const job = JSON.parse((e as MessageEvent).data) as JobStatusResponse;
          cleanup();
          handlers.onCompleted?.(job);
        } catch {
          cleanup();
          handlers.onFailed?.('Malformed completion payload');
        }
      });

      es.addEventListener('failed', (e) => {
        if (closed) return;
        try {
          const job = JSON.parse((e as MessageEvent).data) as JobStatusResponse;
          cleanup();
          handlers.onFailed?.(job.error || 'Research job failed');
        } catch {
          cleanup();
          handlers.onFailed?.('Research job failed');
        }
      });

      es.onerror = () => {
        if (closed) return;
        es?.close();
        es = null;
        startPollingFallback();
      };

      return cleanup;
    },

    createCreemCheckout(
      jobId: string,
      plan: UnlockPlan = 'one_time_audit',
      customerEmail?: string
    ): Promise<CreemCheckoutResponse> {
      return requestJson<CreemCheckoutResponse>('/api/creem/checkout', {
        method: 'POST',
        body: JSON.stringify({
          job_id: jobId,
          plan,
          customer_email: customerEmail || undefined,
        }),
      });
    },

    /** Killer Two-Sided CREEM Move: autonomously open a brand-new claimable CREEM store for the audited SMB */
    provisionSmbCreemStore(
      jobId: string,
      opts: ProvisionSmbStoreRequest = {}
    ): Promise<ProvisionedSmbStoreResponse> {
      return requestJson<ProvisionedSmbStoreResponse>(
        `/api/creem/provision-smb-store/${encodeURIComponent(jobId)}`,
        {
          method: 'POST',
          body: JSON.stringify(opts),
        }
      );
    },

    getProvisionedSmbCreemStore(jobId: string): Promise<Partial<ProvisionedSmbStoreResponse> & { job_id: string; provisioned: boolean }> {
      return requestJson(`/api/creem/provision-smb-store/${encodeURIComponent(jobId)}`);
    },

    unlockAudit(jobId: string, plan: UnlockPlan = 'one_time_audit'): Promise<JobStatusResponse> {
      return requestJson<JobStatusResponse>(
        `/api/research/${encodeURIComponent(jobId)}/unlock?plan=${encodeURIComponent(plan)}`,
        { method: 'POST' }
      );
    },

    /** Requires active €49/mo Pro subscription (monitoring_active === true); throws 402 otherwise */
    compileBrain(jobId: string): Promise<CompileBrainResponse> {
      return requestJson<CompileBrainResponse>(
        `/api/research/${encodeURIComponent(jobId)}/compile-brain`,
        { method: 'POST' }
      );
    },

    /** Requires active €49/mo Pro subscription (monitoring_active === true); throws 402 otherwise */
    askCompanyBrain(
      jobId: string,
      question: string,
      useThreeTurnMemo = true
    ): Promise<BrainQuestionResponse> {
      return requestJson<BrainQuestionResponse>(
        `/api/research/${encodeURIComponent(jobId)}/ask`,
        {
          method: 'POST',
          body: JSON.stringify({
            question,
            use_three_turn_memo: useThreeTurnMemo,
          }),
        }
      );
    },

    getMonitor(jobId: string): Promise<MonitorStatusResponse> {
      return requestJson<MonitorStatusResponse>(`/api/monitor/${encodeURIComponent(jobId)}`);
    },

    getBoatStatus(): Promise<Record<string, unknown>> {
      return requestJson<Record<string, unknown>>('/api/monitor/boat/status');
    },

    /** Requires active €49/mo Pro subscription (monitoring_active === true); throws 402 otherwise */
    provisionBoatVm(
      jobId: string,
      opts: BoatVmProvisionRequest = {}
    ): Promise<BoatVmProvisionResponse> {
      return requestJson<BoatVmProvisionResponse>(
        `/api/monitor/${encodeURIComponent(jobId)}/provision-vm`,
        {
          method: 'POST',
          body: JSON.stringify(opts),
        }
      );
    },

    stopBoatVm(jobId: string): Promise<{ job_id: string; stopped: boolean; status?: string }> {
      return requestJson(`/api/monitor/${encodeURIComponent(jobId)}/stop-vm`, {
        method: 'POST',
      });
    },

    simulateAlert(jobId: string, opts: SimulateAlertRequest = {}): Promise<SimulateAlertResponse> {
      return requestJson<SimulateAlertResponse>(
        `/api/monitor/${encodeURIComponent(jobId)}/simulate-alert`,
        {
          method: 'POST',
          body: JSON.stringify(opts),
        }
      );
    },
  };
}

export type NorthstarClient = ReturnType<typeof createNorthstarClient>;
