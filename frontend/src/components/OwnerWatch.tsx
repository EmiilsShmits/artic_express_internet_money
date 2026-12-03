import { SiteFixTest } from './SiteFixTest';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, Bell, Check, Clock3, Pause, Play } from 'lucide-react';
import './OwnerWatch.css';
import { apiUrl } from '../api';

type Target = { name: string; url: string };
type Alert = Target & { fix_ref?: string; at: string; reason: string; action: string; change?: string; before?: string; after?: string };
type Watch = {
  targets: Target[]; preferences: string; enabled: boolean; status: string;
  last_checked_at: string | null; next_check_at: string | null;
  alerts: Alert[]; error: string | null; message?: string;
};
type View = { available: Target[]; subscribed: boolean; watch: Watch | null };
type Props = { jobId: string; subscribed: boolean; onUpgrade: () => void };
type Settings = { competitor_urls: string[]; preferences: string; enabled: boolean };

const examples = [
  { label: 'Price changes', text: 'Tell me when a competitor changes a price or introduces a cheaper option.' },
  { label: 'New offers', text: 'Tell me about new packages, subscriptions, or seasonal offers.' },
  { label: 'Things I’ve tried', text: 'We already tried annual plans. Focus on prepaid packs and skip annual plans.' },
];
function formatDate(value: string | null) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}
function safeUrl(value: string) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url : null;
  } catch { return null; }
}
function statusLabel(watch: Watch) {
  if (!watch.enabled) return 'Paused';
  if (watch.status === 'checking') return 'Checking now';
  if (watch.status === 'error' || watch.error) return 'Check delayed';
  if (!watch.last_checked_at) return 'First check scheduled';
  return 'Watching daily';
}
async function request(path: string, init: RequestInit = {}): Promise<View> {
  let response;
  try {
    response = await fetch(apiUrl(path), { ...init, cache: 'no-store' });
  } catch {
    throw new Error('We couldn’t reach your watch. Check your connection and try again.');
  }
  if (!response.ok) {
    const messages: Record<number, string> = {
      402: 'An active competitor watch plan is needed. Check your plan and try again.',
      404: 'We couldn’t find this watch. Open it from your latest report.',
      409: 'This watch has changed. Refresh to see its current settings.',
      422: 'Choose up to five businesses from your report and keep your note under 800 characters.',
      429: 'A check is already underway. Give it a moment, then refresh.',
    };
    throw new Error(messages[response.status] || 'We couldn’t update your watch. Please try again.');
  }
  const result = await response.json();
  if (!Array.isArray(result.available) || typeof result.subscribed !== 'boolean' || !('watch' in result)) {
    throw new Error('Your watch is temporarily unavailable. Please try again.');
  }
  return result;
}

function WatchForm({ available, watch, busy, onSave, onCancel }: {
  available: Target[]; watch: Watch | null; busy: boolean;
  onSave: (settings: Settings) => void; onCancel: () => void;
}) {
  const noteId = useId();
  const [selected, setSelected] = useState(() => (watch?.targets || available.slice(0, 3)).map(target => target.url));
  const [note, setNote] = useState(watch?.preferences || '');
  const targets = [...new Map([...(watch?.targets || []), ...available].map(target => [target.url, target])).values()];
  return <form className="ow-form" onSubmit={event => {
    event.preventDefault();
    if (selected.length) onSave({ competitor_urls: selected, preferences: note.trim(), enabled: watch?.enabled ?? true });
  }}>
    <fieldset disabled={busy}>
      <legend>Which businesses should we watch?</legend>
      <p className="ow-hint">Choose up to five from your report.</p>
      <div className="ow-targets">{targets.map(target => <label key={target.url}>
        <input type="checkbox" checked={selected.includes(target.url)} disabled={!selected.includes(target.url) && selected.length >= 5}
          onChange={event => setSelected(current => event.target.checked ? [...current, target.url] : current.filter(url => url !== target.url))} />
        <span><strong>{target.name}</strong><small>{safeUrl(target.url)?.hostname}</small></span>
      </label>)}</div>
      {!targets.length && <p className="ow-hint">This report has no competitor websites to watch yet.</p>}
      <label className="ow-label" htmlFor={noteId}>What matters to your business?</label>
      <p className="ow-hint" id={noteId + '-hint'}>Tell us which changes you care about or what you’ve already tried.</p>
      <textarea id={noteId} aria-describedby={noteId + '-hint'} maxLength={800} rows={3} value={note}
        placeholder="For example, tell me when a nearby shop starts offering prepaid packs."
        onChange={event => setNote(event.target.value)} />
      <div className="ow-examples" aria-label="Example watch instructions">{examples.map(example =>
        <button key={example.label} type="button" disabled={note.includes(example.text) || (note.trim().length + example.text.length + 1 > 800)}
          onClick={() => setNote(current => [current.trim(), example.text].filter(Boolean).join(' '))}>{example.label}</button>
      )}</div>
      <div className="ow-actions">
        <button type="submit" className="ow-primary" disabled={!selected.length || busy}>
          {busy ? 'Saving…' : watch ? 'Save changes' : 'Start daily watch'}
        </button>
        {watch && <button type="button" className="ow-button" onClick={onCancel}>Cancel</button>}
      </div>
    </fieldset>
  </form>;
}

