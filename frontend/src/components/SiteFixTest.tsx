import { useEffect, useRef, useState } from 'react';
import { FlaskConical, Play } from 'lucide-react';
import { apiUrl } from '../api';
import './ShopperExperiment.css';
import './SiteFixTest.css';

type Side = 'A' | 'B';
type EditOp = 'replace_text' | 'append_text' | 'add_link' | 'set_link';
type ElementOption = { id: string; tag: string; text: string; href: string };
type Plan = {
  status: 'ready' | 'needs_input' | 'checked'; preview_id: string; reason: string; url: string; staged_url?: string;
  task: string; success?: { type: 'text' | 'link'; expected: string }; before: string; after: string;
  source_url: string; source_text: string; source_date: string; captured_at: string; owner_supplied: boolean;
  profiles: { id: string; name: string; goal: string }[]; steps: string[]; step: number | null;
  elements: ElementOption[]; limitations: string; destination_check?: {reachable: boolean | null; status_code: number | null};
  previous_destination_check?: {reachable: boolean | null; status_code: number | null};
  viewport?: {width:number;height:number}; captured_subpages?: string[];
  kind?:string; checks?: {field:string;before:string;after:string}[];
  staged_change_count?: number; staged_changes_summary?: string[];
};
type Visit = {profile: string; variant: Side; action: string; detail: string; screenshot?: string};
type Run = {run_id: string; status: 'running' | 'completed' | 'failed'; error?: string; events: Visit[]; experiment: Plan};
const root = '/api/site-tests';
const labels: Record<string,string> = {view:'Opened the page', inspect:'Explored a control', click:'Selected a link',
  scroll:'Scrolled', success:'Completed the task', leave:'Stopped', unobserved:'Beyond the saved pages', error:'Visit interrupted'};
const sides: Side[] = ['A','B'];
async function get<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(apiUrl(root + path), {cache:'no-store', ...init});
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(typeof body.detail === 'string' ? body.detail : 'We couldn’t complete that request. Check the page details and try again.');
  }
  return res.json();
}
function stored(key: string, value?: string) {
  try {
    if (value === '') sessionStorage.removeItem(key);
    else if (value) sessionStorage.setItem(key, value);
    return sessionStorage.getItem(key) || '';
  } catch { return ''; }
}
async function readFile(file?: File) {
  if (!file) return '';
  if (file.size > 2_000_000) throw new Error('Choose a saved HTML page smaller than 2 MB.');
  return file.text();
}
function safeUrl(value?: string): string | null {
  if (!value) return null;
  try {
    const u = new URL(value);
    return (u.protocol === 'http:' || u.protocol === 'https:') && !u.username && !u.password ? u.href : null;
  } catch {
    return null;
  }
}
function formatSafeDate(value?: string, withTime = false): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return withTime ? d.toLocaleString() : d.toLocaleDateString();
}
function Editor({plan, busy, onPrepare, steps}: {plan: Plan | null; busy: boolean; steps: string[]; onPrepare: (params: object) => void}) {
  const [mode,setMode] = useState(plan?.kind === 'page_check' ? 'staged' : 'auto');
  const [op,setOp] = useState<EditOp>('replace_text');
  const [target,setTarget] = useState('');
  const [text,setText] = useState('');
  const [href,setHref] = useState('');
  const [original,setOriginal] = useState('');
  const [preview,setPreview] = useState('');
  const [a,setA] = useState<File>();
  const [b,setB] = useState<File>();
  const [step,setStep] = useState(plan?.step?.toString() || '');
  const [error,setError] = useState('');
  const targets = (plan?.elements || []).filter(t => op !== 'set_link' || t.tag === 'a');
  const selected = targets.find(t => t.id === target) || targets[0];
  return <form className="sf-test-form" onSubmit={async e=>{
    e.preventDefault(); setError('');
    try {
      const params: Record<string,unknown> = {step: step === '' ? null : Number(step)};
      if (plan) params.previous = plan.preview_id;
      if (mode === 'edit') params.edit = {op, target:selected?.id, text, href:op.endsWith('link') ? href.trim() : ''};
      else {
        params.page_url = original.trim(); params.current_html = await readFile(a);
        if (mode === 'staged') {params.staged_url=preview.trim(); params.staged_html=await readFile(b);}
      }
      onPrepare(params);
    } catch (e) {setError((e as Error).message);}
  }}>
    {steps.length > 0 && <label>What should we test?<select value={step} onChange={e=>setStep(e.target.value)}>
      <option value="">Entire recommendation</option>{steps.map((s,i)=><option key={i} value={i}>{i+1}. {s}</option>)}</select></label>}
    <label>Which change should we use?<select value={mode} onChange={e=>setMode(e.target.value)}>
      <option value="auto">Prepare the edit from my report</option>
      {plan?.kind !== 'page_check' && plan?.elements?.length ? <option value="edit">Specify the exact wording or link</option> : null}
      <option value="staged">Use a page where I’ve already made the change</option>
    </select></label>
    {mode === 'edit' ? <>
      <label>Change to make<select value={op} onChange={e=>setOp(e.target.value as EditOp)}>
        <option value="replace_text">Replace wording</option><option value="append_text">Add wording</option>
        <option value="add_link">Add a link</option><option value="set_link">Change an existing link</option>
      </select></label>
      <label>Part of the current page<select required value={selected?.id || ''} onChange={e=>setTarget(e.target.value)}>
        {targets.map(t=><option key={t.id} value={t.id}>{t.text.slice(0,100)}{t.href ? ' · '+t.href : ''}</option>)}
      </select></label>
      <label>{op === 'set_link' ? 'New link wording (optional)' : 'Exact wording customers should see'}
        <textarea required={op !== 'set_link'} maxLength={1000} value={text} onChange={e=>setText(e.target.value)} /></label>
      {op.endsWith('link') && <label>Link destination<input required type="url" value={href} onChange={e=>setHref(e.target.value)} /></label>}
    </> : <>
      <label>Current business page<input value={original} onChange={e=>setOriginal(e.target.value)} placeholder={plan?.url || 'Use the page from my report'} /></label>
      {mode === 'staged' && <label>Address of the changed preview<input required={!b} value={preview} onChange={e=>setPreview(e.target.value)} placeholder="https://…" /></label>}
      <details><summary>Use a saved copy of a public page</summary>
        <p>For pages that load their content after opening, use a saved HTML copy with that content visible.</p>
        <label>Current page HTML<input type="file" accept=".htm,.html,text/html" onChange={e=>setA(e.target.files?.[0])}/></label>
        {mode === 'staged' && <label>Changed page HTML<input type="file" accept=".htm,.html,text/html" onChange={e=>setB(e.target.files?.[0])}/></label>}
      </details>
    </>}
    {error && <p role="alert">{error}</p>}
    <button className="sfx-experiment-launch" disabled={busy || (mode === 'edit' && !selected)}>Prepare comparison</button>
  </form>;
}

