import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, SlidersHorizontal } from 'lucide-react';
import {
  fetchResearchJob,
  getApiDocsUrl,
  startResearch,
  subscribeResearchStream,
  unlockAudit,
} from './api';
import { LoadingScreen } from './components/LoadingScreen';
import { ResultDashboard } from './components/ResultDashboard';
import { OwnerWatch } from './components/OwnerWatch';
import { StartScreen } from './components/StartScreen';
import type { FullAuditReport, ProgressEvent, ResearchStartRequest } from './types';

type Screen = 'start' | 'loading' | 'result';

export default function App() {
  const [watchId, setWatchId] = useState(() => new URLSearchParams(window.location.search).get('watch'));
  const [screen, setScreen] = useState<Screen>('start');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [targetUrl, setTargetUrl] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [events, setEvents] = useState<ProgressEvent[]>([]);
  const [report, setReport] = useState<FullAuditReport | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [techView, setTechView] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const unsubRef = useRef<(() => void) | null>(null);

  // Handle return redirect from CREEM hosted checkout (?job_id=...&unlocked=1&plan=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('watch')) return;
    const jobId = params.get('job_id');
    const unlocked = params.get('unlocked');
    const plan = params.get('plan') === 'realtime_tracking' ? 'realtime_tracking' : 'one_time_audit';

    if (!jobId) return;

    const restore = async () => {
      try {
        let job = await fetchResearchJob(jobId);
        if (unlocked === '1') {
          try {
            job = await unlockAudit(jobId, plan, params.get('checkout_id') || undefined);
            window.history.replaceState({}, '', '/?job_id=' + encodeURIComponent(jobId) + (plan === 'realtime_tracking' ? '&tab=watch' : ''));
          } catch (cause) {
            setErrorMsg(cause instanceof Error ? cause.message : 'Your payment is still being confirmed.');
          }
        }
        if (job.report) {
          setReport(job.report);
          setScreen('result');
        }
      } catch {
        setErrorMsg('This report is no longer available. You can open your saved watch link or start a fresh check.');
      }
    };
    restore();
  }, []);

  useEffect(() => {
    return () => {
      unsubRef.current?.();
    };
  }, []);

  const handleStart = async (req: ResearchStartRequest) => {
    setErrorMsg('');
    setIsSubmitting(true);
    setTargetUrl(req.website_url);
    setEvents([]);
    setProgressPct(4);

    try {
      const job = await startResearch(req);
      setScreen('loading');
      unsubRef.current?.();
      unsubRef.current = subscribeResearchStream(
        job.job_id,
        (ev) => {
          setProgressPct(ev.progress_pct);
          setEvents((prev) => {
            if (prev.some((p) => p.timestamp === ev.timestamp && p.stage === ev.stage)) return prev;
            return [...prev, ev];
          });
        },
        (doneJob) => {
          if (doneJob.report) {
            setReport(doneJob.report);
            setScreen('result');
            window.history.replaceState({}, '', `/?job_id=${doneJob.job_id}`);
          } else {
            setErrorMsg('Audit completed without a report payload.');
            setScreen('start');
          }
        },
        (err) => {
          setErrorMsg(err);
          setScreen('start');
        }
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach research API');
      setScreen('start');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setWatchId(null);
    unsubRef.current?.();
    setScreen('start');
    setReport(null);
    setEvents([]);
    setProgressPct(0);
    setErrorMsg('');
    setCopiedJson(false);
    window.history.replaceState({}, '', '/');
  };

  const handleCopyAuditJson = async () => {
    if (!report) return;
    const payload = JSON.stringify(report, null, 2);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(payload);
      } else {
        const el = document.createElement('textarea');
        el.value = payload;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {screen !== 'result' && (
        <header className="sticky top-0 z-30 border-b border-hairline bg-surface/90 backdrop-blur-sm">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
            <button
              type="button"
              onClick={handleReset}
              className="text-lg font-extrabold tracking-[-0.03em] text-ink"
            >
              Northstar
            </button>
            <nav className="flex items-center gap-3 text-sm font-medium">
              <button
                type="button"
                aria-pressed={techView}
                onClick={() => setTechView((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors duration-150 ${
                  techView
                    ? 'border-ink bg-ink text-white'
                    : 'border-hairline bg-surface text-muted hover:border-ink/40 hover:text-ink'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Tech &amp; Judge view</span>
              </button>
            </nav>
          </div>

          {techView && (
            <div className="border-t border-hairline bg-canvas">
              <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-2 text-xs font-medium text-muted">
                <span>Powered by Keenable · Verda · CREEM · Boat</span>
                <div className="flex flex-wrap items-center gap-4">
                  <a
                    href={getApiDocsUrl()}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-ink transition-colors duration-150 hover:text-accent"
                  >
                    API Docs
                  </a>
                  {report && (
                    <button
                      type="button"
                      onClick={handleCopyAuditJson}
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
      )}

      {errorMsg && (
        <div className="mx-auto mt-4 max-w-3xl px-6">
          <div role="alert" className="rounded-xl border border-roseInk/30 bg-roseInk/5 px-4 py-3 text-sm font-medium text-roseInk">
            {errorMsg}
            {new URLSearchParams(window.location.search).get('unlocked') === '1' && (
              <button type="button" onClick={() => window.location.reload()} className="ml-2 font-semibold underline">Check my payment again</button>
            )}
          </div>
        </div>
      )}

      {watchId ? (
        <main className="mx-auto max-w-3xl px-5 py-8">
          <OwnerWatch
            jobId={watchId}
            subscribed={false}
            onUpgrade={() =>
              window.location.assign('/?job_id=' + encodeURIComponent(watchId) + '&tab=watch')
            }
          />
        </main>
      ) : (
        <>
          {screen === 'start' && <StartScreen onStart={handleStart} isSubmitting={isSubmitting} />}
          {screen === 'loading' && (
            <LoadingScreen
              websiteUrl={targetUrl}
              progressPct={progressPct}
              events={events}
              techView={techView}
            />
          )}
          {screen === 'result' && report && (
            <ResultDashboard
              report={report}
              techView={techView}
              onToggleTechView={() => setTechView((prev) => !prev)}
              copiedJson={copiedJson}
              onCopyAuditJson={handleCopyAuditJson}
              onReportUpdated={setReport}
              onReset={handleReset}
            />
          )}
        </>
      )}
    </div>
  );
}
