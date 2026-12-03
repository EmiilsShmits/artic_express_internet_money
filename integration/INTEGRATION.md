# Northstar / Arctic SMB Deep Research Engine — Teammate Integration Guide

Drop-in backend API & TypeScript SDK guide for integrating the SMB Deep Research Engine (Keenable + Verda `kimi-k3-1-pro` + Two-Sided CREEM + Boat.dev + MeMo Company Brain) into any Next.js, Lovable, React, or Vite frontend in under 2 minutes.

---

## 1. Quickstart & Environment Variables

### Run the Backend
```bash
cd backend
.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
Interactive OpenAPI docs: `http://localhost:8000/docs`

### Backend Environment (`backend/.env`)
| Variable | Purpose | Required? |
|---|---|---|
| `KEENABLE_API_KEY` | Keenable Search, Fetch (`prompt`), Time Machine & Monitors | Recommended (falls back to keyless) |
| `VERDA_INFERENCE_API_KEY` | Verda `kimi-k3-1-pro` + `deepseek-4-1-flash-1017` synthesis & MeMo | Recommended |
| `VERDA_BRAIN_URL` | Optional Verda GPU `d2l_server.py` URL for `/v1/internalize` LoRA minting | Optional (graceful 3-turn fallback) |
| `ANTHROPIC_API_KEY` | Optional Claude Opus 5.5 (`claude-opus-5-5`) reasoning tier | Optional |
| `CREEM_API_KEY` | CREEM store key (leave empty to auto-bootstrap keyless sandbox) | Optional |
| `CREEM_WEBHOOK_SECRET` | HMAC-SHA256 secret verifying `creem-signature` on `/api/creem/webhook` | Optional in sandbox |
| `BOAT_API_KEY` | Live Boat.dev REST API v1 key (`boat_...`) | Optional (blueprint works without) |
| `CORS_ORIGINS` | Comma-separated allowed origins (default `*`, no cookies) | Optional |
| `APP_BASE_URL` / `API_BASE_URL` | Frontend & backend public URLs (used in CREEM `success_url` & Boat webhooks) | Optional |

### Frontend Environment
- **Vite / Lovable**: `VITE_API_BASE_URL=http://localhost:8000` (or your ngrok/deployed URL)
- **Next.js**: `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000`

---

## 2. API Reference & Paywall Tiers (18 Routes)

