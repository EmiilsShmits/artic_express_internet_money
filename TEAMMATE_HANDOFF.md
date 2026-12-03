# Northstar Audit — Pipeline & Zero-Conflict Merge Guide

Send this file directly to any teammate merging backend, frontend, or agent work into the repo.
For the drop-in TypeScript SDK (`createNorthstarClient`), also see `integration/northstar-client.ts` and `integration/INTEGRATION.md`.

---

## 1. Quickstart (Run Locally in 30 Seconds)

```bash
# 1. Copy env template and fill in active keys (NEVER commit backend/.env)
cp backend/.env.example backend/.env

# 2. Start FastAPI Research Engine (Port 8000, auto-reload)
cd backend
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
# Swagger API docs: http://127.0.0.1:8000/docs

# 3. Start React / Vite Shadcn SMB UI (Port 3000)
cd frontend
npm run dev
# App UI: http://localhost:3000
```

### Environment Variables (`backend/.env`)
| Variable | Purpose | Required? |
| :--- | :--- | :--- |
| `KEENABLE_API_KEY` | Keenable Search, `fetch(prompt=...)`, `query_time` Time Machine, Monitors | Optional (keyless works; key raises limits) |
| `VERDA_INFERENCE_API_KEY` | Verda Inference API (`https://inference.verda.com/v1`: `kimi-k3-1-pro` + `deepseek-4-1-flash-1017`) | Recommended (deterministic fallback if unset) |
| `ANTHROPIC_API_KEY` | Optional `claude-opus-5-5` deep reasoning / MeMo Detective | Optional |
| `CREEM_API_KEY` | CREEM payments (`test-api.creem.io/v1`); auto-bootstraps keyless sandbox if blank | Optional |
| `BOAT_API_KEY` | Boat.dev REST API v1 (`https://boat.dev/api/v1`) for 24/7 competitor VMs | Optional |
| `VERDA_BRAIN_URL` | Optional live Verda GPU Doc-to-LoRA / vLLM endpoint (`backend/memo_trainer/`) | Optional |
| `CORS_ORIGINS` | Comma-separated allowed origins (defaults to `*` with `allow_credentials=False`) | Optional |

Frontend override (`frontend/.env`): `VITE_API_BASE_URL=https://your-backend-or-ngrok-url` (defaults to Vite `/api` proxy → `127.0.0.1:8000`).

---

## 2. End-to-End Research & Monetization Pipeline (~27–37s Live)

