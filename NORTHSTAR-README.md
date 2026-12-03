# Northstar Audit — Autonomous SMB Deep Research & Competitor Intelligence

Built for the **Arctic Express Hackathon (Keenable × CREEM × Verda × Boat × Anthropic)**.

An SMB enters their website and social channels (`START`) → parallel research agents run live site X-Ray, competitor discovery, **Keenable Time Machine** historical change detection, and Meta/TikTok ad & trend research (`Loading`) → translates cited evidence into **5 CFO-grade growth improvements** with transparent monthly Euro uplift math and exclusive partner discounts (`Result`). Improvement #1 is unlocked free as proof; Improvements #2–#5 are enforced server-side behind a **CREEM** paywall (€29 one-time full audit unlock, or €49/mo 24/7 **Boat.dev** autonomous competitor tracking).

## Quickstart

### For a business owner

Open a recommendation in **Action Plan** and choose **Test this fix**. The comparison shows the current page, the exact proposed edit, the shopper’s task, and the Keenable source behind it. Use **Adjust the change** to choose an individual step, specify wording or a link, or supply an already changed staging page. Saved HTML is supported when a public page loads its content with JavaScript.

**Run simulated visits** lets you replay the same task on both versions. A visit can complete the task, stop, or reach something outside the saved pages. Checkout, live booking, and other third-party actions are outside the replay. Published settings such as the page title or search description can be compared directly against a staged revision. Tests use saved copies and do not publish changes.

Open [Northstar on this computer](http://localhost:3000), enter your website, and choose **Get my report**. The first recommendation is free. In your report, open **My competitor watch** to see the €49 monthly plan. After checkout, choose up to five businesses and tell us what matters to you. For example, “We already tried annual plans. Tell me when a nearby shop introduces a prepaid pack.”

Choose **Start daily watch** to record the first version of each page. Relevant changes appear under **Updates for you**, with the old wording, new wording, source, and a suggested next step. Open your watch again from the home page on the same browser or bookmark **Open my watch**. **Pause watch** stops checks. Your subscription continues while checks are paused.

The backend schedules these checks and must stay running. Keep `backend/.data` on persistent storage or set `OWNER_WATCH_DB` to a durable SQLite path. The watch uses Keenable for page evidence and Hermes on Boat with Verda for interpreting changes. Owners enter their preferences in the app. Hosting credentials stay on the server.

### 1. Configure API keys
```bash
cp backend/.env.example backend/.env
```
Fill in your keys (note: **Keenable** works keyless out of the box, and **CREEM** auto-bootstraps a keyless sandbox store + products via `POST https://test-api.creem.io/v1/sandboxes` if `CREEM_API_KEY` is blank):
- `VERDA_INFERENCE_API_KEY` (powers `deepseek-4-1-flash-1017` & `kimi-k3-1-pro` at `https://inference.verda.com/v1`)
- `KEENABLE_API_KEY` (optional — unlocks higher limits & native `/v1/time-machine/*`)
- `ANTHROPIC_API_KEY` (optional — powers deep reasoning synthesis & MeMo 3-turn Detective)
- `CREEM_API_KEY` (optional — leave blank for zero-signup autonomous CREEM sandbox)

### 2. Run the Research Engine API (Port 8000)
```bash
cd backend
.venv/bin/uvicorn app.main:app --reload --port 8000
```
Interactive OpenAPI / Swagger docs for teammates: **http://localhost:8000/docs**

### 3. Run the 3-Screen Frontend UI (Port 3000)
```bash
cd frontend
npm run dev
```
Open **http://localhost:3000**

---

## API Contract for Frontend Teammates

| Method & Path | Purpose |
| :--- | :--- |
| `GET /api/health` | Check active providers (Keenable, Verda, Anthropic, CREEM, Boat) |
| `POST /api/research/start` | Launch async 6-phase deep research job (`website_url`, `channels`, `modules`) → returns `job_id` |
| `GET /api/research/{job_id}/stream` | Server-Sent Events (SSE) live progress stream (`progress`, `completed`, `failed`) |
| `GET /api/research/{job_id}` | Poll job status + paywall-gated `FullAuditReport` (Card #1 unlocked; Cards #2–#5 stripped server-side until paid) |
| `POST /api/creem/checkout` | Create real CREEM hosted checkout (`one_time_audit` €29 or `realtime_tracking` €49/mo) |
| `POST /api/creem/webhook` | Receive signed CREEM `checkout.completed` / `subscription.active` webhooks to unlock server-side |
| `POST /api/research/{job_id}/unlock` | Unlock report on return from CREEM `success_url` (+ activate Boat.dev monitor if subscription) |
| `POST /api/research/{job_id}/ask` | MeMo 3-turn Detective-Witness Q&A over the compiled Company Brain (Verda / Claude; HTTP 402 if locked) |
| `GET /api/monitor/{job_id}` | Retrieve Boat.dev persistent Ubuntu VM watcher blueprint & CLI commands |

## Credits & Open-Source Libraries
- **FastAPI**, **Pydantic**, **httpx**, **BeautifulSoup4**, **sse-starlette** (Python MIT/BSD/Apache-2.0)
- **Keenable SDK** (`keenable`), **OpenAI Python SDK** (for Verda Inference API), **Anthropic SDK**
- **React**, **Vite**, **Tailwind CSS**, **Lucide Icons** (MIT/ISC)
- Inspired by **MeMo: Memory as a Model** (`arXiv:2605.15156`) for 3-turn Detective-Witness interrogation over the compiled SMB dossier.