| Method | Path | Tier Gate | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | Public | Engine status, active LLM providers, Boat & CREEM counters |
| `POST` | `/api/research/start` | Free | Start live SMB audit (~30s wall-clock) -> returns `job_id` |
| `GET` | `/api/research/{job_id}` | Free | Poll job status + paywall-enforced report (Card #1 full, #2–#5 stripped) |
| `GET` | `/api/research/{job_id}/stream` | Free | Real-time Server-Sent Events (`progress`, `completed`, `failed`) |
| `GET` | `/api/research/{job_id}/raw-export` | Free | Paywall-filtered JSON export for external apps / PDF builders |
| `POST` | `/api/creem/checkout` | Free | Create live CREEM Checkout (`one_time_audit` €29 or `realtime_tracking` €49/mo) |
| `POST` | `/api/creem/provision-smb-store/{job_id}` | Free | **Killer Agentic Move**: opens a brand-new CREEM store for THAT SMB + starter product + live checkout URL + `creem.io/claim` link (idempotent per `job_id`) |
| `GET` | `/api/creem/provision-smb-store/{job_id}` | Free | Read cached provisioned SMB CREEM store |
| `POST` | `/api/creem/webhook` | HMAC | CREEM webhook receiver (`checkout.completed`, `subscription.active`, `subscription.paid`) |
| `POST` | `/api/research/{job_id}/unlock?plan=...` | Return URL | Unlock `one_time_audit` (€29) or `realtime_tracking` (€49/mo Pro) |
| `POST` | `/api/research/{job_id}/compile-brain` | **€49/mo Pro (`402`)** | Compile MeMo Company Brain (`VERDA_BRAIN_URL/v1/internalize` or 3-turn mode) |
| `POST` | `/api/research/{job_id}/ask` | **€49/mo Pro (`402`)** | 3-Turn Detective-Witness MeMo Company Brain Q&A |
| `GET` | `/api/monitor/boat/status` | Public | Read-only Boat.dev API v1 auth, limits & sandbox check |
| `GET` | `/api/monitor/{job_id}` | Free | Smart Boat.dev watcher blueprint (`AsyncKeenable` + Verda `kimi-k3-1-pro`), CLI, alerts & cached VM |
| `POST` | `/api/monitor/{job_id}/provision-vm` | **€49/mo Pro (`402`)** | Launch live idempotent Boat.dev Ubuntu VM (`ttlSeconds=3600`) & upload `watcher.py` |
| `POST` | `/api/monitor/{job_id}/stop-vm` | Free | Stop job's Boat.dev VM (`POST /sandboxes/{id}/stop`) to halt billing |
| `POST` | `/api/monitor/{job_id}/alert` | Webhook | Ingest competitor change alerts from Boat.dev VM |
| `POST` | `/api/monitor/{job_id}/simulate-alert` | Free | Trigger live stage-demo `COPY` / `AVOID` competitor alert |

> **Strict Subscription Rule**: MeMo Company Brain training (`/compile-brain`), Q&A (`/ask`), and live Boat.dev VM provisioning (`/provision-vm`) return **HTTP 402** on both free previews AND €29 one-time audits. They unlock automatically when `plan=realtime_tracking` (€49/mo Pro) is activated via CREEM.

---

## 3. Plug Into Next.js / Lovable / React in 2 Minutes

Copy [`integration/northstar-client.ts`](./northstar-client.ts) into your frontend project (`src/lib/northstar-client.ts`):

```ts
import { createNorthstarClient, NorthstarApiError } from './northstar-client';

const northstar = createNorthstarClient({
  baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:8000',
});

// 1. Start audit & stream progress (auto-falls back to 2s polling if SSE drops!)
const job = await northstar.startResearch({
  website_url: 'https://www.salonklipsi.fi',
  location: 'Helsinki, Finland',
});

const stopStream = northstar.streamResearch(job.job_id, {
  onProgress: (ev) => console.log(`[${ev.progress_pct}%] ${ev.stage}: ${ev.message}`),
  onCompleted: async (done) => {
    console.log('Audit ready:', done.report?.executive_summary);

    // 2. Killer 2-Sided CREEM Move: open a claimable CREEM store for THIS SMB in 1 click!
    const store = await northstar.provisionSmbCreemStore(job.job_id);
    console.log('Live customer checkout:', store.customer_checkout_url);
    console.log('SMB owner takeover link:', store.claim_url);
  },
  onFailed: (err) => console.error('Audit failed:', err),
});

// 3. Pro Subscription (€49/mo) -> Ask MeMo Company Brain
try {
  const answer = await northstar.askCompanyBrain(job.job_id, 'Which competitor move should we copy first?');
  console.log(answer.answer, answer.turns);
} catch (err) {
  if (err instanceof NorthstarApiError && err.status === 402) {
    // Open €49/mo CREEM Pro Checkout
    const checkout = await northstar.createCreemCheckout(job.job_id, 'realtime_tracking');
    window.location.href = checkout.checkout_url;
  }
}
```

---

## 4. Copy-Paste `curl` Demo Snippets

```bash
# 1. Start a live audit (~30s)
JOB_ID=$(curl -s -X POST http://localhost:8000/api/research/start \
  -H "Content-Type: application/json" \
  -d '{"website_url":"https://www.salonklipsi.fi","location":"Helsinki, Finland"}' | jq -r .job_id)

# 2. Stream live SSE progress
curl -N "http://localhost:8000/api/research/${JOB_ID}/stream"

# 3. 1-Click Autonomous CREEM Store for THAT SMB ($10,000 fee-free code: ARCTICEXPRESS26)
curl -s -X POST "http://localhost:8000/api/creem/provision-smb-store/${JOB_ID}" | jq '{store_id, customer_checkout_url, claim_url, product}'

# 4. Activate €49/mo Pro Subscription & interrogate MeMo Company Brain
curl -s -X POST "http://localhost:8000/api/research/${JOB_ID}/unlock?plan=realtime_tracking" > /dev/null
curl -s -X POST "http://localhost:8000/api/research/${JOB_ID}/ask" \
  -H "Content-Type: application/json" \
  -d '{"question":"What is our #1 fastest Euro payback move this week?"}' | jq '{provider_used, answer}'

# 5. Live Boat.dev API status + stage-demo competitor alert
curl -s http://localhost:8000/api/monitor/boat/status | jq '{authenticated, access_tier, active_sandboxes_count}'
curl -s -X POST "http://localhost:8000/api/monitor/${JOB_ID}/simulate-alert" \
  -H "Content-Type: application/json" -d '{"verdict":"COPY"}' | jq .alert
```

---

## 5. CREEM Webhook Setup (Production / Ngrok)

1. Point your CREEM dashboard webhook URL to `https://<your-domain>/api/creem/webhook`.
2. Subscribe to `checkout.completed`, `subscription.active`, and `subscription.paid`.
3. Set `CREEM_WEBHOOK_SECRET` in `backend/.env`. Every webhook is verified via HMAC-SHA256 against the `creem-signature` header (`401` on missing/invalid signature).
4. Claim your team's `$10,000 fee-free` Arctic Express Pass at `https://creem.io/arctic-express-26` using promo code **`ARCTICEXPRESS26`**.
