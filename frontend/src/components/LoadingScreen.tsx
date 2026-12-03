import React from 'react';
import { Check } from 'lucide-react';
import type { ProgressEvent } from '../types';

interface Props {
  websiteUrl: string;
  progressPct: number;
  events: ProgressEvent[];
  techView?: boolean;
}

const MILESTONES = [
  { id: 'site', label: 'Website & Google check', startPct: 0, donePct: 24 },
  { id: 'competitors', label: 'Local competitors & prices', startPct: 24, donePct: 48 },
  { id: 'moves', label: 'Recent moves & reviews', startPct: 48, donePct: 68 },
  { id: 'social', label: 'Social & paid ads', startPct: 68, donePct: 82 },
  { id: 'plan', label: 'Writing your growth plan', startPct: 82, donePct: 100 },
];

function toFriendlyStepLabel(ev: ProgressEvent): string {
  const msg = (ev.message || '').trim();
  if (
    msg &&
    !/keenable|verda|site x-ray|time machine|memo|orchestrator|lora/i.test(msg)
  ) {
    return msg;
  }
  const stage = (ev.stage || '').toLowerCase();
  const lower = msg.toLowerCase();

  if (stage.includes('xray') || stage.includes('target') || lower.includes('x-ray') || lower.includes('website')) {
    return 'Checking your website, pricing, and online setup...';
  }
  if (stage.includes('competitor') && !stage.includes('change') && !stage.includes('time')) {
    return 'Finding and comparing your closest local competitors...';
  }
  if (stage.includes('time') || stage.includes('change') || lower.includes('time machine')) {
    return 'Checking what your competitors changed recently...';
  }
  if (stage.includes('trend') || stage.includes('marketing') || stage.includes('ad')) {
    return 'Looking for marketing and social media ideas in your market...';
  }
  if (stage.includes('synth') || stage.includes('business') || stage.includes('logic')) {
    return 'Putting together your top 5 growth recommendations...';
  }
  if (stage.includes('paywall') || stage.includes('final') || stage.includes('complete') || stage.includes('memo')) {
    return 'Finishing your custom growth plan...';
  }
  return 'Studying your market and local competitors...';
}

export const LoadingScreen: React.FC<Props> = ({
  websiteUrl,
  progressPct,
  events,
  techView = false,
}) => {
  const latest = events[events.length - 1];
  const latestLabel = latest
    ? techView
      ? latest.message
      : toFriendlyStepLabel(latest)
    : techView
      ? 'Initializing parallel Keenable, Site X-Ray, and Verda research agents...'
      : 'Checking your website and finding your local competitors...';

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-3xl flex-col items-center justify-center px-6 py-14">
      {/* Radial starburst spinner + subtle pulsing radar ring */}
      <div className="relative mb-7 flex h-28 w-28 items-center justify-center">
        <span
          aria-hidden="true"
          className="animate-radar-pulse pointer-events-none absolute inset-1 rounded-full border border-accent/40"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 rounded-full border border-hairline"
        />
        <svg
          viewBox="0 0 100 100"
          className="animate-radial h-24 w-24 text-ink"
          aria-hidden="true"
        >
          {Array.from({ length: 12 }).map((_, i) => {
            const angle = i * 30;
            const opacity = 0.22 + ((i + 1) / 12) * 0.78;
            return (
              <line
                key={angle}
                x1="50"
                y1="12"
                x2="50"
                y2="29"
                stroke="currentColor"
                strokeWidth="4.5"
                strokeLinecap="round"
                opacity={opacity}
                transform={`rotate(${angle} 50 50)`}
              />
            );
          })}
        </svg>
        <span className="tabular absolute text-sm font-bold text-ink">{progressPct}%</span>
      </div>

      <h1 className="mb-2 text-center text-2xl font-bold tracking-[-0.02em] text-ink">
        Reviewing {websiteUrl}
      </h1>
      <p className="mb-6 max-w-xl text-center text-base text-muted">{latestLabel}</p>

      {/* Progress bar */}
      <div className="mb-6 h-1.5 w-full max-w-2xl overflow-hidden rounded-full bg-hairline">
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out"
          style={{ width: `${Math.max(5, progressPct)}%` }}
        />
      </div>

      {/* 5-stage live progress tracker */}
      <ol
        aria-label="Research stages"
        className="mb-6 grid w-full max-w-2xl grid-cols-1 gap-2 sm:grid-cols-5"
      >
        {MILESTONES.map((step) => {
          const isDone = progressPct >= step.donePct;
          const isActive = !isDone && progressPct >= step.startPct;
          return (
            <li
              key={step.id}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors duration-200 sm:flex-col sm:items-start sm:gap-2 ${
                isDone
                  ? 'border-emeraldInk/30 bg-surface'
                  : isActive
                    ? 'border-accent/50 bg-surface'
                    : 'border-hairline bg-surface/60'
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors duration-200 ${
                  isDone
                    ? 'animate-check-pop border-emeraldInk bg-emeraldInk text-white'
                    : isActive
                      ? 'border-accent bg-accent/15'
                      : 'border-hairline bg-canvas'
                }`}
              >
                {isDone ? (
                  <Check className="h-3 w-3" />
                ) : isActive ? (
                  <span className="h-2 w-2 rounded-full bg-accent" />
                ) : null}
              </span>
              <span
                className={`text-xs leading-snug ${
                  isDone || isActive ? 'font-semibold text-ink' : 'font-medium text-muted'
                }`}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>

      {/* Live step list */}
      <div className="w-full max-w-2xl divide-y divide-hairline rounded-2xl border border-hairline bg-surface">
        {events.length === 0 ? (
          <div className="px-5 py-4 text-sm text-muted">Starting your business review...</div>
        ) : (
          events.map((ev, idx) => (
            <div key={`${ev.stage}-${idx}`} className="flex items-start justify-between gap-4 px-5 py-3.5 text-sm">
              <div className="space-y-0.5">
                <p className="font-medium text-ink">
                  {techView ? ev.message : toFriendlyStepLabel(ev)}
                </p>
                {techView && <p className="text-muted">Engine: {ev.provider}</p>}
              </div>
              <span className="tabular shrink-0 font-semibold text-muted">{ev.progress_pct}%</span>
            </div>
          ))
        )}
      </div>
    </main>
  );
};
