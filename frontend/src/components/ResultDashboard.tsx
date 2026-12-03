import React, { useEffect, useMemo, useRef, useState } from 'react';
import { OwnerWatch } from './OwnerWatch';
import { SiteFixTest } from './SiteFixTest';
import { ShopperExperiment } from './ShopperExperiment';
import {
  Activity,
  ArrowUpRight,
  Bell,
  Brain,
  Check,
  ChevronDown,
  Copy,
  Cpu,
  ExternalLink,
  Globe,
  LayoutDashboard,
  ListChecks,
  Lock,
  MapPin,
  Megaphone,
  MessageSquare,
  PanelLeft,
  Radar,
  Send,
  Server,
  SlidersHorizontal,
  Sparkles,
  Store,
  TrendingUp,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  askCompanyBrain,
  compileCompanyBrain,
  createCreemCheckout,
  fetchMonitorBlueprint,
  fetchProvisionedSmbStore,
  getApiDocsUrl,
  provisionBoatMonitorVm,
  provisionSmbCreemStore,
  simulateMonitorAlert,
  unlockAudit,
} from '../api';
import type {
  BoatVmProvisionResponse,
  BrainQuestionResponse,
  CompileBrainResponse,
  CreemCheckoutResponse,
  DeepIntelPayload,
  FullAuditReport,
  ImprovementCard,
  MonitorAlert,
  MonitorBlueprint,
  ProvisionedSmbStoreResponse,
} from '../types';

interface Props {
  report: FullAuditReport;
  techView: boolean;
  onToggleTechView?: () => void;
  copiedJson?: boolean;
  onCopyAuditJson?: () => void;
  onReportUpdated: (report: FullAuditReport) => void;
  onReset: () => void;
}

type SectionId =
  | 'overview'
  | 'action_plan'
  | 'competitors'
  | 'maps_reviews'
  | 'social_ads'
  | 'advisor';

const SECTION_LABELS: Record<SectionId, string> = {
  overview: 'Overview',
  action_plan: 'Action Plan',
  competitors: 'Competitors & Pricing',
  maps_reviews: 'Google Maps & Reviews',
  social_ads: 'Social Media & Ads',
  advisor: 'Business Advisor',
};

function stripEmDash(text: string): string {
  return text.replace(/\s*\u2014\s*/g, ': ').replace(/\s+\u2013\s+/g, ' to ');
}

function statusColorClass(status: string): string {
  const s = (status || '').trim().toLowerCase();
  if (s === 'strong' || s === 'active') return 'text-emeraldInk';
  if (s === 'partial' || s === 'weak') return 'text-amberInk';
  return 'text-roseInk';
}