```text
[StartScreen] POST /api/research/start  ──► returns { job_id }
      │
      ▼  Live SSE: GET /api/research/{job_id}/stream (auto-falls back to 2s polling on drop)
┌──────────────────────────────────────────────────────────────────────────────┐
│  SMBResearchOrchestrator (backend/app/services/research_orchestrator.py)     │
│                                                                              │
│  Phase 1 (~4s) — Target Business X-Ray (site_xray.py + seo_signals.py)       │
│    • Deterministic HTML check: checkout/payments, booking, pixels, socials   │
│    • Open-SEO checks (translated to plain owner English, SPA-safe)           │
│    • Sitemap (/sitemap.xml + robots.txt) auto-discovers /pricing, /hinnasto  │
│    • Keyless RDAP domain age lookup (https://rdap.org/domain/{domain})       │
│    • Keenable Fetch (full Markdown + links=35) + parallel searches for       │
│      brand reviews, social presence, and Google Maps listings                │
│    • Verda deepseek-4-1-flash-1017 synthesizes BusinessProfile               │
│                                                                              │
│  Phase 2 (~8s) — Competitor Discovery, Local Search Rank & Euro Pricing      │
│    • Bilingual Keenable Search (objective + exclude_domains) -> 4–5 peers    │
│    • Buyer-intent local search check ("best {industry} {location}") -> rank  │
│    • Parallel competitor Site X-Ray + Keenable Fetch(prompt=...) extracting  │
│      exact Euro (€) prices, bundles, gift cards, subscriptions, booking      │
│                                                                              │
│  Phase 3 & 4 (~4s, parallel) — Time Machine, Reviews, Social & Paid Ads      │
│    • Keenable Time Machine (query_time) across top 3 peers -> Copy vs Avoid  │
│    • Competitor complaint mining + Google Maps peer comparison               │
│    • Social audit (Instagram, Facebook, TikTok, LinkedIn, YouTube)           │
│    • Active Paid Ads check (Meta Ad Library / Google Ads Transparency)       │
│    • Localized 2026 marketing/ad hooks & ready-to-post scripts               │
│                                                                              │
│  Phase 5 (~10–14s) — Dual-Track Parallel Verda Synthesis                     │
│    • Track A (deepseek-4-1-flash-1017): 5 plain-English ImprovementCards     │
│      with ready-to-copy assets, transparent Euro math, honest optional       │
│      partner recommendations (None when no software tool fits)               │
│    • Track B (kimi-k3-1-pro): CFO executive summary, growth score, and       │
│      tailored starter product for 1-click CREEM store creation               │
│      (routes to claude-opus-5-5 when ANTHROPIC_API_KEY is set)               │
│    • Deterministic assembly of engine_telemetry["deep_intel"] (8 dimensions) │
│                                                                              │
│  Phase 6 (<1s) — 3-Tier Server-Side Paywall (job_store.py)                   │
│    • Card #1 unlocked FREE; Cards #2–#5 stripped server-side until paid      │
│    • MeMo training NOT triggered yet (verda_brain_mode=subscription_required)│
└──────────────────────────────────────────────────────────────────────────────┘
      │
      ▼  3-Tier CREEM Monetization & Post-Audit Extensions
  • Tier 0 (Free): Card #1 + 1-click "Create my CREEM store" (POST /api/creem/provision-smb-store/{job_id})
  • Tier 1 (€29 One-Time CREEM): Unlocks Cards #2–#5, full matrix, Time Machine, partner deals
  • Tier 2 (€49/mo Pro CREEM): Unlocks MeMo 3-Turn Advisor (/compile-brain, /ask) + Boat.dev 24/7 VM (/provision-vm)
```

---

## 3. Exact Directory & File Ownership Map

### Backend (`backend/app/`)
| Path | What It Owns | Merge Conflict Risk |
| :--- | :--- | :--- |
| `backend/app/main.py` | 74-line FastAPI app factory mounting all routers + CORS + `owner_watches` lifespan. Preserves exports (`app`, `container`, `settings`, `store`, `orchestrator`, `creem_service`, `boat_service`). | **Low** — append `application.include_router(...)` only |
| `backend/app/container.py` | `ServiceContainer` DI singleton (`settings`, `store`, `orchestrator`, `creem_service`, `boat_service`, `owner_watches`). | **Medium** — add new service fields cleanly at bottom |
| `backend/app/models.py` | Core Pydantic request/response schemas (`FullAuditReport`, `ImprovementCard`, etc.). | **KEEP FROZEN** — extend via `report.engine_telemetry` |
| `backend/app/routers/` | `health.py`, `research.py`, `creem.py`, `monitor.py` (cleanly split FastAPI routers). | **Low** — create a new router file for new features |
| `backend/app/services/` | Core research & monetization engines: `research_orchestrator.py`, `audit_prompts.py`, `audit_fallback.py`, `keenable_client.py`, `llm_router.py`, `site_xray.py`, `seo_signals.py`, `creem_client.py`, `boat_monitor.py`, `partner_catalog.py`, `job_store.py`, `billing_records.py`. | **Isolated** — core pipeline lives strictly here |
| `backend/app/owner_watch/` | Self-contained 24/7 owner watch scheduler (`engine.py`, `hermes.py`, `hermes_worker.py`, `routes.py`). | **Isolated** |
| `backend/app/shopper_lab/` | Self-contained shopper & site-fix test lab (`routes.py`, `site_routes.py`, `runner.py`, `site_runner.py`, etc.). | **Isolated** — mounted in `main.py` lines 59–60 |
| `backend/memo_trainer/` | Standalone Verda GPU MeMo / Doc-to-LoRA scripts (`d2l_server.py`, `train_memo_lora.py`, `deploy_verda_gpu.py`, `README_VERDA_MEMO.md`). | **Isolated** — integrates via `VERDA_BRAIN_URL` only |
| `backend/tests/` | Pytest unit & integration tests across `shopper_lab`, `owner_watch`, and live billing. | **Low** — add new `test_*.py` files |

