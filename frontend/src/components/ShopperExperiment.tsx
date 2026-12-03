import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, FlaskConical, Pause, Play } from 'lucide-react';
import { apiUrl } from '../api';
import './ShopperExperiment.css';
import { SiteFixTest } from './SiteFixTest';

type Variant = 'A' | 'B';
type Shopper = { id: string; name: string; goal: string };
type PageVersion = { headline: string; offer: string; price: string; faq: string };

interface Visit {
  profile: string;
  variant: Variant;
  action: string;
  detail: string;
  screenshot?: string;
}

interface ExperimentRun {
  run_id: string;
  status: 'running' | 'completed' | 'failed';
  error?: string;
  events: Visit[];
  experiment?: {
    source_url: string;
    source_text: string;
    hypothesis?: string;
    profiles: Shopper[];
    variants: Record<Variant, PageVersion>;
  };
}

interface Props {
  jobId: string;
  rank: number;
}

const versions: Variant[] = ['A', 'B'];
const actionLabels: Record<string, string> = {
  view: 'Opened page',
  faq: 'Read FAQ',
  checkout: 'Reached test checkout',
  leave: 'Left page',
  error: 'Session interrupted',
};

async function getJson(path: string, init?: RequestInit) {
  const response = await fetch(apiUrl(path), { ...init, cache: 'no-store' });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const message = typeof body?.detail === 'string' ? body.detail : `Request failed (${response.status}).`;
    throw Object.assign(new Error(message), { status: response.status });
  }
  return response.json();
}

async function requestRun(path: string, init?: RequestInit): Promise<ExperimentRun> {
  const result: ExperimentRun = await getJson(path, init);
  if (!result?.run_id || !['running', 'completed', 'failed'].includes(result.status)) {
    throw new Error('The server returned an incomplete experiment.');
  }
  return result;
}