function WatchPanel({ jobId, subscribed, onUpgrade }: Props) {
  const path = '/api/owner-watch/' + encodeURIComponent(jobId);
  const titleId = useId();
  const [view, setView] = useState<View | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const seq = useRef(0);
  const mutation = useRef(false);
  const refresh = useCallback(async () => {
    if (mutation.current) return;
    const ticket = ++seq.current;
    try {
      const next = await request(path);
      if (ticket === seq.current) { setView(next); setError(''); }
    } catch (cause) {
      if (ticket === seq.current) setError(cause instanceof Error ? cause.message : 'We couldn’t load your watch.');
    }
  }, [path]);
  useEffect(() => {
    void refresh();
    return () => { ++seq.current; };
  }, [refresh, subscribed]);
  const watch = view?.watch;
  useEffect(() => {
    if (watch) {
      try { window.localStorage.setItem('northstar:last-watch', jobId); } catch { /* Private browsing can disable storage. */ }
    }
  }, [jobId, Boolean(watch)]);
  useEffect(() => {
    if (!watch?.enabled || editing) return;
    const delay = watch.status === 'checking' || !watch.last_checked_at ? 4500 : 45000;
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, delay);
    return () => window.clearInterval(timer);
  }, [watch?.enabled, watch?.status, watch?.last_checked_at, editing, refresh]);

  async function update(settings?: Settings) {
    if (mutation.current) return;
    mutation.current = true;
    const ticket = ++seq.current;
    setSaving(true); setError(''); setNotice('');
    try {
      const next = await request(settings ? path : path + '/check', settings ? {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(settings),
      } : { method: 'POST' });
      if (ticket !== seq.current) return;
      setView(next); setEditing(false);
      setNotice(settings ? next.watch?.enabled ? 'Your watch settings are saved.' : 'Your watch is paused.' :
        next.watch?.status === 'checking' ? 'We’re checking your competitors.' : 'Your check has been requested.');
    } catch (cause) {
      if (ticket === seq.current) setError(cause instanceof Error ? cause.message : 'Please try again.');
    } finally {
      mutation.current = false;
      setSaving(false);
    }
  }

  return <section className="owner-watch" aria-labelledby={titleId}>
    <header className="ow-heading"><div><Bell size={20} aria-hidden="true" /><h3 id={titleId}>My competitor watch</h3></div>
      {watch && <span className="ow-status" role="status">{statusLabel(watch)}</span>}
    </header>
    {!view && !error && <p role="status" className="ow-hint">Loading your watch…</p>}
    {error && <div className="ow-error" role="alert"><p>{error}</p><button type="button" onClick={() => void refresh()}>Refresh</button></div>}
    {view && !view.subscribed && !view.available.length && <p className="ow-hint">Your report has no competitor websites to watch. Start a new report and add a competitor’s website under optional details.</p>}
    {view && !view.subscribed && view.available.length > 0 && <div className="ow-plan">
      <p>Choose the businesses and changes you care about. We’ll check daily and explain relevant updates here.</p>
      <button type="button" onClick={onUpgrade} className="ow-primary">See the €49/month plan</button>
    </div>}
    {view?.subscribed && (!watch || editing) && <WatchForm watch={watch || null} available={view.available} busy={saving}
      onSave={settings => void update(settings)} onCancel={() => setEditing(false)} />}
    {watch && view?.subscribed && !editing && <>
      <p className="ow-summary"><strong>{watch.enabled ? 'Watching' : 'Saved businesses'}</strong> {watch.targets.map(target => target.name).join(', ')}</p>
      {watch.preferences && <p className="ow-note"><strong>Your instructions</strong> {watch.preferences}</p>}
      <div className="ow-timing">
        <Clock3 size={16} aria-hidden="true" /><div>
          {!watch.enabled ? <p>Checks are paused. Your monthly plan stays active. Resume checks whenever you’re ready.</p>
            : watch.status === 'checking' ? <p>We’re reading the competitor pages now. Updates will appear here.</p>
            : watch.status === 'error' || watch.error ? <p>{watch.message || 'We couldn’t finish the last check. Your saved alerts are still here.'}</p>
            : !watch.last_checked_at ? <p>The first check records what’s on each page today. Later checks look for changes.</p>
            : <p>{watch.message}</p>}
          {watch.last_checked_at && <p>Last checked {formatDate(watch.last_checked_at)}</p>}
          {watch.enabled && watch.next_check_at && watch.status !== 'checking' && <p>Next check {formatDate(watch.next_check_at)}</p>}
        </div>
      </div>
      <div className="ow-actions">
        {watch.enabled && <button type="button" className="ow-primary" disabled={saving || watch.status === 'checking'}
          onClick={() => void update()}>{watch.status === 'checking' ? 'Checking…' : 'Check now'}</button>}
        <button type="button" className={watch.enabled ? 'ow-button' : 'ow-primary'} disabled={saving}
          onClick={() => void update({ competitor_urls: watch.targets.map(target => target.url), preferences: watch.preferences, enabled: !watch.enabled })}>
          {watch.enabled ? <Pause size={14} /> : <Play size={14} />}{watch.enabled ? 'Pause watch' : 'Resume watch'}
        </button>
        <button type="button" className="ow-button" disabled={saving} onClick={() => { setEditing(true); setNotice(''); }}>Edit watch</button>
      </div>
      <a className="ow-return" href={'/?watch=' + encodeURIComponent(jobId)}>Open my watch <ArrowUpRight size={13} /></a>
    </>}
    {notice && <p role="status" className="ow-notice"><Check size={15} />{notice}</p>}
    {view?.subscribed && <p className="mt-3"><a href="https://www.creem.io/my-orders/login" target="_blank" rel="noopener noreferrer">Manage billing or cancel my plan <ArrowUpRight size={13} /></a></p>}
    {watch && view?.subscribed && <section className="ow-updates">
      <h4>Updates for you</h4>
      {!watch.alerts.length && <p className="ow-hint">{watch.last_checked_at ? 'No changes matching your instructions have been reported yet.' :
        'Your updates will appear here after we spot a relevant change.'}</p>}
      {watch.alerts.map((alert, index) => <article key={alert.url + alert.at + index}>
        <div className="ow-update-head"><h5>{alert.name}</h5><time dateTime={alert.at}>{formatDate(alert.at)}</time></div>
        {alert.change && <p>{alert.change}</p>}
        <p><strong>Why it matters</strong> {alert.reason}</p>
        {alert.action && <p><strong>What you could do</strong> {alert.action}</p>}
        {alert.fix_ref && <SiteFixTest jobId={jobId} rank={alert.fix_ref} />}
        {alert.before && alert.after && <details className="ow-evidence">
          <summary>Compare the page wording</summary>
          <p><strong>Previously</strong> {alert.before}</p>
          <p><strong>Most recently</strong> {alert.after}</p>
        </details>}
        {safeUrl(alert.url) && <a href={alert.url} target="_blank" rel="noopener noreferrer">View source <ArrowUpRight size={13} /></a>}
      </article>)}
    </section>}
  </section>;
}
export function OwnerWatch(props: Props) {
  return <WatchPanel key={props.jobId} {...props} />;
}
export default OwnerWatch;