function Replay({run}: {run: Run}) {
  const profiles = run.experiment?.profiles || [];
  const [profile,setProfile] = useState(profiles[0]?.id || '');
  const [step,setStep] = useState(0);
  const events = run.events || [];
  const visits = (side: Side) => events.filter(e=>e.profile===profile && e.variant===side);
  const total = Math.max(visits('A').length, visits('B').length);
  return <>
    <fieldset className="sfx-experiment-shoppers"><legend>Replay a shopper’s visit</legend>
      {profiles.map(p=><button type="button" key={p.id} aria-pressed={p.id===profile} onClick={()=>{setProfile(p.id);setStep(0);}}>{p.name}</button>)}
    </fieldset>
    <div className="sfx-experiment-pair">{sides.map(side=>{
      const trace = visits(side);
      const event = trace[Math.min(step, trace.length-1)];
      const observed = events.filter(e=>e.variant===side);
      const successes = observed.filter(e=>e.action === 'success').length;
      const stopped = observed.filter(e=>e.action === 'leave').length;
      const unknown = observed.filter(e=>e.action === 'unobserved').length;
      return <article key={side}><header><span>{side}</span><strong>{side==='A'?'Current page':'With the fix'}</strong></header>
        {event?.screenshot && <img className="sfx-experiment-frame" src={apiUrl(event.screenshot)} alt={`${side==='A'?'Current':'Changed'} page, ${labels[event.action] || event.action}`} />}
        <div className="sfx-experiment-visit">{event ? <><strong>{labels[event.action] || event.action}</strong><p>{event.detail}</p></> : 'Waiting for the visit…'}</div>
        <p className="sfx-experiment-count">{successes} completed · {stopped} stopped · {unknown} could not be observed</p>
      </article>;
    })}</div>
    {total>0 && <div className="sfx-experiment-replay"><button type="button" disabled={step===0} onClick={()=>setStep(step-1)}>Previous step</button>
      <span>Step {step+1} of {total}</span><button type="button" disabled={step+1>=total} onClick={()=>setStep(step+1)}>Next step</button></div>}
    {run.experiment?.destination_check && <p className="sfx-experiment-footnote">{run.experiment.destination_check.reachable === true
      ? 'A separate check confirmed that the destination responded.' : run.experiment.destination_check.reachable === false
      ? 'The destination did not respond successfully. Check the link before publishing.' : 'The destination could not be verified independently.'}</p>}
    {run.experiment?.previous_destination_check && <p className="sfx-experiment-footnote">Original link check · {run.experiment.previous_destination_check.status_code
      ? 'HTTP ' + run.experiment.previous_destination_check.status_code : 'Response unavailable'}</p>}
    <p className="sfx-experiment-footnote">These visits measure the shopper task on saved pages. Real customer bookings and purchases are measured separately.</p>
  </>;
}