### Frontend (`frontend/src/`)
| Path | What It Owns | Merge Conflict Risk |
| :--- | :--- | :--- |
| `frontend/src/types.ts` | All TypeScript interfaces (including `DeepIntelPayload` for all 8 dimensions). | **Low** — append new interfaces at bottom |
| `frontend/src/api.ts` | `VITE_API_BASE_URL` helpers, SSE→2s polling failover, typed API callers. | **Low** — append new API functions at bottom |
| `frontend/src/App.tsx` | 3-screen state (`start` → `loading` → `result`), URL params (`?job_id=&unlocked=1&tab=watch`), `techView` toggle (defaults `false`). | **Low** |
| `frontend/src/components/ResultDashboard.tsx` | **HOT FILE** — Shadcn 256px sidebar workspace (`Overview`, `Action Plan`, `Competitors & Pricing`, `Google Maps & Reviews`, `Social Media & Ads`, `Business Advisor`) mounting `<ShopperExperiment />` and `<OwnerWatch />`. | **HIGH — do NOT add large inline blocks!** Build separate component files and import them into a section. |
| `StartScreen.tsx`, `LoadingScreen.tsx`, `OwnerWatch.tsx`, `ShopperExperiment.tsx`, `SiteFixTest.tsx` | Self-contained screen & widget components. | **Isolated** |

### Teammate Drop-In SDK (`integration/`)
- `integration/northstar-client.ts` — Zero-dependency strict TypeScript client for Next.js, Lovable, or separate React repos.
- `integration/INTEGRATION.md` — 1-page API usage & webhook guide.

---

## 4. Core API Endpoints & 3-Tier Paywall Matrix