// Store only the run ID so large replay frames stay out of browser storage.
function rememberedRun(key: string, next?: string): string {
  try {
    if (next === '') sessionStorage.removeItem(key);
    else if (next) sessionStorage.setItem(key, next);
    return sessionStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function traceFrame(event?: Visit) {
  const source = event?.screenshot || '';
  if (/^\/api\/shopper-experiments\/runs\/[a-zA-Z0-9_-]+\/frames\/\d+$/.test(source)) {
    return apiUrl(source);
  }
  return undefined;
}

function ExperimentPanel({ jobId, rank }: Props) {
  const cacheKey = `shopper-experiment/${jobId}/${rank}`;
  const [runId, setRunId] = useState(() => rememberedRun(cacheKey));
  const [run, setRun] = useState<ExperimentRun | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [preview, setPreview] = useState<ExperimentRun['experiment']>();
  const [previewError, setPreviewError] = useState('');
  const [ineligible, setIneligible] = useState(false);
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const starting = useRef(false);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState('');
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const terminal = run?.status === 'completed' || run?.status === 'failed';

  useEffect(() => {
    if (!expanded || runId) return;
    const controller = new AbortController();
    setPreviewError('');
    setIneligible(false);
    getJson(`/api/shopper-experiments/${encodeURIComponent(jobId)}/${rank}/preview`, { signal: controller.signal })
      .then(input => {
        if (!controller.signal.aborted) setPreview(input);
      })
      .catch(cause => {
        if (controller.signal.aborted) return;
        setPreviewError(cause instanceof Error ? cause.message : 'Unable to preview this experiment.');
        setIneligible(cause?.status === 422);
      });
    return () => controller.abort();
  }, [expanded, runId, jobId, rank, previewAttempt]);

  useEffect(() => {
    if (!runId || terminal) return;
    const controller = new AbortController();
    let timer: number;
    async function poll() {
      try {
        const updated = await requestRun(`/api/shopper-experiments/runs/${encodeURIComponent(runId)}`, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setRun(updated);
        setError('');
        if (updated.status === 'running') timer = window.setTimeout(poll, 1500);
      } catch (cause) {
        if (controller.signal.aborted) return;
        if (cause instanceof Error && 'status' in cause && cause.status === 404) {
          rememberedRun(cacheKey, '');
          setRunId('');
          setRun(null);
        }
        setError(cause instanceof Error ? cause.message : 'Unable to load the replay.');
      }
    }
    void poll();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [runId, terminal, attempt, cacheKey]);

  async function start() {
    if (starting.current) return;
    starting.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await requestRun(`/api/shopper-experiments/${encodeURIComponent(jobId)}/${rank}`, {
        method: 'POST',
      });
      rememberedRun(cacheKey, result.run_id);
      setRun(result);
      setRunId(result.run_id);
      setAttempt(previous => previous + 1);
      setPlaying(false);
      setStep(0);
      setSelected('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to start the simulation.');
    } finally {
      starting.current = false;
      setBusy(false);
    }
  }

  const experiment = run?.experiment || preview;
  const profile = experiment?.profiles.find(item => item.id === selected) || experiment?.profiles[0];
  const events = run?.events || [];
  const traces = {
    A: events.filter(event => event.profile === profile?.id && event.variant === 'A'),
    B: events.filter(event => event.profile === profile?.id && event.variant === 'B'),
  };
  const steps = Math.max(traces.A.length, traces.B.length);
  const lastStep = Math.max(steps - 1, 0);
  const position = Math.min(step, lastStep);
  useEffect(() => {
    if (!playing) return;
    if (step >= lastStep) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setStep(previous => previous + 1), 1600);
    return () => window.clearTimeout(timer);
  }, [playing, step, lastStep]);

  function seek(next: number) {
    setPlaying(false);
    setStep(next);
  }

  if (!runId && !expanded && !error) {
    return (
      <button type="button" className="sfx-experiment-launch" onClick={() => setExpanded(true)}>
        <FlaskConical size={16} aria-hidden="true" /> Open the billing demo
      </button>
    );
  }

  const statusText = busy ? 'Starting' : run?.status === 'failed' ? 'Interrupted'
    : run?.status === 'completed' ? 'Complete' : error ? 'Paused' : runId ? 'Running' : 'Preview';
  return (
    <section className="sfx-experiment" aria-label="Shopper experiment">
      <header className="sfx-experiment-head">
        <h3><FlaskConical size={18} aria-hidden="true" /> Shopper experiment</h3>
        <span role="status">{statusText}</span>
      </header>
      {(error || run?.status === 'failed') && (
        <div className="sfx-experiment-error" role="alert">
          <p>{error || run?.error || 'The simulation stopped before all sessions finished.'}</p>
          {error && runId && !terminal
            ? <button type="button" onClick={() => { setError(''); setAttempt(previous => previous + 1); }}>Reconnect</button>
            : <button type="button" onClick={start} disabled={busy}>Retry experiment</button>}
        </div>
      )}
      {!runId && previewError && <div role="status">
        <p>{previewError}</p>
        {!ineligible && <button type="button" className="sfx-experiment-launch" onClick={() => setPreviewAttempt(previous => previous + 1)}>Reload preview</button>}
      </div>}
      {!experiment && !previewError && !error && !terminal && <p>{runId ? 'Preparing the paired browser sessions…' : 'Loading the proposed change…'}</p>}
      {experiment && (
        <>
          {experiment.hypothesis && <p className="sfx-experiment-hypothesis">{experiment.hypothesis}</p>}
          <div className="sfx-experiment-source">
            <p>{experiment.source_text}</p>
            {/^https?:\/\//i.test(experiment.source_url) && (
              <a href={experiment.source_url} target="_blank" rel="noopener noreferrer">
                View source <ArrowUpRight size={13} aria-hidden="true" />
              </a>
            )}
          </div>
          {runId && <fieldset className="sfx-experiment-shoppers">
            <legend>Choose a simulated shopper</legend>
            {experiment.profiles.map(shopper => (
              <button key={shopper.id} type="button" aria-pressed={profile?.id === shopper.id}
                onClick={() => { setSelected(shopper.id); seek(0); }}>
                {shopper.name}
              </button>
            ))}
          </fieldset>}
          {runId && profile && <p className="sfx-experiment-goal">{profile.goal}</p>}
          <div className="sfx-experiment-pair">
            {versions.map(version => {
              const trace = traces[version];
              const index = Math.min(position, trace.length - 1);
              const event = trace[index];
              const frame = traceFrame(event);
              const page = experiment.variants[version];
              const visits = events.filter(item => item.variant === version && item.action === 'view');
              const checkouts = events.filter(item => item.variant === version && item.action === 'checkout');
              return (
                <article key={version} aria-label={`Variant ${version}`}>
                  <header><span>{version}</span><strong>{version === 'A' ? 'Current offer preview' : 'Suggested offer preview'}</strong></header>
                  <div className="sfx-experiment-copy">
                    <h4>{page.headline}</h4><p>{page.offer}</p>
                    {page.price && <p className="sfx-experiment-price">{page.price}</p>}
                    {page.faq && <details><summary>Customer questions</summary><p>{page.faq}</p></details>}
                  </div>
                  {frame && <img className="sfx-experiment-frame" src={frame}
                    alt={`${profile?.name}, variant ${version}, step ${index + 1}: ${actionLabels[event.action] || event.action}`} />}
                  {runId && <div className="sfx-experiment-visit">
                    {event ? <>
                      <strong>{actionLabels[event.action] || event.action}</strong>
                      <p>{event.detail}</p>
                    </> : <p>{terminal ? 'No visit recorded.' : 'Waiting for this visit…'}</p>}
                  </div>}
                  {trace.length > 0 && <ol className="sfx-experiment-trace" aria-label={`Variant ${version} recorded steps`}>
                    {trace.map((item, eventIndex) => (
                      <li key={eventIndex}>
                        <button type="button" aria-current={eventIndex === index ? 'step' : undefined}
                          aria-label={`Show step ${eventIndex + 1}, ${actionLabels[item.action] || item.action}`}
                          onClick={() => seek(eventIndex)}>{eventIndex + 1}</button>
                      </li>
                    ))}
                  </ol>}
                  {runId && <p className="sfx-experiment-count">
                    {new Set(checkouts.map(item => item.profile)).size} test checkouts reached · {new Set(visits.map(item => item.profile)).size} simulated visits started
                  </p>}
                </article>
              );
            })}
          </div>
          {!runId && !error && <div className="sfx-experiment-replay">
            <button type="button" onClick={start} disabled={busy}>
              <Play size={14} /> {busy ? 'Starting…' : `Run ${experiment.profiles.length * 2} simulated visits`}
            </button>
            <span>Each simulated shopper tries both offers.</span>
          </div>}
          {steps > 0 && <div className="sfx-experiment-replay">
            <button type="button" aria-label="Previous step" disabled={position === 0} onClick={() => seek(position - 1)}><ChevronLeft size={16} /></button>
            <button type="button" disabled={steps < 2} onClick={() => {
              if (!playing && position === lastStep) setStep(0);
              setPlaying(!playing);
            }}>
              {playing ? <Pause size={14} /> : <Play size={14} />} {playing ? 'Pause' : 'Play both visits'}
            </button>
            <button type="button" aria-label="Next step" disabled={position >= lastStep} onClick={() => seek(position + 1)}><ChevronRight size={16} /></button>
            <span>Step {position + 1} of {steps}</span>
          </div>}
          <p className="sfx-experiment-footnote">The replay shows where simulated shoppers click or stop. A test with real customers can tell you which offer leads to more sales.</p>
          {run?.status === 'completed' && <p className="sfx-experiment-footnote">
            <a className="underline" href={apiUrl(`/api/shopper-experiments/runs/${encodeURIComponent(run.run_id)}/human-trial.zip`)} download>
              Export real-visitor A/B test
            </a>{' '}
            Deploy it to split visitors between the two offers and track verified purchases separately from simulations.
          </p>}
        </>
      )}
    </section>
  );
}

export function ShopperExperiment(props: Props) {
  return <div key={`${props.jobId}/${props.rank}`}>
    <SiteFixTest {...props} />
    <details className="mt-3 text-xs text-muted">
      <summary className="cursor-pointer">Optional billing demo and real-visitor test export</summary>
      <p className="my-2">Compare billing wording on sample offers. Completed sample runs include a downloadable real-visitor checkout test.</p>
      <ExperimentPanel {...props} />
    </details>
  </div>;
}

export default ShopperExperiment;
