/// <reference types="vite/client" />

import type {
  BoatVmProvisionResponse,
  BrainQuestionResponse,
  CompileBrainResponse,
  CreemCheckoutResponse,
  GetProvisionedSmbStoreResponse,
  JobStatusResponse,
  MonitorStatusResponse,
  ProgressEvent,
  ProvisionSmbStoreRequest,
  ProvisionedSmbStoreResponse,
  ResearchStartRequest,
  SimulateMonitorAlertRequest,
  SimulateMonitorAlertResponse,
} from './types';

export const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalizedPath}`;
}

export function getApiDocsUrl(): string {
  return API_BASE ? `${API_BASE}/docs` : 'http://localhost:8000/docs';
}

export async function startResearch(payload: ResearchStartRequest): Promise<JobStatusResponse> {
  const res = await fetch(apiUrl('/api/research/start'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Failed to start research (${res.status})`);
  }
  return res.json();
}

export async function fetchResearchJob(jobId: string): Promise<JobStatusResponse> {
  const res = await fetch(apiUrl(`/api/research/${jobId}`));
  if (!res.ok) {
    throw new Error(`Failed to load research job (${res.status})`);
  }
  return res.json();
}

export function subscribeResearchStream(
  jobId: string,
  onProgress: (ev: ProgressEvent) => void,
  onCompleted: (job: JobStatusResponse) => void,
  onFailed: (msg: string) => void
): () => void {
  let closed = false;
  let pollTimer: number | null = null;
  let consecutiveErrors = 0;
  let seenEvents = 0;
  const es = new EventSource(apiUrl(`/api/research/${jobId}/stream`));

  const cleanup = () => {
    closed = true;
    es.close();
    if (pollTimer !== null) {
      window.clearTimeout(pollTimer);
      pollTimer = null;
    }
  };

  const pollUntilDone = async () => {
    if (closed) return;
    try {
      const job = await fetchResearchJob(jobId);
      if (closed) return;
      consecutiveErrors = 0;

      if (Array.isArray(job.events) && job.events.length > seenEvents) {
        for (const ev of job.events.slice(seenEvents)) {
          onProgress(ev);
        }
        seenEvents = job.events.length;
      }

      if (job.status === 'completed') {
        cleanup();
        onCompleted(job);
        return;
      }
      if (job.status === 'failed') {
        cleanup();
        onFailed(job.error || 'Research job failed');
        return;
      }
      pollTimer = window.setTimeout(pollUntilDone, 2000);
    } catch {
      if (closed) return;
      consecutiveErrors += 1;
      if (consecutiveErrors >= 10) {
        cleanup();
        onFailed('Connection lost while tracking audit progress');
        return;
      }
      pollTimer = window.setTimeout(pollUntilDone, 2000);
    }
  };

  es.addEventListener('progress', (e) => {
    if (closed) return;
    try {
      const data = JSON.parse((e as MessageEvent).data) as ProgressEvent;
      seenEvents += 1;
      onProgress(data);
    } catch {
      // ignore malformed chunk
    }
  });

  es.addEventListener('completed', (e) => {
    if (closed) return;
    try {
      const data = JSON.parse((e as MessageEvent).data) as JobStatusResponse;
      cleanup();
      onCompleted(data);
    } catch {
      cleanup();
      onFailed('Malformed completion payload');
    }
  });

  es.addEventListener('failed', (e) => {
    if (closed) return;
    try {
      const data = JSON.parse((e as MessageEvent).data) as JobStatusResponse;
      cleanup();
      onFailed(data.error || 'Research job failed');
    } catch {
      cleanup();
      onFailed('Research job failed');
    }
  });

  es.onerror = () => {
    if (closed) return;
    es.close();
    void pollUntilDone();
  };

  return cleanup;
}

export async function createCreemCheckout(
  jobId: string,
  plan: 'one_time_audit' | 'realtime_tracking',
  customerEmail?: string
): Promise<CreemCheckoutResponse> {
  const res = await fetch(apiUrl('/api/creem/checkout'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      job_id: jobId,
      plan,
      customer_email: customerEmail || undefined,
    }),
  });
  if (!res.ok) {
    throw new Error(res.status === 422
      ? 'Check the receipt email address, or leave it blank and try again.'
      : 'Checkout is unavailable right now. Please try again shortly.');
  }
  return res.json();
}

export async function unlockAudit(
  jobId: string,
  plan: 'one_time_audit' | 'realtime_tracking' = 'one_time_audit',
  checkoutId?: string
): Promise<JobStatusResponse> {
  const res = await fetch(apiUrl(`/api/research/${jobId}/unlock?plan=${plan}${checkoutId ? '&checkout_id=' + encodeURIComponent(checkoutId) : ''}`), {
    method: 'POST',
  });
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.detail || 'We couldn’t confirm your payment. Please try again.');
  }
  return res.json();
}

export async function askCompanyBrain(
  jobId: string,
  question: string,
  useThreeTurnMemo = true
): Promise<BrainQuestionResponse> {
  const res = await fetch(apiUrl(`/api/research/${jobId}/ask`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, use_three_turn_memo: useThreeTurnMemo }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `Brain query failed (${res.status})`);
  }
  return res.json();
}

export async function provisionSmbCreemStore(
  jobId: string,
  opts?: ProvisionSmbStoreRequest
): Promise<ProvisionedSmbStoreResponse> {
  const res = await fetch(apiUrl(`/api/creem/provision-smb-store/${jobId}`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(opts || {}),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `CREEM store provisioning failed (${res.status})`);
  }
  return res.json();
}

export async function fetchProvisionedSmbStore(
  jobId: string
): Promise<GetProvisionedSmbStoreResponse> {
  const res = await fetch(apiUrl(`/api/creem/provision-smb-store/${jobId}`));
  if (!res.ok) {
    throw new Error(`Failed to load provisioned CREEM store (${res.status})`);
  }
  return res.json();
}

export async function compileCompanyBrain(jobId: string): Promise<CompileBrainResponse> {
  const res = await fetch(apiUrl(`/api/research/${jobId}/compile-brain`), {
    method: 'POST',
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `Company Brain compilation failed (${res.status})`);
  }
  return res.json();
}

export async function fetchMonitorBlueprint(jobId: string): Promise<MonitorStatusResponse> {
  const res = await fetch(apiUrl(`/api/monitor/${jobId}`));
  if (!res.ok) throw new Error('Failed to load Boat.dev monitor blueprint');
  return res.json();
}

export async function simulateMonitorAlert(
  jobId: string,
  opts?: SimulateMonitorAlertRequest
): Promise<SimulateMonitorAlertResponse> {
  const res = await fetch(apiUrl(`/api/monitor/${jobId}/simulate-alert`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(opts || {}),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `Failed to simulate competitor alert (${res.status})`);
  }
  return res.json();
}

export async function provisionBoatMonitorVm(jobId: string): Promise<BoatVmProvisionResponse> {
  const res = await fetch(apiUrl(`/api/monitor/${jobId}/provision-vm`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `Failed to launch Boat.dev VM (${res.status})`);
  }
  return res.json();
}