| Endpoint | Method | Access Tier | Behavior |
| :--- | :---: | :---: | :--- |
| `/api/health` | `GET` | Public | Active providers (Keenable, Verda, Anthropic, CREEM, Boat) |
| `/api/research/start` | `POST` | Public | Starts async 6-phase audit → returns `{ job_id }` |
| `/api/research/{job_id}/stream` | `GET` | Public | Live SSE stream (`progress`, `completed`, `failed`) |
| `/api/research/{job_id}` | `GET` | Tiered | Returns paywall-gated `FullAuditReport` (Card #1 full; Cards #2–#5 stripped until unlocked) |
| `/api/research/{job_id}/raw-export` | `GET` | Tiered | Same server-side gated JSON export |
| `/api/creem/checkout` | `POST` | Public | Creates live CREEM checkout (`one_time_audit` €29 or `realtime_tracking` €49/mo) |
| `/api/creem/webhook` | `POST` | Signed | Enforces HMAC-SHA256 when `CREEM_WEBHOOK_SECRET` is set; unlocks report & activates Pro |
| `/api/creem/provision-smb-store/{job_id}` | `POST`/`GET` | Public | Agent opens a brand-new CREEM sandbox store *for the SMB* + live checkout + `creem.io/claim` (idempotent per `job_id`) |
| `/api/research/{job_id}/unlock` | `POST` | Return URL | Unlocks Tier 1 (`plan=one_time_audit`) or Tier 2 (`plan=realtime_tracking`) |
| `/api/research/{job_id}/compile-brain` | `POST` | **Tier 2 Pro (`402` otherwise)** | Compiles/activates Verda MeMo Company Brain (strictly requires `monitoring_active == True`) |
| `/api/research/{job_id}/ask` | `POST` | **Tier 2 Pro (`402` otherwise)** | 3-turn MeMo Detective-Witness Q&A over compiled dossier |
| `/api/monitor/boat/status` | `GET` | Public | Read-only live Boat.dev REST API v1 auth & sandbox limit check |
| `/api/monitor/{job_id}` | `GET` | Public | Returns Boat.dev watcher blueprint, Keenable Monitor CLI, & alerts |
| `/api/monitor/{job_id}/provision-vm` | `POST` | **Tier 2 Pro (`402` otherwise)** | Provisions real Boat.dev VM (`Idempotency-Key` + `ttlSeconds: 3600`) + uploads `watcher.py` |
| `/api/monitor/{job_id}/stop-vm` | `POST` | Tier 2 Pro | Stops the job's Boat.dev VM (`POST /sandboxes/{id}/stop`) |
| `/api/monitor/{job_id}/simulate-alert` | `POST` | Public | Triggers a grounded `COPY` or `AVOID` competitor alert for live demos |

*(Plus mounted teammate routes under `shopper_lab` and `owner_watch` — inspect live at `http://127.0.0.1:8000/docs`.)*

---

## 5. `report.engine_telemetry["deep_intel"]` Schema (All 8 Dimensions)

All extended research lives non-breakingly under `report.engine_telemetry["deep_intel"]`:

```json
{
  "health_pillars": [
    { "id": "getting_found|first_impression|buying_ease|customer_trust|marketing_social", "label": "string", "score": 0, "verdict": "string" }
  ],
  "local_visibility": {
    "search_query": "string",
    "smb_rank": 4,
    "competitors_in_top_10": 3,
    "top_ranking_competitors": [{ "name": "string", "domain": "string", "rank": 1 }],
    "ai_search_ready": true,
    "plain_summary": "string"
  },
  "review_intelligence": {
    "smb_praise": ["string"],
    "smb_complaints": ["string"],
    "competitor_weaknesses": [
      { "competitor_name": "string", "complaint": "string", "how_to_win_them": "string", "evidence_url": "https://..." }
    ]
  },
  "price_benchmark": {
    "smb_anchor_prices": ["string"],
    "competitor_offers": [{ "competitor_name": "string", "price_range_eur": "string", "standout_hook": "string" }],
    "pricing_verdict": "string"
  },
  "google_maps": {
    "rating_summary": "string",
    "review_volume_note": "string",
    "profile_gaps": ["string"],
    "competitor_comparison": "string",
    "quick_fix": "string"
  },
  "social_presence": {
    "channels": [
      { "platform": "Instagram|Facebook|TikTok|LinkedIn|YouTube", "handle_or_url": "string", "status": "active|weak|missing", "observed_activity": "string", "competitor_benchmark": "string", "next_move": "string" }
    ]
  },
  "paid_ads": {
    "smb_running_ads_signal": "string",
    "competitors_running_ads": ["string"],
    "plain_verdict": "string",
    "recommended_first_ad": "string"
  },
  "channel_matrix": [
    { "channel": "Google Maps|Website & Online Buying|Instagram|Facebook|TikTok|Paid Ads", "smb_status": "Strong|Active|Partial|Missing", "competitor_status": "Strong|Active|Partial|Missing", "gap_note": "string" }
  ]
}
```

---

## 6. Four Golden Rules to Merge Without Conflicts

1. **Keep `backend/app/models.py` frozen:** Attach any new structured data inside `report.engine_telemetry["<your_key>"]` so existing serializers, paywall stripping, and frontend types never break.
2. **New backend feature = new folder + 1 line in `main.py`:** Mirror `backend/app/owner_watch/` and `backend/app/shopper_lab/` — own your own FastAPI `APIRouter` and register it with `application.include_router(...)` in `backend/app/main.py`.
3. **New frontend feature = separate component + 1 import in `ResultDashboard.tsx`:** Keep your styles and state in `YourFeature.tsx` + `YourFeature.css`, then drop `<YourFeature jobId={report.job_id} ... />` into the matching sidebar section (`overview`, `action_plan`, `competitors`, `maps_reviews`, `social_ads`, or `advisor`). Keep default UI copy in **plain, non-technical SMB English** (put any dev/sponsor/debug controls inside the `techView` flag!).
4. **Never commit `.env` or hardcode secrets:** Update `backend/.env.example` if adding new env vars; keep real keys strictly in local `backend/.env`.

---

## 7. Post-Merge Verification Checklist

Run these two commands after merging to verify zero regressions:

```bash
# Backend syntax + tests
cd backend
.venv/bin/python -m py_compile app/main.py app/container.py app/routers/*.py app/services/*.py
.venv/bin/python -m pytest tests/

# Frontend strict TypeScript + Vite production build
cd frontend
npm run build
```