export function SiteFixTest({jobId,rank}: {jobId:string; rank:number|string}) {
  const key = `site-test/v1/${jobId}/${rank}`;
  const [runId,setRunId] = useState(()=>stored(key));
  const [open,setOpen] = useState(Boolean(runId));
  const [plan,setPlan] = useState<Plan|null>(null);
  const [run,setRun] = useState<Run|null>(null);
  const [busy,setBusy] = useState(false);
  const [editing,setEditing] = useState(false);
  const [error,setError] = useState('');
  const [pollAttempt,setPollAttempt] = useState(0);
  const controller = useRef<AbortController|null>(null);
  useEffect(()=>()=>{controller.current?.abort();},[]);
  const status = run?.status;
  useEffect(()=>{
    if (!runId || status === 'completed' || status === 'failed') return;
    const c = new AbortController();
    let timer: number;
    async function poll() {
      try {
        const value = await get<Run>('/runs/'+runId,{signal:c.signal});
        if (c.signal.aborted) return;
        setRun(value); setError('');
        if (value.status==='running') timer=window.setTimeout(poll,1600);
      } catch(e) {if(!c.signal.aborted) setError((e as Error).message);}
    }
    void poll(); return ()=>{c.abort();window.clearTimeout(timer);};
  },[runId,status,pollAttempt]);
  async function prepare(params:object={}) {
    if (busy) return;
    controller.current?.abort();
    const c = new AbortController(); controller.current=c;
    setOpen(true); setBusy(true);setError('');setRun(null);setRunId('');stored(key,'');
    try {
      const d = await get<Plan>('/'+encodeURIComponent(jobId)+'/'+rank+'/prepare',{method:'POST',
        headers:{'Content-Type':'application/json'},body:JSON.stringify(params),signal:c.signal});
      if(!c.signal.aborted) {setPlan(d);setEditing(d.status==='needs_input');}
    } catch(e) {if(!c.signal.aborted) {setError((e as Error).message);setEditing(true);setPlan(null);}}
    finally {if(!c.signal.aborted) setBusy(false);}
  }
  async function start() {
    const p = plan || run?.experiment;
    if (!p || busy) return;
    setBusy(true);setError('');
    try {
      const r=await get<Run>('/previews/'+p.preview_id+'/run',{method:'POST'});
      stored(key,r.run_id);setRun(r);setRunId(r.run_id);
    } catch(e) {setError((e as Error).message);}
    finally {setBusy(false);}
  }
  const p = plan || run?.experiment;
  const safeSourceUrl = safeUrl(p?.source_url);
  const safePageUrl = safeUrl(p?.url);
  const safeStagedUrl = safeUrl(p?.staged_url);
  const sourceDateLabel = formatSafeDate(p?.source_date, false);
  const capturedAtLabel = formatSafeDate(p?.captured_at, true);
  if (!open) return <button type="button" className="sfx-experiment-launch" onClick={()=>void prepare()}><FlaskConical size={16}/> Test this fix</button>;
  return <section className="sfx-experiment sf-site-test" aria-label="Test this fix"><header className="sfx-experiment-head"><h3><FlaskConical size={18}/> Test this fix</h3>
    <span role="status">{busy?'Preparing…':run?.status==='running'?'Shoppers are visiting':run?.status==='completed'?'Complete':run?.status==='failed'?'Interrupted':p?.status==='ready'?'Ready to compare':''}</span></header>
    {busy && !p && <p role="status">Reading the current page and choosing a shopper task from the research…</p>}
    {error && <p role="alert" className="sfx-experiment-error">{error}</p>}
    {runId && error && <div className="sfx-experiment-replay"><button type="button" onClick={()=>setPollAttempt(i=>i+1)}>Reconnect</button><button type="button" onClick={()=>void prepare()}>Prepare a fresh test</button></div>}
    {p && <>{p.reason && p.status==='needs_input' && <p role="status">{p.reason}</p>}
      {p.task && <p className="sf-task"><strong>{p.kind==='page_check'?'Page check':'Shopper’s task'}</strong> {p.task}</p>}
      {p.source_text && <blockquote className="sfx-experiment-source">{p.source_text}{safeSourceUrl && <><br/><a href={safeSourceUrl} target="_blank" rel="noreferrer">Read the research source</a></>}{sourceDateLabel ? ` · ${sourceDateLabel}` : ''}</blockquote>}
      {p.success && <p><strong>A successful visit means </strong>{p.success.type==='link'?'selecting the link to ':'finding and quoting '}{p.success.expected}.</p>}
      <p className="sfx-experiment-footnote">{p.owner_supplied?'Owner-supplied copy':'Page captured'}{capturedAtLabel ? ` · ${capturedAtLabel}` : ''}{safePageUrl ? <> · <a href={safePageUrl} target="_blank" rel="noreferrer">{safePageUrl}</a></> : p.url ? ` · ${p.url}` : ''}</p>
      {p.viewport && <p className="sfx-experiment-footnote">Both versions use the same {p.viewport.width < 600 ? 'mobile' : 'desktop'} screen
        {p.captured_subpages?.length ? ` and share ${p.captured_subpages.length} saved follow-up page${p.captured_subpages.length===1?'':'s'}` : ''}.</p>}
      {p.staged_url && <div><p>Comparing the full staged page.{safeStagedUrl && <> <a href={safeStagedUrl} target="_blank" rel="noreferrer">View staging address</a></>}</p>
        {(p.staged_change_count || 0)>1 && <details><summary>{p.staged_change_count} page differences are tested together</summary>
          <ul>{p.staged_changes_summary?.map((change,i)=><li key={i}>{change}</li>)}</ul></details>}</div>}
      {p.status==='checked' && !editing && <div>
        {p.checks?.map(c=><div key={c.field}><strong>{c.field} · {c.before===c.after?'Unchanged':'Changed'}</strong>
          <p>Current page: {c.before || 'Absent'}</p><p>Staged page: {c.after || 'Absent'}</p></div>)}
        <p>Checked directly in the page source.</p><button type="button" className="sfx-experiment-launch" onClick={()=>setEditing(true)}>Compare another revision</button></div>}
      {p.status==='ready' && !run && !editing && <>
        <div className="sfx-experiment-pair">{sides.map(s=><article key={s}><header><span>{s}</span><strong>{s==='A'?'Current page':'With the fix'}</strong></header>
          <div className="sfx-experiment-copy">{s==='A'?p.before:p.after}</div></article>)}</div>
        <details className="sf-previews"><summary>See both page copies</summary><div className="sfx-experiment-pair">{sides.map(s=>
          <iframe key={s} title={s==='A'?'Current page copy':'Changed page copy'} sandbox="" loading="lazy" src={apiUrl(root+'/previews/'+p.preview_id+'/pages/'+s)} />)}</div></details>
        <div className="sfx-experiment-replay"><button type="button" disabled={busy} onClick={()=>void start()}><Play size={14}/> Run {(p.profiles?.length || 0)*2} simulated visits</button>
          <button type="button" disabled={busy} onClick={()=>setEditing(true)}>Adjust the change</button></div></>}
      {!run && <p className="sfx-experiment-footnote">{p.limitations}</p>}</>}
    {editing && !busy && <Editor key={plan?.preview_id || 'new'} plan={plan} steps={plan?.steps || []} busy={busy} onPrepare={v=>void prepare(v)} />}
    {run && <><Replay key={run.run_id} run={run}/>{run.error && <p role="alert">{run.error}</p>}
      {status !== 'running' && <div className="sfx-experiment-replay">{status==='failed' && <button type="button" onClick={()=>void start()}>Retry these visits</button>}
        <button type="button" onClick={()=>void prepare()}>Prepare a fresh test</button></div>}</>}
  </section>;
}