function formatStatusLabel(status: string): string {
  const s = (status || '').trim();
  if (!s) return 'Unknown';
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function useCountUp(target: number, resetKey: string, durationMs = 750): number {
  const [value, setValue] = useState<number>(() => (prefersReducedMotion() ? target : 0));

  useEffect(() => {
    if (prefersReducedMotion() || target <= 0) {
      setValue(target);
      return;
    }
    let rafId = 0;
    let startTime: number | null = null;

    const tick = (now: number) => {
      if (startTime === null) startTime = now;
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    setValue(0);
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, resetKey, durationMs]);

  return value;
}

function extractCopyableAsset(step: string): string | null {
  const cleaned = stripEmDash(step).trim();
  if (/^ready-to-/i.test(cleaned)) {
    const colonIdx = cleaned.indexOf(':');
    const body = colonIdx >= 0 ? cleaned.slice(colonIdx + 1).trim() : cleaned;
    return body.replace(/^["'\u201C]+|["'\u201D]+$/g, '').trim() || cleaned;
  }
  const quoteMatch = cleaned.match(/["\u201C]([^"\u201D]{12,})["\u201D]/);
  if (quoteMatch && quoteMatch[1]) {
    return quoteMatch[1].trim();
  }
  return null;
}

export const ResultDashboard: React.FC<Props> = ({
  report,
  techView,
  onToggleTechView,
  copiedJson = false,
  onCopyAuditJson,
  onReportUpdated,
  onReset,
}) => {
  const initialSection: SectionId =
    new URLSearchParams(window.location.search).get('tab') === 'watch'
      ? 'competitors'
      : 'overview';

  const [activeSection, setActiveSection] = useState<SectionId>(initialSection);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState<string>(report.improvements[0]?.id || '');
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState<string | null>(null);
  const [checkoutInfo, setCheckoutInfo] = useState<CreemCheckoutResponse | null>(null);
  const [checkoutError, setCheckoutError] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [advisorTechOpen, setAdvisorTechOpen] = useState(techView);
  const [monitorTechOpen, setMonitorTechOpen] = useState(techView);
  const [watchInfraOpen, setWatchInfraOpen] = useState(techView);
  const [barsMounted, setBarsMounted] = useState(() => prefersReducedMotion());
  const [justUnlocked, setJustUnlocked] = useState(false);
  const [copiedSnippetKey, setCopiedSnippetKey] = useState<string | null>(null);
  const prevUnlockStateRef = useRef<{ jobId: string; unlocked: boolean }>({
    jobId: report.job_id,
    unlocked: report.unlocked,
  });

  // Company Brain Q&A state
  const [brainQuestion, setBrainQuestion] = useState('');
  const [brainBusy, setBrainBusy] = useState(false);
  const [brainAnswer, setBrainAnswer] = useState<BrainQuestionResponse | null>(null);
  const [brainError, setBrainError] = useState('');
  const [brainCompileBusy, setBrainCompileBusy] = useState(false);
  const [brainCompileResult, setBrainCompileResult] = useState<CompileBrainResponse | null>(null);
  const [brainCompileError, setBrainCompileError] = useState('');

  // CREEM autonomous SMB store provisioning state
  const [smbStore, setSmbStore] = useState<ProvisionedSmbStoreResponse | null>(null);
  const [smbStoreBusy, setSmbStoreBusy] = useState(false);
  const [smbStoreError, setSmbStoreError] = useState('');

  // Boat monitor + live alerts + live VM provisioning state
  const [monitorData, setMonitorData] = useState<MonitorBlueprint | null>(null);
  const [monitorAlerts, setMonitorAlerts] = useState<MonitorAlert[]>([]);
  const [simulateVerdict, setSimulateVerdict] = useState<'COPY' | 'AVOID'>('COPY');
  const [simulateBusy, setSimulateBusy] = useState(false);
  const [simulateError, setSimulateError] = useState('');
  const [boatVm, setBoatVm] = useState<BoatVmProvisionResponse | null>(null);
  const [boatVmBusy, setBoatVmBusy] = useState(false);
  const [boatVmError, setBoatVmError] = useState('');

  useEffect(() => {
    setAdvisorTechOpen(techView);
    setMonitorTechOpen(techView);
    if (techView) {
      setWatchInfraOpen(true);
    }
  }, [techView]);

  useEffect(() => {
    const prev = prevUnlockStateRef.current;
    if (prev.jobId === report.job_id && !prev.unlocked && report.unlocked) {
      setJustUnlocked(true);
    } else if (prev.jobId !== report.job_id) {
      setJustUnlocked(false);
    }
    prevUnlockStateRef.current = { jobId: report.job_id, unlocked: report.unlocked };
  }, [report.job_id, report.unlocked]);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setBarsMounted(true);
      return;
    }
    setBarsMounted(false);
    const rafId = window.requestAnimationFrame(() => {
      setBarsMounted(true);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [report.job_id, activeSection]);

  const animatedHealthScore = useCountUp(report.metrics.overall_growth_score, report.job_id, 750);
  const animatedUpsideLow = useCountUp(
    report.metrics.total_estimated_monthly_upside_low_eur,
    report.job_id,
    750
  );
  const animatedUpsideHigh = useCountUp(
    report.metrics.total_estimated_monthly_upside_high_eur,
    report.job_id,
    750
  );

  const handleCopySnippet = async (key: string, text: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const el = document.createElement('textarea');
        el.value = text;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopiedSnippetKey(key);
      window.setTimeout(() => {
        setCopiedSnippetKey((curr) => (curr === key ? null : curr));
      }, 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileNavOpen(false);
        setPaywallOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setSelectedCardId(report.improvements[0]?.id || '');
    setCheckoutInfo(null);
    setCheckoutError('');
    setBrainAnswer(null);
    setBrainError('');
    setSmbStore(null);
    setSmbStoreError('');
    setMonitorAlerts([]);
    setSimulateError('');
    setBoatVm(null);
    setBoatVmError('');
    setBrainCompileResult(null);
    setBrainCompileError('');

    fetchProvisionedSmbStore(report.job_id)
      .then((res) => {
        if (!cancelled && res.provisioned && res.store_id && res.product && res.customer_checkout_url) {
          setSmbStore(res as ProvisionedSmbStoreResponse);
        }
      })
      .catch(() => {
        // Ignore silent hydration failure
      });

    fetchMonitorBlueprint(report.job_id)
      .then((res) => {
        if (!cancelled) {
          setMonitorData(res.blueprint || null);
          setMonitorAlerts(res.alerts || []);
          if (res.provisioned_vm) {
            setBoatVm(res.provisioned_vm);
          }
        }
      })
      .catch(() => {
        // Ignore silent hydration failure
      });

    return () => {
      cancelled = true;
    };
  }, [report.job_id]);

  const selectedCard: ImprovementCard | undefined = useMemo(
    () => report.improvements.find((c) => c.id === selectedCardId) || report.improvements[0],
    [report.improvements, selectedCardId]
  );

  const missingOnlinePayments = useMemo(() => {
    const telemetryFlag = report.engine_telemetry?.missing_online_payments;
    if (typeof telemetryFlag === 'boolean') return telemetryFlag;
    if (report.profile.tech_signals) {
      return !report.profile.tech_signals.has_online_checkout;
    }
    return false;
  }, [report.engine_telemetry, report.profile.tech_signals]);

  const partnerMentionsCreem = Boolean(
    selectedCard?.partner_recommendation?.partner_name.toLowerCase().includes('creem')
  );
  const showCreemStoreProvisioner = partnerMentionsCreem || missingOnlinePayments;

  const rawBrainMode =
    brainCompileResult?.mode ||
    (typeof report.engine_telemetry?.verda_brain_mode === 'string'
      ? report.engine_telemetry.verda_brain_mode
      : null);
  const activeBrainMode =
    report.monitoring_active && rawBrainMode && rawBrainMode !== 'subscription_required_not_trained'
      ? rawBrainMode
      : null;

  const auditElapsedSec = useMemo(() => {
    const val =
      report.engine_telemetry?.elapsed_seconds ?? report.engine_telemetry?.total_elapsed_seconds;
    return typeof val === 'number' && Number.isFinite(val) && val > 0 ? val : null;
  }, [report.engine_telemetry]);

  const domainAgeYears = useMemo(() => {
    const val =
      report.engine_telemetry?.domain_age_years ?? report.engine_telemetry?.rdap_domain_age_years;
    return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : null;
  }, [report.engine_telemetry]);

  const deepIntel = useMemo<DeepIntelPayload | null>(() => {
    const raw = report.engine_telemetry?.deep_intel;
    if (!raw || typeof raw !== 'object') return null;
    return raw as DeepIntelPayload;
  }, [report.engine_telemetry]);

  const healthPillars = useMemo(() => {
    if (!deepIntel || !Array.isArray(deepIntel.health_pillars)) return [];
    return deepIntel.health_pillars.filter(
      (p) => p && typeof p.label === 'string' && typeof p.score === 'number'
    );
  }, [deepIntel]);

  const localVisibility = deepIntel?.local_visibility ?? null;
  const reviewIntel = deepIntel?.review_intelligence ?? null;
  const priceBenchmark = deepIntel?.price_benchmark ?? null;
  const googleMaps = deepIntel?.google_maps ?? null;
  const socialPresence = deepIntel?.social_presence ?? null;
  const paidAds = deepIntel?.paid_ads ?? null;
  const channelMatrix = useMemo(() => {
    if (!deepIntel || !Array.isArray(deepIntel.channel_matrix)) return [];
    return deepIntel.channel_matrix.filter((row) => row && typeof row.channel === 'string');
  }, [deepIntel]);

  const displayHost = useMemo(() => {
    try {
      return new URL(report.profile.website_url).hostname.replace(/^www\./, '');
    } catch {
      return report.profile.website_url;
    }
  }, [report.profile.website_url]);

  const navigateTo = (section: SectionId) => {
    setActiveSection(section);
    setMobileNavOpen(false);
  };

  const handleCardClick = (card: ImprovementCard) => {
    setSelectedCardId(card.id);
    if (card.is_locked) {
      setCheckoutError('');
      setPaywallOpen(true);
      return;
    }
    setActiveSection('action_plan');
  };

  const handleStartCreemCheckout = async (plan: 'one_time_audit' | 'realtime_tracking') => {
    setCheckoutBusy(plan);
    setCheckoutError('');
    try {
      const res = await createCreemCheckout(report.job_id, plan, customerEmail);
      setCheckoutInfo(res);
      window.open(res.checkout_url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setCheckoutError(
        err instanceof Error
          ? err.message
          : 'Unable to open checkout. You can use the local preview unlock shortcut below.'
      );
    } finally {
      setCheckoutBusy(null);
    }
  };

  const handleCompleteSandboxUnlock = async (plan: 'one_time_audit' | 'realtime_tracking') => {
    setCheckoutBusy(`verify-${plan}`);
    setCheckoutError('');
    try {
      const updated = await unlockAudit(report.job_id, plan, checkoutInfo?.checkout_id);
      if (updated.report) {
        onReportUpdated(updated.report);
        setPaywallOpen(false);
        setCheckoutInfo(null);
        if (plan === 'realtime_tracking') {
          const mon = await fetchMonitorBlueprint(report.job_id);
          setMonitorData(mon.blueprint);
          setMonitorAlerts(mon.alerts || []);
          if (mon.provisioned_vm) {
            setBoatVm(mon.provisioned_vm);
          }
        }
      }
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Unable to unlock plan');
    } finally {
      setCheckoutBusy(null);
    }
  };

  const handleProvisionSmbStore = async () => {
    setSmbStoreBusy(true);
    setSmbStoreError('');
    try {
      const provisioned = await provisionSmbCreemStore(report.job_id);
      setSmbStore(provisioned);
    } catch (err) {
      setSmbStoreError(err instanceof Error ? err.message : 'Unable to create online checkout');
    } finally {
      setSmbStoreBusy(false);
    }
  };

  const handleSimulateAlert = async (verdictOverride?: 'COPY' | 'AVOID') => {
    const targetVerdict = verdictOverride ?? simulateVerdict;
    setSimulateBusy(true);
    setSimulateError('');
    try {
      const res = await simulateMonitorAlert(report.job_id, { verdict: targetVerdict });
      if (res.alert) {
        setMonitorAlerts((prev) => {
          const existingIds = new Set(prev.map((a) => a.alert_id).filter(Boolean));
          if (res.alert.alert_id && existingIds.has(res.alert.alert_id)) {
            return prev;
          }
          return [res.alert, ...prev];
        });
      }
      setSimulateVerdict(targetVerdict === 'COPY' ? 'AVOID' : 'COPY');
    } catch (err) {
      setSimulateError(err instanceof Error ? err.message : 'Unable to simulate competitor alert');
    } finally {
      setSimulateBusy(false);
    }
  };

  const handleCompileBrain = async () => {
    setBrainCompileBusy(true);
    setBrainCompileError('');
    try {
      const res = await compileCompanyBrain(report.job_id);
      setBrainCompileResult(res);
    } catch (err) {
      setBrainCompileError(err instanceof Error ? err.message : 'Unable to compile Verda GPU Brain');
    } finally {
      setBrainCompileBusy(false);
    }
  };

  const handleAskBrain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brainQuestion.trim()) return;
    setBrainBusy(true);
    setBrainError('');
    try {
      const res = await askCompanyBrain(report.job_id, brainQuestion.trim(), true);
      setBrainAnswer(res);
    } catch (err) {
      setBrainError(err instanceof Error ? err.message : 'Unable to reach your business advisor');
    } finally {
      setBrainBusy(false);
    }
  };

  const handleProvisionBoatVm = async () => {
    setBoatVmBusy(true);
    setBoatVmError('');
    try {
      const res = await provisionBoatMonitorVm(report.job_id);
      setBoatVm(res);
    } catch (err) {
      setBoatVmError(err instanceof Error ? err.message : 'Unable to launch live Boat.dev VM');
    } finally {
      setBoatVmBusy(false);
    }
  };

  const navItems: {
    id: SectionId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'action_plan', label: 'Action Plan', icon: ListChecks, count: report.improvements.length },
    {
      id: 'competitors',
      label: 'Competitors & Pricing',
      icon: Users,
      count: monitorAlerts.length > 0 ? monitorAlerts.length : report.competitors.length,
    },
    { id: 'maps_reviews', label: 'Google Maps & Reviews', icon: MapPin },
    { id: 'social_ads', label: 'Social Media & Ads', icon: Megaphone },
    { id: 'advisor', label: 'Business Advisor', icon: MessageSquare },
  ];

  const renderCreemStoreProvisioner = () => (
    <div className="mt-4 border-t border-hairline pt-4">
      {!smbStore ? (
        <div className="space-y-2">
          <button
            type="button"
            disabled={smbStoreBusy}
            onClick={handleProvisionSmbStore}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-accentHover disabled:opacity-50"
          >
            <Store className="h-4 w-4 shrink-0" />
            <span>
              {smbStoreBusy
                ? `Creating checkout for ${report.profile.business_name}...`
                : 'Create my online checkout in 1 click'}
            </span>
          </button>
          <p className="text-xs leading-relaxed text-muted">
            Ready-to-claim CREEM store with €10,000 fee-free processing. Sets up a starter checkout link you can preview and own right away.
          </p>
        </div>
      ) : (
        <div className="space-y-3 rounded-lg bg-canvas p-4">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-emeraldInk">
              {smbStore.provisioned_live ? 'Your online checkout is ready' : 'Checkout preview ready'}
            </span>
            {techView && <span className="tabular text-muted">{smbStore.store_id}</span>}
          </div>

          <div className="space-y-0.5">
            <p className="text-sm font-bold text-ink">{stripEmDash(smbStore.product.name)}</p>
            <p className="tabular text-base font-extrabold text-emeraldInk">
              {smbStore.product.price_label}
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <a
              href={smbStore.customer_checkout_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-accentHover"
            >
              <span>Preview customer checkout</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href={smbStore.claim_url || smbStore.claim_portal_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-hairline bg-surface px-3.5 py-2 text-sm font-semibold text-ink transition-colors duration-150 hover:border-ink/40"
            >
              <span>Claim &amp; own this store</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>

          <p className="text-xs leading-relaxed text-muted">
            Ready-to-claim CREEM store with <strong className="font-semibold text-ink">€10,000 fee-free</strong> processing. Take full ownership anytime at creem.io/claim.
          </p>

          {techView && !smbStore.provisioned_live && smbStore.fallback_reason && (
            <p className="text-xs text-muted">
              Sandbox fallback note: {stripEmDash(smbStore.fallback_reason)}
            </p>
          )}
        </div>
      )}

      {smbStoreError && (
        <p className="mt-2 text-sm font-medium text-roseInk">{smbStoreError}</p>
      )}
    </div>
  );

  const renderLiveAlertCard = (alert: MonitorAlert, idx: number) => {
    const verdictUpper = (alert.verdict || 'WATCH').toUpperCase();
    const verdictClass =
      verdictUpper === 'COPY'
        ? 'text-emeraldInk'
        : verdictUpper === 'AVOID'
          ? 'text-roseInk'
          : 'text-amberInk';
    const verdictLabel =
      verdictUpper === 'COPY'
        ? 'Copy this move'
        : verdictUpper === 'AVOID'
          ? 'Avoid this mistake'
          : 'Keep watching';

    return (
      <div
        key={alert.alert_id || `${alert.competitor_name}-${idx}`}
        className="space-y-2.5 bg-surface p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-ink">{alert.competitor_name}</h4>
            {techView && (
              <p className="text-xs text-muted">
                {alert.classified_by || 'verda:kimi-k3-1-pro'}
                {alert.source ? ` · ${alert.source}` : ''}
              </p>
            )}
          </div>
          <span className={`text-sm font-bold ${verdictClass}`}>{verdictLabel}</span>
        </div>

        <p className="text-sm leading-relaxed text-ink">
          <strong className="font-semibold">What changed:</strong> {stripEmDash(alert.what_changed)}
        </p>

        {alert.why_verdict && (
          <p className="text-sm leading-relaxed text-muted">
            <strong className="font-semibold text-ink">Why it matters:</strong> {stripEmDash(alert.why_verdict)}
          </p>
        )}

        {alert.estimated_monthly_impact_label && (
          <p className="tabular text-sm font-semibold text-emeraldInk">
            {stripEmDash(alert.estimated_monthly_impact_label)}
          </p>
        )}

        {alert.recommended_action && (
          <p className="border-t border-hairline pt-2.5 text-sm font-medium text-ink">
            Suggested next step: {stripEmDash(alert.recommended_action)}
          </p>
        )}
      </div>
    );
  };

  const renderSimulateAlertControls = () => (
    <div className="flex flex-wrap items-center gap-2">
      {techView && (
        <div
          className="inline-flex rounded-lg border border-hairline bg-canvas p-0.5 text-xs font-semibold"
          role="group"
          aria-label="Simulated alert verdict"
        >
          {(['COPY', 'AVOID'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setSimulateVerdict(v)}
              className={`rounded-md px-2.5 py-1 transition-colors duration-150 ${
                simulateVerdict === v
                  ? v === 'COPY'
                    ? 'bg-emeraldInk text-white'
                    : 'bg-roseInk text-white'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        disabled={simulateBusy}
        onClick={() => handleSimulateAlert()}
        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors duration-150 disabled:opacity-50 ${
          techView
            ? 'bg-ink text-white hover:bg-ink/90'
            : 'border border-hairline bg-surface text-ink hover:border-ink/40'
        }`}
      >
        <Bell className="h-3.5 w-3.5" />
        <span>
          {simulateBusy
            ? 'Checking for sample alert...'
            : techView
              ? 'Simulate live competitor alert'
              : 'Preview sample alert'}
        </span>
      </button>
    </div>
  );

  const renderActionCardsRow = () => (
    <div className="space-y-3">
      {justUnlocked && (
        <div
          role="status"
          className="animate-unlock-reveal flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emeraldInk/35 bg-emeraldInk/10 px-4 py-3 text-sm"
        >
          <span className="flex items-center gap-2 font-semibold text-emeraldInk">
            <span className="animate-check-pop flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emeraldInk text-white">
              <Check className="h-3 w-3" />
            </span>
            <span>
              Full Growth Plan unlocked via CREEM. All 5 playbooks, full competitor moves, and partner discounts are now open.
            </span>
          </span>
          <button
            type="button"
            onClick={() => setJustUnlocked(false)}
            className="text-xs font-semibold text-emeraldInk hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {report.improvements.map((card, cardIdx) => {
          const isSelected = selectedCard?.id === card.id && activeSection === 'action_plan';
          const locked = card.is_locked;
          const newlyRevealed = justUnlocked && !locked && !card.is_free_teaser;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => handleCardClick(card)}
              style={{ animationDelay: `${cardIdx * 60}ms` }}
              className={`animate-card-enter group relative flex min-h-[206px] flex-col justify-between rounded-xl border p-4 text-left transition-[border-color,transform] duration-150 ease-out hover:-translate-y-0.5 ${
                isSelected
                  ? 'border-accent bg-surface ring-1 ring-accent'
                  : newlyRevealed
                    ? 'border-emeraldInk/40 bg-surface'
                    : 'border-hairline bg-surface hover:border-ink/30'
              }`}
            >
              <div className={`space-y-2 ${newlyRevealed ? 'animate-unlock-reveal' : ''}`}>
                <div className="flex items-center justify-between gap-2 text-xs text-muted">
                  <span className="font-semibold text-ink">{card.category}</span>
                  <span className="tabular font-semibold text-emeraldInk">
                    {stripEmDash(card.estimated_monthly_impact_label.replace(' / mo', '/mo'))}
                  </span>
                </div>

                <h3 className="text-sm font-bold leading-snug text-ink">{stripEmDash(card.title)}</h3>

                {locked ? (
                  <div className="relative pt-1">
                    <p className="text-xs leading-relaxed text-muted">{stripEmDash(card.short_hook)}</p>
                    <div
                      aria-hidden="true"
                      className="mt-2.5 select-none space-y-1 blur-[4px] opacity-55"
                    >
                      <p className="text-xs text-ink">+ Step 1: Copy what works locally</p>
                      <p className="text-xs text-ink">+ Step 2: Launch easy online offer</p>
                    </div>
                  </div>
                ) : (
                  <ul className="space-y-1 pt-0.5 text-xs text-muted">
                    {(card.action_steps.length > 0 ? card.action_steps.slice(0, 2) : [card.short_hook]).map(
                      (step, idx) => (
                        <li key={idx} className="line-clamp-2">
                          + {stripEmDash(step)}
                        </li>
                      )
                    )}
                  </ul>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-hairline pt-2.5">
                <span className="text-xs font-medium text-muted">
                  {locked ? 'Unlock plan' : card.is_free_teaser ? 'Free preview' : 'Open steps'}
                </span>
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                    locked
                      ? 'border-hairline bg-canvas text-muted group-hover:border-accent group-hover:text-accent'
                      : `border-emeraldInk bg-emeraldInk text-white ${newlyRevealed ? 'animate-check-pop' : ''}`
                  }`}
                >
                  {locked ? <Lock className="h-3 w-3" /> : <Check className="h-3 w-3" />}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-[#F9FAFB]">
      {/* Zone 1: Brand + Audited SMB Identity */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-hairline px-4">
        <button
          type="button"
          onClick={() => navigateTo('overview')}
          className="min-w-0 text-left"
        >
          <p className="text-base font-extrabold tracking-[-0.03em] text-ink">Northstar</p>
          <p className="truncate text-xs text-muted">{displayHost}</p>
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="rounded-lg p-1.5 text-muted hover:text-ink lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Zone 2: 6 Flat SMB Navigation Items */}
      <nav aria-label="Growth plan sections" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTo(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex h-9 w-full items-center justify-between rounded-lg border px-3 text-sm transition-colors duration-150 ${
                active
                  ? 'border-hairline bg-surface font-semibold text-ink shadow-xs'
                  : 'border-transparent font-medium text-muted hover:bg-surface/70 hover:text-ink'
              }`}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-ink' : 'text-muted'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.count === 'number' && item.count > 0 && (
                <span className="tabular text-xs font-semibold text-muted">{item.count}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Upgrade Card + Tech & Judge Toggle + New Audit */}
      <div className="shrink-0 space-y-2.5 border-t border-hairline p-3">
        {(!report.unlocked || !report.monitoring_active) && (
          <div className="space-y-2 rounded-xl border border-hairline bg-surface p-3.5">
            <p className="text-sm font-bold text-ink">
              {!report.unlocked ? 'Unlock all 5 action plans' : 'Add 24/7 watch & advisor'}
            </p>
            <p className="text-xs leading-relaxed text-muted">
              {!report.unlocked
                ? 'One-time €29 for every tailored playbook, competitor move, and partner discount.'
                : 'Automatic competitor alerts plus your private AI business advisor (€49/mo).'}
            </p>
            <button
              type="button"
              onClick={() => {
                setCheckoutError('');
                setMobileNavOpen(false);
                setPaywallOpen(true);
              }}
              className="w-full rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-accentHover"
            >
              {!report.unlocked ? 'Unlock full plan (€29)' : 'Upgrade to €49/mo'}
            </button>
          </div>
        )}

        <div className="space-y-1">
          {onToggleTechView && (
            <button
              type="button"
              aria-pressed={techView}
              onClick={onToggleTechView}
              className={`flex h-9 w-full items-center justify-between rounded-lg border px-3 text-xs font-medium transition-colors duration-150 ${
                techView
                  ? 'border-ink bg-ink text-white'
                  : 'border-hairline bg-surface text-muted hover:border-ink/40 hover:text-ink'
              }`}
            >
              <span className="flex items-center gap-2">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Tech &amp; Judge view</span>
              </span>
              <span>{techView ? 'On' : 'Off'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onReset}
            className="flex h-9 w-full items-center justify-center rounded-lg border border-hairline bg-surface px-3 text-xs font-semibold text-ink transition-colors duration-150 hover:border-ink/40"
          >
            Start new check
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Desktop Persistent Sidebar (256px) */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-hairline">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-ink/40 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-hairline shadow-xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Workspace Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky 56px Workspace Topbar */}
        <header className="sticky top-0 z-30 border-b border-hairline bg-surface/95 backdrop-blur-sm">
          <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-hairline bg-surface text-ink transition-colors duration-150 hover:border-ink/40 lg:hidden"
                aria-label="Open navigation menu"
              >
                <PanelLeft className="h-4 w-4" />
              </button>
              <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
                <button
                  type="button"
                  onClick={() => navigateTo('overview')}
                  className="truncate font-medium text-muted transition-colors duration-150 hover:text-ink"
                >
                  {report.profile.business_name}
                </button>
                <span className="text-hairline">/</span>
                <span className="truncate font-semibold text-ink">
                  {SECTION_LABELS[activeSection]}
                </span>
              </nav>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              {!report.unlocked ? (
                <button
                  type="button"
                  onClick={() => {
                    setCheckoutError('');
                    setPaywallOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-accentHover"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Unlock full plan (€29)</span>
                </button>
              ) : !report.monitoring_active ? (
                <button
                  type="button"
                  onClick={() => {
                    setCheckoutError('');
                    setPaywallOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-3.5 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-ink/90"
                >
                  <Radar className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Add 24/7 watch &amp; advisor (€49/mo)</span>
                  <span className="sm:hidden">Upgrade (€49/mo)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigateTo('competitors')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emeraldInk/30 bg-emeraldInk/10 px-3.5 py-2 text-sm font-semibold text-emeraldInk"
                >
                  <Radar className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">24/7 watch active</span>
                  <span className="sm:hidden">24/7 active</span>
                </button>
              )}
            </div>
          </div>

          {/* Slim Tech & Judge Bar (only when Tech & Judge view is toggled ON) */}
          {techView && (
            <div className="border-t border-hairline bg-canvas px-4 py-2 sm:px-6 lg:px-8">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-medium text-muted">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular">
                  <span>Powered by Keenable · Verda · CREEM · Boat</span>
                  {auditElapsedSec !== null && (
                    <span>
                      Speed: <strong className="font-semibold text-ink">{auditElapsedSec.toFixed(1)}s</strong>
                    </span>
                  )}
                  <span>
                    Sources: <strong className="font-semibold text-ink">{report.metrics.sources_cited}</strong>
                  </span>
                  {domainAgeYears !== null && (
                    <span>
                      Domain age: <strong className="font-semibold text-ink">{domainAgeYears.toFixed(1)} yrs</strong>
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <a
                    href={getApiDocsUrl()}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-ink transition-colors duration-150 hover:text-accent"
                  >
                    API Docs
                  </a>
                  {onCopyAuditJson && (
                    <button
                      type="button"
                      onClick={onCopyAuditJson}
                      className={`inline-flex items-center gap-1 font-semibold transition-colors duration-150 ${
                        copiedJson ? 'text-emeraldInk' : 'text-ink hover:text-accent'
                      }`}
                    >
                      {copiedJson ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedJson ? 'Copied JSON' : 'Copy Audit JSON'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </header>

        {/* Main Workspace Canvas */}
        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          {/* ========================================================= */}
          {/* SECTION 1: OVERVIEW                                       */}
          {/* ========================================================= */}
          {activeSection === 'overview' && (
            <div className="space-y-6">
              <div className="space-y-2">
                <h1 className="text-2xl font-extrabold tracking-[-0.025em] text-ink sm:text-3xl">
                  {report.profile.business_name} growth plan
                </h1>
                <p className="max-w-[68ch] text-base leading-relaxed text-muted">
                  {stripEmDash(report.executive_summary)}
                </p>
                <p className="text-sm text-muted">
                  {report.profile.industry} · {report.profile.location}
                </p>
              </div>

              {/* 1-Click Autonomous CREEM Store Strip when missing online checkout */}
              {(missingOnlinePayments || smbStore) && (
                <div className="rounded-xl border border-emeraldInk/30 bg-surface p-5">
                  {!smbStore ? (
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div className="space-y-1">
                        <h2 className="text-base font-bold text-ink">
                          Take online payments on {report.profile.business_name} today
                        </h2>
                        <p className="text-sm text-muted">
                          We did not detect online checkout on your site. Launch a ready-to-claim CREEM store with €10,000 fee-free processing in one click.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={smbStoreBusy}
                        onClick={handleProvisionSmbStore}
                        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-accentHover disabled:opacity-50"
                      >
                        <Store className="h-4 w-4" />
                        <span>
                          {smbStoreBusy ? 'Creating checkout...' : 'Create my online checkout in 1 click'}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div className="space-y-0.5">
                        <p className="text-sm font-semibold text-emeraldInk">
                          {smbStore.provisioned_live
                            ? `Online checkout ready for ${report.profile.business_name}`
                            : `Checkout preview ready for ${report.profile.business_name}`}
                          {techView && (
                            <span className="tabular ml-2 text-xs font-medium text-muted">
                              ({smbStore.store_id})
                            </span>
                          )}
                        </p>
                        <p className="text-sm text-ink">
                          <strong className="font-bold">{stripEmDash(smbStore.product.name)}</strong>{' '}
                          <span className="tabular font-semibold text-emeraldInk">
                            ({smbStore.product.price_label})
                          </span>{' '}
                          · Ready-to-claim CREEM store with <strong className="font-semibold">€10,000 fee-free</strong> processing
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={smbStore.customer_checkout_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-accentHover"
                        >
                          <span>Preview customer checkout</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        <a
                          href={smbStore.claim_url || smbStore.claim_portal_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-canvas px-3.5 py-2 text-sm font-semibold text-ink transition-colors duration-150 hover:border-ink/40"
                        >
                          <span>Claim &amp; own this store</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </div>
                  )}
                  {smbStoreError && (
                    <p className="mt-2 text-sm font-medium text-roseInk">{smbStoreError}</p>
                  )}
                </div>
              )}

              {/* Signature Shadcn Hairline-Grid 4-Cell KPI Strip */}
              <section
                aria-label="Key business metrics"
                className="overflow-hidden rounded-xl border border-hairline bg-surface"
              >
                <div className="grid grid-cols-1 gap-px bg-hairline sm:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-2.5 bg-surface p-5">
                    <div className="w-fit rounded-md border border-hairline p-1.5 text-muted">
                      <Activity className="h-4 w-4" />
                    </div>
                    <p className="tabular text-2xl font-bold tracking-tight text-ink">
                      {animatedHealthScore}/100
                    </p>
                    <p className="text-sm text-muted">Business health score</p>
                  </div>

                  <div className="space-y-2.5 bg-surface p-5">
                    <div className="w-fit rounded-md border border-hairline p-1.5 text-muted">
                      <TrendingUp className="h-4 w-4" />
                    </div>
                    <p className="tabular text-2xl font-bold tracking-tight text-emeraldInk">
                      +€{animatedUpsideLow.toLocaleString()} to €{animatedUpsideHigh.toLocaleString()}
                    </p>
                    <p className="text-sm text-muted">Potential extra revenue / mo</p>
                  </div>

                  <div className="space-y-2.5 bg-surface p-5">
                    <div className="w-fit rounded-md border border-hairline p-1.5 text-muted">
                      <Users className="h-4 w-4" />
                    </div>
                    <p className="tabular text-2xl font-bold tracking-tight text-ink">
                      {report.competitors.length}
                    </p>
                    <p className="text-sm text-muted">Local competitors analyzed</p>
                  </div>

                  <div className="space-y-2.5 bg-surface p-5">
                    <div className="w-fit rounded-md border border-hairline p-1.5 text-muted">
                      <Zap className="h-4 w-4" />
                    </div>
                    <p className="tabular text-2xl font-bold tracking-tight text-ink">
                      {report.metrics.quick_wins_count}
                    </p>
                    <p className="text-sm text-muted">Quick wins ready this week</p>
                  </div>
                </div>
              </section>

              {/* 5 Plain-English Business Health Pillars (Hairline-Divided Shadcn Card) */}
              {healthPillars.length > 0 && (
                <section
                  aria-label="Business health breakdown"
                  className="overflow-hidden rounded-xl border border-hairline bg-surface"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-5 py-3.5">
                    <h2 className="text-sm font-semibold text-ink">
                      Where your business stands today
                    </h2>
                    <span className="text-xs text-muted">Scored out of 100 across 5 key areas</span>
                  </div>
                  <div className="grid grid-cols-1 gap-px bg-hairline sm:grid-cols-2 lg:grid-cols-5">
                    {healthPillars.map((pillar) => {
                      const score = Math.max(0, Math.min(100, Math.round(pillar.score)));
                      const scoreTextClass =
                        score >= 75 ? 'text-emeraldInk' : score >= 50 ? 'text-amberInk' : 'text-roseInk';
                      const barFillClass =
                        score >= 75 ? 'bg-emeraldInk' : score >= 50 ? 'bg-amberInk' : 'bg-roseInk';
                      return (
                        <div
                          key={pillar.id || pillar.label}
                          className="flex flex-col justify-between space-y-2.5 bg-surface p-4"
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-sm font-semibold leading-snug text-ink">
                                {stripEmDash(pillar.label)}
                              </span>
                              <span className={`tabular shrink-0 text-sm font-bold ${scoreTextClass}`}>
                                {score}/100
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                              <div
                                className={`h-full rounded-full transition-[width] duration-700 ease-out ${barFillClass}`}
                                style={{ width: `${barsMounted ? Math.max(4, score) : 0}%` }}
                              />
                            </div>
                          </div>
                          <p className="text-xs leading-relaxed text-muted">
                            {stripEmDash(pillar.verdict || '')}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* The 5 Horizontal Action Cards */}
              <section aria-label="Your top 5 ways to grow" className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-base font-bold text-ink">Your top 5 ways to grow</h2>
                  <p className="text-sm text-muted">
                    {report.unlocked
                      ? 'All 5 action plans unlocked. Click any card to view steps.'
                      : '1 action plan free to read; unlock all 5 for €29'}
                  </p>
                </div>
                {renderActionCardsRow()}
              </section>
            </div>
          )}

          {/* ========================================================= */}
          {/* SECTION 2: ACTION PLAN                                    */}
          {/* ========================================================= */}
          {activeSection === 'action_plan' && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h1 className="text-2xl font-extrabold tracking-[-0.025em] text-ink">
                  Your step-by-step action plan
                </h1>
                <p className="text-sm text-muted">
                  Pick any of the 5 improvements below to see what we found, why it pays off, and what to do first.
                </p>
              </div>

              {renderActionCardsRow()}

              {selectedCard && (
                <section className="rounded-xl border border-hairline bg-surface p-6 sm:p-8">
                  {selectedCard.is_locked ? (
                    <div className="mx-auto max-w-xl py-10 text-center">
                      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-canvas text-ink">
                        <Lock className="h-5 w-5" />
                      </div>
                      <h2 className="mb-2 text-xl font-bold text-ink">{stripEmDash(selectedCard.title)}</h2>
                      <p className="tabular mb-2 text-base font-semibold text-emeraldInk">
                        Potential extra revenue: {stripEmDash(selectedCard.estimated_monthly_impact_label)}
                      </p>
                      <p className="mb-6 text-base text-muted">{stripEmDash(selectedCard.short_hook)}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setCheckoutError('');
                          setPaywallOpen(true);
                        }}
                        className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-accentHover"
                      >
                        <span>Unlock full growth plan (€29)</span>
                        <ArrowUpRight className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                      <div className="space-y-6 lg:col-span-7">
                        <div>
                          <p className="mb-1 text-sm font-semibold text-accent">{selectedCard.category}</p>
                          <h2 className="text-xl font-bold text-ink">{stripEmDash(selectedCard.title)}</h2>
                        </div>

                        <div className="space-y-4 text-base text-ink">
                          <div>
                            <h3 className="mb-1 text-sm font-semibold text-muted">What we found</h3>
                            <p className="leading-relaxed">{stripEmDash(selectedCard.diagnosis || '')}</p>
                          </div>
                          {selectedCard.competitor_proof && (
                            <div>
                              <h3 className="mb-1 text-sm font-semibold text-muted">What your competitors do</h3>
                              <p className="leading-relaxed">{stripEmDash(selectedCard.competitor_proof)}</p>
                            </div>
                          )}
                          {selectedCard.why_it_matters && (
                            <div>
                              <h3 className="mb-1 text-sm font-semibold text-muted">Why this brings in more revenue</h3>
                              <p className="leading-relaxed">{stripEmDash(selectedCard.why_it_matters)}</p>
                            </div>
                          )}
                        </div>

                        <div>
                          <h3 className="mb-3 text-sm font-semibold text-muted">Your step-by-step plan</h3>
                          <ol className="space-y-2.5 text-base text-ink">
                            {selectedCard.action_steps.map((step, i) => {
                              const copyable = extractCopyableAsset(step);
                              const snippetKey = `step-${selectedCard.id}-${i}`;
                              const isCopied = copiedSnippetKey === snippetKey;
                              return (
                                <li key={i} className="flex items-start justify-between gap-3">
                                  <div className="flex items-start gap-3">
                                    <span className="tabular mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-canvas text-sm font-bold text-ink">
                                      {i + 1}
                                    </span>
                                    <span>{stripEmDash(step)}</span>
                                  </div>
                                  {copyable && (
                                    <button
                                      type="button"
                                      onClick={() => handleCopySnippet(snippetKey, copyable)}
                                      className={`mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors duration-150 ${
                                        isCopied
                                          ? 'border-emeraldInk/40 bg-emeraldInk/10 text-emeraldInk'
                                          : 'border-hairline bg-canvas text-muted hover:border-ink/40 hover:text-ink'
                                      }`}
                                    >
                                      {isCopied ? (
                                        <Check className="h-3 w-3" />
                                      ) : (
                                        <Copy className="h-3 w-3" />
                                      )}
                                      <span>{isCopied ? 'Copied' : 'Copy'}</span>
                                    </button>
                                  )}
                                </li>
                              );
                            })}
                          </ol>
                        </div>

                        <ShopperExperiment jobId={report.job_id} rank={selectedCard.rank} />

                        {selectedCard.citations.length > 0 && (
                          <div className="border-t border-hairline pt-4">
                            <h3 className="mb-2 text-sm font-semibold text-muted">
                              {techView ? 'Verified Keenable sources' : 'Pages we checked'}
                            </h3>
                            <div className="flex flex-wrap gap-3">
                              {selectedCard.citations.map((cit, i) => (
                                <a
                                  key={i}
                                  href={cit.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
                                >
                                  <span>{cit.title.slice(0, 46)}</span>
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Right column: Revenue Math + Honest Optional Partner Deal */}
                      <div className="space-y-6 border-t border-hairline pt-6 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
                        {selectedCard.revenue_math && (
                          <div className="space-y-3">
                            <h3 className="text-sm font-semibold text-muted">Potential extra revenue</h3>
                            <p className="tabular text-2xl font-extrabold text-emeraldInk">
                              +€{selectedCard.revenue_math.monthly_uplift_low_eur.toLocaleString()} to €
                              {selectedCard.revenue_math.monthly_uplift_high_eur.toLocaleString()} / mo
                            </p>
                            <p className="text-sm text-muted">
                              Pays back in:{' '}
                              <strong className="tabular text-ink">{selectedCard.revenue_math.payback_days} days</strong> · Time to set up:{' '}
                              <strong className="text-ink">{selectedCard.time_to_ship || 'This week'}</strong>
                            </p>
                            <div>
                              <h4 className="mb-1 text-xs font-semibold text-muted">How we estimated this</h4>
                              <p className="text-sm leading-relaxed text-muted">
                                {stripEmDash(selectedCard.revenue_math.formula_explanation)}
                              </p>
                            </div>
                          </div>
                        )}

                        {selectedCard.partner_recommendation ? (
                          <div className="border-t border-hairline pt-6">
                            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-accent">
                              <Sparkles className="h-4 w-4" />
                              <span>Recommended tool with partner discount</span>
                            </div>
                            <h3 className="text-lg font-bold text-ink">
                              {selectedCard.partner_recommendation.partner_name}
                            </h3>
                            <p className="mt-1 text-sm font-semibold text-emeraldInk">
                              {stripEmDash(selectedCard.partner_recommendation.discount_offer)}
                            </p>
                            <p className="mt-2 text-sm leading-relaxed text-muted">
                              {stripEmDash(selectedCard.partner_recommendation.reason)}
                            </p>
                            <a
                              href={selectedCard.partner_recommendation.cta_url}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-ink/90"
                            >
                              <span>{selectedCard.partner_recommendation.cta_label}</span>
                              <ArrowUpRight className="h-4 w-4" />
                            </a>
                            {showCreemStoreProvisioner && renderCreemStoreProvisioner()}
                          </div>
                        ) : (
                          showCreemStoreProvisioner && (
                            <div className="border-t border-hairline pt-6">
                              <h3 className="text-base font-bold text-ink">Start taking online payments</h3>
                              <p className="mt-1 text-sm text-muted">
                                We did not find online checkout on {report.profile.business_name}. Create a ready-to-claim CREEM store with a starter checkout link right now.
                              </p>
                              {renderCreemStoreProvisioner()}
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  )}
                </section>
              )}
            </div>
          )}

          {/* ========================================================= */}
          {/* SECTION 3: COMPETITORS & PRICING                          */}
          {/* ========================================================= */}
          {activeSection === 'competitors' && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h1 className="text-2xl font-extrabold tracking-[-0.025em] text-ink">
                  Competitors &amp; pricing
                </h1>
                <p className="text-sm text-muted">
                  See how nearby businesses price their offers, what they changed recently, and what to watch automatically.
                </p>
              </div>

              {/* Competitor Comparison Table Card */}
              <section className="overflow-hidden rounded-xl border border-hairline bg-surface">
                <div className="flex items-center gap-2 border-b border-hairline px-5 py-3.5">
                  <Users className="h-4 w-4 text-muted" />
                  <h2 className="text-sm font-semibold text-ink">
                    Local competitors compared ({report.competitors.length})
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-hairline bg-[#F9FAFB] text-muted">
                      <tr>
                        <th className="px-5 py-3 font-semibold">Competitor</th>
                        <th className="px-5 py-3 font-semibold">Takes online orders?</th>
                        <th className="px-5 py-3 font-semibold">Pricing &amp; offers</th>
                        <th className="px-5 py-3 font-semibold">What they do well</th>
                        <th className="px-5 py-3 font-semibold">Opportunity for you</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {report.competitors.map((comp) => (
                        <tr key={comp.website_url} className="align-top">
                          <td className="px-5 py-4">
                            <a
                              href={comp.website_url}
                              target="_blank"
                              rel="noreferrer"
                              className="font-semibold text-ink hover:text-accent hover:underline"
                            >
                              {comp.name}
                            </a>
                            <p className="mt-0.5 text-muted">{stripEmDash(comp.positioning)}</p>
                          </td>
                          <td className="px-5 py-4 font-semibold">
                            <span className={comp.has_online_payments ? 'text-emeraldInk' : 'text-roseInk'}>
                              {comp.has_online_payments ? 'Yes' : 'No'}
                            </span>
                          </td>
                          <td className="tabular px-5 py-4 text-muted">{stripEmDash(comp.pricing_summary)}</td>
                          <td className="px-5 py-4 text-ink">{stripEmDash(comp.key_advantage)}</td>
                          <td className="px-5 py-4 text-muted">{stripEmDash(comp.weakness)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Euro Price Benchmark Card */}
              {priceBenchmark &&
                (priceBenchmark.pricing_verdict ||
                  (Array.isArray(priceBenchmark.smb_anchor_prices) &&
                    priceBenchmark.smb_anchor_prices.length > 0) ||
                  (Array.isArray(priceBenchmark.competitor_offers) &&
                    priceBenchmark.competitor_offers.length > 0)) && (
                  <section className="overflow-hidden rounded-xl border border-hairline bg-surface">
                    <div className="flex items-center gap-2 border-b border-hairline px-5 py-3.5">
                      <TrendingUp className="h-4 w-4 text-muted" />
                      <h2 className="text-sm font-semibold text-ink">Euro price &amp; offer comparison</h2>
                    </div>
                    <div className="space-y-4 p-5">
                      {Array.isArray(priceBenchmark.smb_anchor_prices) &&
                        priceBenchmark.smb_anchor_prices.length > 0 && (
                          <p className="tabular text-sm text-muted">
                            <strong className="font-semibold text-ink">
                              {report.profile.business_name} prices we found:
                            </strong>{' '}
                            {priceBenchmark.smb_anchor_prices.map((p) => stripEmDash(p)).join(' · ')}
                          </p>
                        )}
                      {priceBenchmark.pricing_verdict && (
                        <p className="text-sm leading-relaxed text-ink">
                          {stripEmDash(priceBenchmark.pricing_verdict)}
                        </p>
                      )}
                      {Array.isArray(priceBenchmark.competitor_offers) &&
                        priceBenchmark.competitor_offers.length > 0 && (
                          <div className="overflow-x-auto border-t border-hairline pt-3">
                            <table className="w-full text-left text-sm">
                              <thead className="text-muted">
                                <tr>
                                  <th className="py-2 pr-4 font-semibold">Competitor</th>
                                  <th className="py-2 pr-4 font-semibold">Observed Euro prices</th>
                                  <th className="py-2 font-semibold">Standout offer</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-hairline">
                                {priceBenchmark.competitor_offers.map((offer, idx) => (
                                  <tr key={`${offer.competitor_name}-${idx}`}>
                                    <td className="py-2.5 pr-4 font-semibold text-ink">
                                      {offer.competitor_name}
                                    </td>
                                    <td className="tabular py-2.5 pr-4 font-medium text-ink">
                                      {stripEmDash(offer.price_range_eur)}
                                    </td>
                                    <td className="py-2.5 text-muted">
                                      {stripEmDash(offer.standout_hook)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                    </div>
                  </section>
                )}

              {/* Recent Competitor Moves (Copy vs. Avoid) */}
              <section className="overflow-hidden rounded-xl border border-hairline bg-surface">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-5 py-3.5">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-muted" />
                    <h2 className="text-sm font-semibold text-ink">
                      Recent competitor moves (copy what worked, skip what failed)
                    </h2>
                  </div>
                  {!report.unlocked && (
                    <button
                      type="button"
                      onClick={() => {
                        setCheckoutError('');
                        setPaywallOpen(true);
                      }}
                      className="text-xs font-semibold text-accent hover:underline"
                    >
                      See all recent moves
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-px bg-hairline md:grid-cols-2">
                  {report.competitor_changes.map((ch, idx) => (
                    <div key={idx} className="space-y-2.5 bg-surface p-5">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="text-sm font-bold text-ink">{ch.competitor_name}</h3>
                        <span
                          className={`text-sm font-bold ${
                            ch.verdict === 'copy'
                              ? 'text-emeraldInk'
                              : ch.verdict === 'avoid'
                                ? 'text-roseInk'
                                : 'text-amberInk'
                          }`}
                        >
                          {ch.verdict === 'copy'
                            ? 'Copy this move'
                            : ch.verdict === 'avoid'
                              ? 'Avoid this mistake'
                              : 'Keep watching'}
                        </span>
                      </div>
                      <p className="text-xs text-muted">{ch.timeframe}</p>
                      <p className="text-sm leading-relaxed text-ink">
                        <strong className="font-semibold">What changed:</strong> {stripEmDash(ch.what_changed)}
                      </p>
                      <p className="text-sm leading-relaxed text-muted">
                        <strong className="font-semibold text-ink">What happened:</strong>{' '}
                        {stripEmDash(ch.observed_outcome)}
                      </p>
                      <p className="border-t border-hairline pt-2.5 text-sm font-medium text-ink">
                        Suggested next step: {stripEmDash(ch.recommended_action)}
                      </p>
                        <SiteFixTest jobId={report.job_id} rank={`move-${idx}`} />
                    </div>
                  ))}
                </div>
              </section>

              {/* Preserved OwnerWatch Panel */}
              <OwnerWatch
                jobId={report.job_id}
                subscribed={report.monitoring_active}
                onUpgrade={() => {
                  setCheckoutError('');
                  setPaywallOpen(true);
                }}
              />

              {/* Collapsible 24/7 Automated Watch Infrastructure (Boat.dev + Live Demo Alert Simulator) */}
              <section className="overflow-hidden rounded-xl border border-hairline bg-surface">
                <button
                  type="button"
                  aria-expanded={watchInfraOpen || monitorAlerts.length > 0}
                  onClick={() => setWatchInfraOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors duration-150 hover:bg-[#F9FAFB]"
                >
                  <div className="flex items-center gap-2">
                    <Radar className="h-4 w-4 text-muted" />
                    <span className="text-sm font-semibold text-ink">
                      24/7 automated watch infrastructure{monitorAlerts.length > 0 ? ` (${monitorAlerts.length} alerts)` : ''}
                    </span>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 text-muted transition-transform duration-150 ${
                      watchInfraOpen || monitorAlerts.length > 0 ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {(watchInfraOpen || monitorAlerts.length > 0) && (
                  <div className="space-y-4 border-t border-hairline p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm text-muted">
                        Preview incoming competitor change alerts or launch a dedicated 24/7 Boat.dev Ubuntu VM watcher.
                      </p>
                      {renderSimulateAlertControls()}
                    </div>

                  {simulateError && (
                    <p className="text-sm font-medium text-roseInk">{simulateError}</p>
                  )}

                  {monitorAlerts.length > 0 ? (
                    <div className="overflow-hidden rounded-xl border border-hairline">
                      <div className="grid grid-cols-1 gap-px bg-hairline md:grid-cols-2">
                        {monitorAlerts.map((alert, idx) => renderLiveAlertCard(alert, idx))}
                      </div>
                    </div>
                  ) : (
                    <p className="rounded-lg bg-canvas px-4 py-3 text-sm text-muted">
                      No new competitor alerts yet. Click{' '}
                      {techView ? 'Simulate live competitor alert' : 'Preview sample alert'} to see how price and offer alerts look for {report.profile.business_name}.
                    </p>
                  )}

                  {monitorData && (
                    <div className="border-t border-hairline pt-4">
                      <button
                        type="button"
                        aria-expanded={monitorTechOpen}
                        onClick={() => setMonitorTechOpen((prev) => !prev)}
                        className="flex w-full items-center justify-between gap-3 py-1 text-left text-sm font-semibold text-muted transition-colors duration-150 hover:text-ink"
                      >
                        <span>Boat.dev VM &amp; CLI details (Tech view)</span>
                        <ChevronDown
                          className={`h-4 w-4 transition-transform duration-150 ${
                            monitorTechOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {monitorTechOpen && (
                        <div className="mt-3 space-y-4 rounded-lg bg-canvas p-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <p className="text-sm text-muted">
                              {stripEmDash(monitorData.vm_tier)} · {stripEmDash(monitorData.fork_strategy)}
                            </p>
                            {report.monitoring_active && (
                              <button
                                type="button"
                                disabled={boatVmBusy}
                                onClick={handleProvisionBoatVm}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-accentHover disabled:opacity-50"
                              >
                                <Server className="h-3.5 w-3.5" />
                                <span>{boatVmBusy ? 'Launching Boat.dev VM...' : 'Launch live Boat.dev VM'}</span>
                              </button>
                            )}
                          </div>

                          {boatVmError && (
                            <p className="text-sm font-medium text-roseInk">{boatVmError}</p>
                          )}

                          {boatVm && (
                            <div className="space-y-1.5 rounded-lg border border-emeraldInk/30 bg-surface p-4 text-sm">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-semibold text-emeraldInk">
                                  {boatVm.provisioned_live
                                    ? 'Live Boat.dev Ubuntu VM provisioned'
                                    : 'Boat.dev VM blueprint ready'}
                                  {boatVm.status ? ` (${boatVm.status})` : ''}
                                </span>
                                {(boatVm.vm_id || boatVm.sandbox_id || boatVm.id || boatVm.vm_name || boatVm.name) && (
                                  <span className="tabular text-xs text-muted">
                                    {boatVm.vm_name || boatVm.name || ''}
                                    {(boatVm.vm_name || boatVm.name) && (boatVm.vm_id || boatVm.sandbox_id || boatVm.id)
                                      ? ' · '
                                      : ''}
                                    {boatVm.vm_id || boatVm.sandbox_id || boatVm.id || ''}
                                  </span>
                                )}
                              </div>
                              {boatVm.message && <p className="text-muted">{stripEmDash(boatVm.message)}</p>}
                              {boatVm.fallback_reason && (
                                <p className="text-xs text-muted">Detail: {stripEmDash(boatVm.fallback_reason)}</p>
                              )}
                              {(boatVm.dashboard_url || boatVm.url) && (
                                <a
                                  href={boatVm.dashboard_url || boatVm.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
                                >
                                  <span>Open Boat.dev VM dashboard</span>
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              )}
                            </div>
                          )}

                          {monitorData.redemption?.code && (
                            <p className="text-sm text-muted">
                              Boat.dev credit code:{' '}
                              <strong className="tabular font-semibold text-ink">
                                {monitorData.redemption.code}
                              </strong>{' '}
                              (redeem in Boat.dev Dashboard Billing)
                            </p>
                          )}

                          <pre className="overflow-x-auto rounded-lg bg-ink p-4 text-xs text-white">
                            {monitorData.boat_cli_commands.join('\n')}
                          </pre>
                        </div>
                      )}
                    </div>
                  )}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ========================================================= */}
          {/* SECTION 4: GOOGLE MAPS & REVIEWS                          */}
          {/* ========================================================= */}
          {activeSection === 'maps_reviews' && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h1 className="text-2xl font-extrabold tracking-[-0.025em] text-ink">
                  Google Maps &amp; customer reviews
                </h1>
                <p className="text-sm text-muted">
                  See how easily local customers find you on Google, what people say about your business, and where rivals frustrate buyers.
                </p>
              </div>

              {/* Google Maps Presence Card */}
              {googleMaps && (
                <section className="overflow-hidden rounded-xl border border-hairline bg-surface">
                  <div className="flex items-center gap-2 border-b border-hairline px-5 py-3.5">
                    <MapPin className="h-4 w-4 text-muted" />
                    <h2 className="text-sm font-semibold text-ink">Your Google Maps &amp; local listing</h2>
                  </div>
                  <div className="space-y-4 p-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-xs font-semibold text-muted">Observed rating</p>
                        <p className="mt-1 text-base font-bold text-ink">
                          {stripEmDash(googleMaps.rating_summary)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-muted">Review volume</p>
                        <p className="mt-1 text-sm text-ink">
                          {stripEmDash(googleMaps.review_volume_note)}
                        </p>
                      </div>
                    </div>

                    {googleMaps.competitor_comparison && (
                      <p className="text-sm leading-relaxed text-muted">
                        <strong className="font-semibold text-ink">How local peers compare:</strong>{' '}
                        {stripEmDash(googleMaps.competitor_comparison)}
                      </p>
                    )}

                    {Array.isArray(googleMaps.profile_gaps) && googleMaps.profile_gaps.length > 0 && (
                      <div>
                        <p className="mb-1.5 text-xs font-semibold text-muted">Gaps to fix on your profile</p>
                        <ul className="space-y-1 text-sm text-ink">
                          {googleMaps.profile_gaps.map((gap, idx) => (
                            <li key={idx}>+ {stripEmDash(gap)}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {googleMaps.quick_fix && (
                      <div className="border-t border-hairline pt-3">
                        <p className="text-sm font-semibold text-emeraldInk">Quick win for this week</p>
                        <p className="mt-0.5 text-sm text-ink">{stripEmDash(googleMaps.quick_fix)}</p>
                        <SiteFixTest jobId={report.job_id} rank="maps" />
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* When Locals Search for You */}
              {localVisibility && localVisibility.plain_summary && (
                <section className="overflow-hidden rounded-xl border border-hairline bg-surface">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <Globe className="h-4 w-4 text-muted" />
                      <h2 className="text-sm font-semibold text-ink">When locals search for you</h2>
                    </div>
                    {localVisibility.search_query && (
                      <span className="text-xs text-muted">
                        Search checked: &ldquo;{localVisibility.search_query}&rdquo;
                      </span>
                    )}
                  </div>
                  <div className="space-y-4 p-5">
                    <p className="text-base leading-relaxed text-ink">
                      {stripEmDash(localVisibility.plain_summary)}
                    </p>
                    <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-sm tabular">
                      <span className="text-muted">
                        Your Google spot:{' '}
                        <strong
                          className={
                            localVisibility.smb_rank !== null
                              ? 'font-bold text-emeraldInk'
                              : 'font-bold text-roseInk'
                          }
                        >
                          {localVisibility.smb_rank !== null ? `#${localVisibility.smb_rank}` : 'Not in top 10'}
                        </strong>
                      </span>
                      <span className="text-muted">
                        Competitors in top 10:{' '}
                        <strong className="font-bold text-ink">{localVisibility.competitors_in_top_10}</strong>
                      </span>
                      <span className="text-muted">
                        Ready for AI recommendations:{' '}
                        <strong
                          className={
                            localVisibility.ai_search_ready
                              ? 'font-bold text-emeraldInk'
                              : 'font-bold text-roseInk'
                          }
                        >
                          {localVisibility.ai_search_ready ? 'Yes' : 'Needs website fixes'}
                        </strong>
                      </span>
                    </div>
                    {Array.isArray(localVisibility.top_ranking_competitors) &&
                      localVisibility.top_ranking_competitors.length > 0 && (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-hairline pt-3 text-sm text-muted tabular">
                          <span className="font-semibold text-ink">Ranking ahead of you:</span>
                          {localVisibility.top_ranking_competitors.map((rc) => (
                            <span key={`${rc.rank}-${rc.domain}`}>
                              <strong className="font-semibold text-ink">#{rc.rank}</strong> {rc.name}
                            </span>
                          ))}
                        </div>
                      )}
                  </div>
                </section>
              )}

              {/* Customer Praise & Friction */}
              {reviewIntel &&
                ((Array.isArray(reviewIntel.smb_praise) && reviewIntel.smb_praise.length > 0) ||
                  (Array.isArray(reviewIntel.smb_complaints) &&
                    reviewIntel.smb_complaints.length > 0)) && (
                  <section className="overflow-hidden rounded-xl border border-hairline bg-surface">
                    <div className="border-b border-hairline px-5 py-3.5">
                      <h2 className="text-sm font-semibold text-ink">
                        What customers say about {report.profile.business_name}
                      </h2>
                    </div>
                    <div className="grid grid-cols-1 gap-px bg-hairline md:grid-cols-2">
                      {Array.isArray(reviewIntel.smb_praise) && reviewIntel.smb_praise.length > 0 && (
                        <div className="space-y-2 bg-surface p-5">
                          <h3 className="text-sm font-bold text-emeraldInk">What customers love most</h3>
                          <ul className="space-y-1.5 text-sm text-ink">
                            {reviewIntel.smb_praise.map((item, idx) => (
                              <li key={idx}>+ {stripEmDash(item)}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {Array.isArray(reviewIntel.smb_complaints) &&
                        reviewIntel.smb_complaints.length > 0 && (
                          <div className="space-y-2 bg-surface p-5">
                            <h3 className="text-sm font-bold text-amberInk">Customer friction to fix first</h3>
                            <ul className="space-y-1.5 text-sm text-ink">
                              {reviewIntel.smb_complaints.map((item, idx) => (
                                <li key={idx}>+ {stripEmDash(item)}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                    </div>
                  </section>
                )}

              {/* Competitor Complaint Goldmine */}
              {reviewIntel &&
                Array.isArray(reviewIntel.competitor_weaknesses) &&
                reviewIntel.competitor_weaknesses.length > 0 && (
                  <section className="overflow-hidden rounded-xl border border-hairline bg-surface">
                    <div className="border-b border-hairline px-5 py-3.5">
                      <h2 className="text-sm font-semibold text-ink">
                        What customers complain about at your competitors (and how to win them)
                      </h2>
                    </div>
                    <div className="grid grid-cols-1 gap-px bg-hairline md:grid-cols-2">
                      {reviewIntel.competitor_weaknesses.map((cw, idx) => (
                        <div key={`${cw.competitor_name}-${idx}`} className="space-y-2.5 bg-surface p-5">
                          <div className="flex items-center justify-between gap-3">
                            <h3 className="text-sm font-bold text-ink">{cw.competitor_name}</h3>
                            {cw.evidence_url && cw.evidence_url.startsWith('http') && (
                              <a
                                href={cw.evidence_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                              >
                                <span>Source</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                          <p className="text-sm leading-relaxed text-muted">
                            <strong className="font-semibold text-ink">Common complaint:</strong>{' '}
                            {stripEmDash(cw.complaint)}
                          </p>
                          <p className="border-t border-hairline pt-2.5 text-sm font-medium text-ink">
                            <strong className="font-semibold text-emeraldInk">How to win them:</strong>{' '}
                            {stripEmDash(cw.how_to_win_them)}
                          </p>
                        <SiteFixTest jobId={report.job_id} rank={`review-${idx}`} />
                        </div>
                      ))}
                    </div>
                  </section>
                )}

              {!googleMaps && !localVisibility && !reviewIntel && (
                <section className="rounded-xl border border-hairline bg-surface p-6 text-sm text-muted">
                  Run a fresh check to populate Google Maps listings, local search rankings, and customer review insights.
                </section>
              )}
            </div>
          )}

          {/* ========================================================= */}
          {/* SECTION 5: SOCIAL MEDIA & ADS                             */}
          {/* ========================================================= */}
          {activeSection === 'social_ads' && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h1 className="text-2xl font-extrabold tracking-[-0.025em] text-ink">
                  Social media &amp; ads
                </h1>
                <p className="text-sm text-muted">
                  Compare every channel against local competitors and grab ready-to-post ideas you can publish this week.
                </p>
              </div>

              {/* Single-Glance You vs. Competitors Channel Matrix */}
              {channelMatrix.length > 0 && (
                <section className="overflow-hidden rounded-xl border border-hairline bg-surface">
                  <div className="flex items-center gap-2 border-b border-hairline px-5 py-3.5">
                    <LayoutDashboard className="h-4 w-4 text-muted" />
                    <h2 className="text-sm font-semibold text-ink">
                      You vs. local competitors across every channel
                    </h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-hairline bg-[#F9FAFB] text-muted">
                        <tr>
                          <th className="px-5 py-3 font-semibold">Channel</th>
                          <th className="px-5 py-3 font-semibold">{report.profile.business_name}</th>
                          <th className="px-5 py-3 font-semibold">Local competitors</th>
                          <th className="px-5 py-3 font-semibold">What to do next</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-hairline">
                        {channelMatrix.map((row, idx) => (
                          <tr key={`${row.channel}-${idx}`}>
                            <td className="px-5 py-3.5 font-semibold text-ink">
                              {stripEmDash(row.channel)}
                            </td>
                            <td className={`px-5 py-3.5 font-semibold ${statusColorClass(row.smb_status)}`}>
                              {formatStatusLabel(row.smb_status)}
                            </td>
                            <td
                              className={`px-5 py-3.5 font-semibold ${statusColorClass(row.competitor_status)}`}
                            >
                              {formatStatusLabel(row.competitor_status)}
                            </td>
                            <td className="px-5 py-3.5 text-muted">{stripEmDash(row.gap_note)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {/* Social Media Presence Breakdown */}
              {socialPresence &&
                Array.isArray(socialPresence.channels) &&
                socialPresence.channels.length > 0 && (
                  <section className="overflow-hidden rounded-xl border border-hairline bg-surface">
                    <div className="flex items-center gap-2 border-b border-hairline px-5 py-3.5">
                      <Megaphone className="h-4 w-4 text-muted" />
                      <h2 className="text-sm font-semibold text-ink">Social media presence check</h2>
                    </div>
                    <div className="grid grid-cols-1 gap-px bg-hairline md:grid-cols-2">
                      {socialPresence.channels.map((ch, idx) => (
                        <div key={`${ch.platform}-${idx}`} className="space-y-2.5 bg-surface p-5">
                          <div className="flex items-center justify-between gap-3">
                            <h3 className="text-sm font-bold text-ink">{ch.platform}</h3>
                            <span className={`text-sm font-bold ${statusColorClass(ch.status)}`}>
                              {formatStatusLabel(ch.status)}
                            </span>
                          </div>
                          {ch.handle_or_url && (
                            <p className="text-xs text-muted">
                              {ch.handle_or_url.startsWith('http') ? (
                                <a
                                  href={ch.handle_or_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                                >
                                  <span className="truncate">{ch.handle_or_url}</span>
                                  <ExternalLink className="h-3 w-3 shrink-0" />
                                </a>
                              ) : (
                                ch.handle_or_url
                              )}
                            </p>
                          )}
                          <p className="text-sm text-ink">{stripEmDash(ch.observed_activity)}</p>
                          {ch.competitor_benchmark && (
                            <p className="text-sm text-muted">
                              <strong className="font-semibold text-ink">Local peers:</strong>{' '}
                              {stripEmDash(ch.competitor_benchmark)}
                            </p>
                          )}
                          {ch.next_move && (<>
                            <p className="border-t border-hairline pt-2.5 text-sm font-medium text-ink">
                              Next move: {stripEmDash(ch.next_move)}
                            </p>
                        <SiteFixTest jobId={report.job_id} rank={`social-${idx}`} />
                          </>)}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

              {/* Active Paid Ads Check */}
              {paidAds && (
                <section className="overflow-hidden rounded-xl border border-hairline bg-surface">
                  <div className="flex items-center gap-2 border-b border-hairline px-5 py-3.5">
                    <TrendingUp className="h-4 w-4 text-muted" />
                    <h2 className="text-sm font-semibold text-ink">Paid ads check (Meta, Google &amp; TikTok)</h2>
                  </div>
                  <div className="space-y-4 p-5">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div>
                        <p className="text-xs font-semibold text-muted">Your ad activity</p>
                        <p className="mt-1 text-sm text-ink">
                          {stripEmDash(paidAds.smb_running_ads_signal)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-muted">Competitors showing active ads</p>
                        {Array.isArray(paidAds.competitors_running_ads) &&
                        paidAds.competitors_running_ads.length > 0 ? (
                          <ul className="mt-1 space-y-1 text-sm text-ink">
                            {paidAds.competitors_running_ads.map((item, idx) => (
                              <li key={idx}>+ {stripEmDash(item)}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-1 text-sm text-muted">
                            No public paid ads detected among your closest competitors yet.
                          </p>
                        )}
                      </div>
                    </div>

                    {paidAds.plain_verdict && (
                      <p className="text-sm leading-relaxed text-ink">
                        {stripEmDash(paidAds.plain_verdict)}
                      </p>
                    )}

                    {paidAds.recommended_first_ad && (
                      <div className="border-t border-hairline pt-3">
                        <p className="text-sm font-semibold text-emeraldInk">Recommended first ad to test</p>
                        <p className="mt-0.5 text-sm text-ink">
                          {stripEmDash(paidAds.recommended_first_ad)}
                        </p>
                        <SiteFixTest jobId={report.job_id} rank="ad" />
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* Ready-to-Post Content & Ad Scripts */}
              <section className="overflow-hidden rounded-xl border border-hairline bg-surface">
                <div className="flex items-center gap-2 border-b border-hairline px-5 py-3.5">
                  <Sparkles className="h-4 w-4 text-muted" />
                  <h2 className="text-sm font-semibold text-ink">
                    Ready-to-post marketing &amp; ad ideas ({report.marketing_trends.length})
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-px bg-hairline md:grid-cols-2">
                  {report.marketing_trends.map((tr, i) => {
                    const snippetKey = `trend-${i}`;
                    const isCopied = copiedSnippetKey === snippetKey;
                    const copyText = stripEmDash(tr.concrete_hook_or_campaign);
                    return (
                      <div key={i} className="space-y-3 bg-surface p-5">
                        <p className="text-xs font-semibold text-accent">{tr.channel}</p>
                        <h3 className="text-base font-bold text-ink">{stripEmDash(tr.trend_title)}</h3>
                        <p className="text-sm leading-relaxed text-muted">{stripEmDash(tr.what_is_working)}</p>
                        <div className="border-t border-hairline pt-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-muted">
                              Ready-to-post idea for {report.profile.business_name}
                            </p>
                            <button
                              type="button"
                              onClick={() => handleCopySnippet(snippetKey, copyText)}
                              className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors duration-150 ${
                                isCopied
                                  ? 'border-emeraldInk/40 bg-emeraldInk/10 text-emeraldInk'
                                  : 'border-hairline bg-canvas text-muted hover:border-ink/40 hover:text-ink'
                              }`}
                            >
                              {isCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                              <span>{isCopied ? 'Copied' : 'Copy'}</span>
                            </button>
                          </div>
                          <p className="mt-1.5 whitespace-pre-wrap text-sm font-medium leading-relaxed text-ink">
                            {copyText}
                          </p>
                          <SiteFixTest jobId={report.job_id} rank={`campaign-${i}`} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* ========================================================= */}
          {/* SECTION 6: BUSINESS ADVISOR (SUBSCRIPTION-GATED)          */}
          {/* ========================================================= */}
          {activeSection === 'advisor' && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h1 className="text-2xl font-extrabold tracking-[-0.025em] text-ink">
                  Your private business advisor
                </h1>
                <p className="text-sm text-muted">
                  Ask anything about your business, pricing, marketing, or competitors. Every answer is based on what we found about your market.
                </p>
              </div>

              <section className="rounded-xl border border-hairline bg-surface p-6 sm:p-8">
                {!report.monitoring_active ? (
                  <div className="mx-auto max-w-xl py-6 text-center">
                    <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-canvas text-accent">
                      <Brain className="h-5 w-5" />
                    </div>
                    <h2 className="mb-2 text-lg font-bold text-ink">
                      Your personal business advisor is included in the €49/mo plan
                    </h2>
                    <p className="mb-6 text-sm leading-relaxed text-muted">
                      Upgrade to get your own private AI business advisor trained on your market, plus automatic 24/7 alerts whenever local competitors change their prices or offers.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setCheckoutError('');
                        setPaywallOpen(true);
                      }}
                      className="inline-flex items-center gap-2 rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-ink/90"
                    >
                      <span>See the €49/mo plan</span>
                      <ArrowUpRight className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <form onSubmit={handleAskBrain} className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={brainQuestion}
                        onChange={(e) => setBrainQuestion(e.target.value)}
                        placeholder={`e.g. Should ${report.profile.business_name} offer a monthly membership first, or run local Instagram ads?`}
                        className="flex-1 rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={brainBusy || !brainQuestion.trim()}
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-ink/90 disabled:opacity-50"
                      >
                        <Send className="h-4 w-4" />
                        <span>{brainBusy ? 'Thinking...' : 'Ask advisor'}</span>
                      </button>
                    </form>

                    {brainError && <p className="text-sm font-medium text-roseInk">{brainError}</p>}

                    {brainAnswer && (
                      <div className="rounded-lg bg-canvas p-5">
                        <p className="mb-2 text-xs font-semibold text-muted">
                          Your advisor&apos;s answer{techView ? ` (${brainAnswer.provider_used})` : ''}
                        </p>
                        <div className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
                          {brainAnswer.answer}
                        </div>
                      </div>
                    )}

                    {/* Collapsible Tech / Judge verification & Verda GPU Brain compilation */}
                    <div className="border-t border-hairline pt-4">
                      <button
                        type="button"
                        aria-expanded={advisorTechOpen}
                        onClick={() => setAdvisorTechOpen((prev) => !prev)}
                        className="flex w-full items-center justify-between gap-3 py-1 text-left text-sm font-semibold text-muted transition-colors duration-150 hover:text-ink"
                      >
                        <span>How our AI verified this (Tech view)</span>
                        <ChevronDown
                          className={`h-4 w-4 transition-transform duration-150 ${
                            advisorTechOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {advisorTechOpen && (
                        <div className="mt-3 space-y-4 rounded-lg bg-canvas p-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="space-y-0.5 text-sm">
                              <p className="font-semibold text-ink">Verda GPU MeMo Company Brain</p>
                              <p className="text-xs text-muted">
                                Compiles the verified Keenable research dossier into a Verda GPU LoRA or 3-turn MeMo Detective-Witness engine.
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={brainCompileBusy}
                              onClick={handleCompileBrain}
                              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-hairline bg-surface px-3.5 py-2 text-sm font-semibold text-ink transition-colors duration-150 hover:border-ink/40 disabled:opacity-50"
                            >
                              <Cpu className="h-4 w-4 text-accent" />
                              <span>
                                {brainCompileBusy ? 'Training & compiling...' : 'Train & Compile Verda GPU Brain'}
                              </span>
                            </button>
                          </div>

                          {brainCompileError && (
                            <p className="text-sm font-medium text-roseInk">{brainCompileError}</p>
                          )}

                          {(brainCompileResult || activeBrainMode) && (
                            <div className="space-y-1.5 rounded-lg border border-hairline bg-surface p-4 text-sm">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span
                                  className={`font-semibold ${
                                    activeBrainMode === 'verda_gpu_lora' ? 'text-emeraldInk' : 'text-accent'
                                  }`}
                                >
                                  {activeBrainMode === 'verda_gpu_lora'
                                    ? 'Active mode: Verda GPU LoRA (verda_gpu_lora)'
                                    : `Active mode: Verda Inference MeMo 3-turn (${activeBrainMode || 'verda_inference_memo_3turn'})`}
                                </span>
                                {brainCompileResult && (
                                  <span className="tabular text-xs text-muted">
                                    {brainCompileResult.model_name} · {brainCompileResult.dossier_chars.toLocaleString()} chars internalized
                                  </span>
                                )}
                              </div>
                              {brainCompileResult?.message && (
                                <p className="text-muted">{stripEmDash(brainCompileResult.message)}</p>
                              )}
                              {brainCompileResult?.fallback_reason && (
                                <p className="text-xs text-muted">
                                  Detail: {stripEmDash(brainCompileResult.fallback_reason)}
                                </p>
                              )}
                            </div>
                          )}

                          {brainAnswer && brainAnswer.turns.length > 0 && (
                            <div className="space-y-2">
                              <h3 className="text-xs font-semibold text-muted">
                                3-turn MeMo Detective-Witness trace
                              </h3>
                              <div className="divide-y divide-hairline rounded-lg border border-hairline bg-surface">
                                {brainAnswer.turns.map((t) => (
                                  <div key={t.turn} className="p-3.5 text-sm">
                                    <p className="font-semibold text-ink">{t.stage}</p>
                                    <p className="mt-1 text-muted">{t.witness_evidence}</p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}
        </main>
      </div>

      {/* CREEM Paywall Modal */}
      {paywallOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Unlock your full growth plan"
        >
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-hairline bg-surface p-6 shadow-xl sm:p-8">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-ink">
                  Unlock your full growth plan
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Simple pricing with secure payment and automatic EU VAT receipts via CREEM.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaywallOpen(false)}
                className="text-sm font-semibold text-muted transition-colors duration-150 hover:text-ink"
              >
                Close
              </button>
            </div>

            <div className="mb-5">
              <label className="mb-1.5 block text-sm font-semibold text-ink">
                Your email for receipt and report copy (optional)
              </label>
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="you@yourbusiness.com"
                className="w-full rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col justify-between rounded-xl border border-hairline p-5">
                <div>
                  <h3 className="text-base font-bold text-ink">Full Growth Plan</h3>
                  <p className="tabular mt-1 text-2xl font-extrabold text-ink">€29</p>
                  <p className="text-sm text-muted">One-time payment</p>
                  {report.metrics.total_estimated_monthly_upside_low_eur > 0 && (
                    <p className="tabular mt-2 text-xs font-semibold text-emeraldInk">
                      Est. extra revenue: +€{report.metrics.total_estimated_monthly_upside_low_eur.toLocaleString()} to €
                      {report.metrics.total_estimated_monthly_upside_high_eur.toLocaleString()}/mo (pays back €29 in under 1 day)
                    </p>
                  )}
                  <ul className="mt-4 space-y-2 text-sm text-ink">
                    <li>+ All 5 tailored improvements with step-by-step plans</li>
                    <li>+ Full comparison of your local competitors</li>
                    <li>+ Recent competitor moves (what worked and what failed)</li>
                    <li>+ Exclusive partner discounts to save on setup</li>
                  </ul>
                </div>
                <button
                  type="button"
                  disabled={checkoutBusy !== null}
                  onClick={() => handleStartCreemCheckout('one_time_audit')}
                  className="mt-6 w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-accentHover disabled:opacity-50"
                >
                  {checkoutBusy === 'one_time_audit' ? 'Opening checkout...' : 'Get Full Growth Plan (€29)'}
                </button>
              </div>

              <div className="flex flex-col justify-between rounded-xl border-2 border-ink p-5">
                <div>
                  <h3 className="text-base font-bold text-ink">
                    Growth Plan + 24/7 Competitor Watch &amp; Personal Advisor
                  </h3>
                  <p className="tabular mt-1 text-2xl font-extrabold text-ink">€49 / mo</p>
                  <p className="text-sm text-muted">Cancel anytime in one click</p>
                  <ul className="mt-4 space-y-2 text-sm text-ink">
                    <li>+ Everything in the Full Growth Plan</li>
                    <li>+ Automatic competitor change alerts 24/7</li>
                    <li>+ Your own private AI business advisor trained on your market</li>
                    <li>+ Clear advice on which competitor moves to copy or skip</li>
                  </ul>
                </div>
                <button
                  type="button"
                  disabled={checkoutBusy !== null}
                  onClick={() => handleStartCreemCheckout('realtime_tracking')}
                  className="mt-6 w-full rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-ink/90 disabled:opacity-50"
                >
                  {checkoutBusy === 'realtime_tracking' ? 'Opening checkout...' : 'Start €49/mo plan'}
                </button>
              </div>
            </div>

            {checkoutError && (
              <p className="mt-4 rounded-lg border border-roseInk/30 bg-roseInk/5 px-4 py-3 text-sm font-medium text-roseInk">
                {checkoutError}
              </p>
            )}

            {checkoutInfo && (
              <div className="mt-5 rounded-lg border border-emeraldInk/30 bg-emeraldInk/5 p-4 text-sm">
                <p className="font-semibold text-ink">
                  CREEM {checkoutInfo.sandbox_mode ? 'Sandbox' : 'Live'} checkout opened ({checkoutInfo.price_label}).
                </p>
                <p className="mt-1 text-muted">
                  Use test card <strong className="tabular text-ink">4111 1111 1111 1111</strong> in the CREEM tab, then confirm below (or wait for redirect).
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      handleCompleteSandboxUnlock(
                        checkoutInfo.plan === 'realtime_tracking' ? 'realtime_tracking' : 'one_time_audit'
                      )
                    }
                    className="rounded-lg bg-emeraldInk px-4 py-2 text-sm font-semibold text-white transition-opacity duration-150 hover:opacity-90"
                  >
                    I completed checkout, unlock now
                  </button>
                  {checkoutInfo.claim_url && (
                    <a
                      href={checkoutInfo.claim_url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-accent hover:underline"
                    >
                      Claim CREEM sandbox store
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Instant sandbox verification shortcut for 90-second stage demo */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-4 text-sm text-muted">
              <span>Testing locally without completing the external card form?</span>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => handleCompleteSandboxUnlock('one_time_audit')}
                  className="font-semibold text-ink underline underline-offset-4 transition-colors duration-150 hover:text-accent"
                >
                  Simulate €29 unlock
                </button>
                <button
                  type="button"
                  onClick={() => handleCompleteSandboxUnlock('realtime_tracking')}
                  className="font-semibold text-ink underline underline-offset-4 transition-colors duration-150 hover:text-accent"
                >
                  Simulate €49/mo plan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
