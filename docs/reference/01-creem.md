> **Reference notes.** From an AI-assisted research run on 3 Dec, before the idea was chosen. API facts marked as tested were tested live; re-check anything the demo depends on. Ideas named here are not what we are building: see [docs/SPEC.md](/docs/SPEC.md).

# CREEM deep-dive (read-only web research, 3 Dec 2026)

Sources: creem.io/SKILL.md (v0.3.0, fetched live 3 Dec), docs.creem.io, creem.featurebase.app/changelog, creem.io/blog/introducing-creem-2-0. No keys used, no API calls made.
Unverified items are marked (?).

## 0. TL;DR for the hackathon
- CREEM = Merchant of Record (Tallinn, Armitage Labs OU). Flat 3.9% + 40c per txn, 190+ countries tax handled, USD/EUR, payouts fiat + USDC. Seed EUR 5M on 17 Sep 2026 (EUR 7M total), Creem 2.0 launch same day.
- **Agent sandbox is real and keyless**: `POST https://test-api.creem.io/v1/sandboxes` (no key, no email) returns test store + `creem_test_` key + claim token. This is what the "no keys or dashboard" idea text means. 7-day expiry unless claimed at creem.io/claim.
- Whole product is agent-operable: REST (full OpenAPI), CLI `creem`, hosted MCP (`mcp.creem.io/mcp`, OAuth, 27 tools), npm `creem` package MCP (22+ tools, API key), SKILL.md for agents.
- Agent-pays-agent primitives exist: **meters + events ingest**, **customer credits ledger** (credit/debit/idempotency_key), **Agentic Marketplace** (agents buy credits/license keys/seller-issued API keys; invite-only).
- No x402 / stablecoin per-request support found from CREEM. Their answer is credits + marketplace + `seller_access` webhook. Payouts do support USDC.

## 1. Environments, auth, limits
| Item | Value |
|---|---|
| Prod base | `https://api.creem.io`, key prefix `creem_` |
| Test base | `https://test-api.creem.io`, key prefix `creem_test_` (separate data) |
| Auth | header `x-api-key: <key>` |
| Sandbox create | `POST https://test-api.creem.io/v1/sandboxes` no auth. Send a custom `User-Agent` (Python default UA gets 403). 429 -> honor `Retry-After`; 503 -> nothing created |
| Sandbox response | `{apiKey, storeId, claimToken, claimUrl:"https://creem.io/claim", expiresAt (+7d)}` |
| Sandbox caveats | No buyer emails (receipts/portal) until claimed; one sandbox per project, reuse while `expiresAt` future; claim needs category check; key keeps working after claim. Save response to `~/.creem/sandbox.json` chmod 600, never print |
| Rate limits (API) | Not published; "contact support", use backoff on 429 (https://docs.creem.io/skills/creem-api/REFERENCE) |
| Rate limits (hosted MCP) | 120 calls/min per connection (30 writes); 300/min per store (60 writes) |
| Prices | cents; currencies USD, EUR |
| Idempotency | `external_id` upserts on products/product-groups/discounts/meters; `Idempotency-Key` header (24h) on creates; `?dry_run=true` on product/discount writes; `If-None-Match: *` create-only; ETags on products/meters; credits writes need `idempotency_key` in body |
| Errors | `{trace_id,status,error,message[],timestamp}` |

### Test cards (https://docs.creem.io/getting-started/test-mode) - any future expiry, any CVV
| Card | Result |
|---|---|
| 4111 1111 1111 1111 | success |
| 4507 9900 0000 0028 | declined |
| 4507 9900 0000 0010 | insufficient funds |
| 4507 9900 0000 0044 | incorrect CVC |
Test checkout page also has one-click test cards (Oct changelog). Checkout payload shows `"mode":"sandbox"`.

## 2. Webhooks
- Header `creem-signature` = HMAC-SHA256 hex of raw body with webhook secret. Secret: `GET /v1/webhooks/{id}/secret`.
- SDK: `import { constructWebhookEventEntity, verifyWebhookSignature } from "creem/webhooks"`; Next.js: `Webhook({webhookSecret,onCheckoutCompleted,onGrantAccess,onRevokeAccess})` from `@creem_io/nextjs`.
- Events: `checkout.completed`, `subscription.{active,paid,trialing,canceled,scheduled_cancel,past_due,unpaid,expired,paused,update}`, `refund.created`, `dispute.created`, `credits.{granted,consumed,reversed,auto_recharged}`, `customer_credits.exhausted`, `marketplace.grant.requested`.
- Retries: non-200 -> 30s, 5m, 30m, 6h (5 attempts, <24h). Dedupe handlers (events can repeat).
- Local dev with no tunnel: `creem listen --forward-to http://localhost:3000/api/webhook` (Oct changelog). Manage endpoints via `POST /v1/webhooks` (empty `events` = all).

## 3. Full endpoint map (from SKILL.md)
| Resource | Endpoints |
|---|---|
| Sandboxes | `POST /v1/sandboxes` |
| Checkouts | `POST /v1/checkouts`, `GET /v1/checkouts?checkout_id=` |
| Products | `POST /v1/products` (upsert by `external_id`), `GET /v1/products/{id}`, `GET /v1/products/search`, `PATCH/DELETE /v1/products/{id}`, `GET /v1/products/{id}/prices` |
| Product groups | `/v1/product-groups` CRUD + `POST .../{id}/products` |
| Customers | `GET/POST/PATCH /v1/customers`, `GET /v1/customers/list`, `GET /v1/customers/{id}/{orders,subscriptions,licenses}`, `POST /v1/customers/billing` (portal) |
| Subscriptions | `GET /v1/subscriptions`, `GET .../search`, `POST /v1/subscriptions/{id}` (update seats), `.../cancel`, `.../pause`, `.../resume`, `.../upgrade` |
| Transactions / refunds | `GET /v1/transactions[/search]`, `POST /v1/refunds` (full refund by `transaction_id`) |
| Licenses | `POST /v1/licenses/{activate,validate,deactivate}`, `GET /v1/licenses/{id}/instances` |
| Discounts | `POST/GET/PATCH /v1/discounts`, `/search`, `DELETE /v1/discounts/{id}/delete` |
| Meters/usage | `POST/GET/PATCH /v1/meters`, `/preview`, `GET /v1/meters/{id}/consumed`, `POST /v1/events/ingest` (<=100 events), `POST /v1/events/preview`, `GET /v1/events` |
| Customer credits | `/v1/customer-credits/accounts` (+`/balance`,`/entries`,`/credit`,`/debit`,`/reverse`,`/freeze`,`/unfreeze`,`/close`), `/v1/customer-credits/transactions` (+reverse) |
| Catalog | `POST /v1/catalog/validate`, `GET /v1/catalog/revision` |
| Splits | `POST/GET /v1/splits`, `GET/DELETE /v1/splits/{id}` (body: `type` store\|product, `type_reference`, `recipients[]` 1-10, shares sum <=100; per-recipient field names (?)) |
| Affiliates | `GET /v1/affiliates[/{id}][/commissions]`, `POST/GET /v1/affiliates/invites` |
| Stats | `GET /v1/stats/summary` |
| Moderation | `POST /v1/moderation/prompt` (required for AI image/video generators) |
| Files | `POST /v1/files`, `POST /v1/files/{id}/confirm` |
| Marketplace | `POST /v1/marketplace/grants/{grantId}/operations/{operationId}/result` (scope `marketplace:write`) |
Storefront + short links + embeddable checkout + custom-domain checkout exist but are dashboard-driven (no API found (?)).
Referrals = affiliates (auto-enroll buyers as affiliates after purchase, Nov changelog).

## 4. SDKs / agent tooling
| Tool | Detail |
|---|---|
| `creem` (npm) TS SDK **2.0** | one request object per method; `new Creem({apiKey, serverIdx:1})` or `server:"test"` (SKILL.md says serverIdx 1=test, docs say server:"test"). Migration: github.com/armitage-labs/creem/blob/main/packages/sdk/MIGRATION.md. Node 20+ (22+ for CLI) |
| `creem_io` | wrapper, webhook verify + grant/revoke callbacks |
| `@creem_io/nextjs`, `@creem_io/better-auth`, `@creem_io/convex` | adapters |
| Python SDK | **not found** in docs; use REST (httpx/requests) (?) |
| CLI `creem` | `brew tap armitage-labs/creem && brew install creem` (Homebrew is broken on our Macs, see memory) or `npx`/npm (Node 22+). `creem login --api-key creem_test_..`, `creem products create ...`, `creem checkouts create`, `creem events ingest`, `creem listen`, `--json` output |
| Hosted MCP | `claude mcp add --transport http creem https://mcp.creem.io/mcp` then `/mcp` auth with a Creem account. One store, test or live. 27 tools (products, checkouts, discounts, customers, subscriptions, transactions, disputes, revenue, `switch_mode`...). Needs an account, so for hackathon prefer sandbox key + SDK/CLI |
| npm MCP | `claude mcp add creem -- npx -y --package creem -- mcp start --api-key creem_test_xxx --server test` (omit `--server test` -> hits prod -> 401). 22+ tools incl. discounts, licenses, meters (dev.to, Mar 2026) |
| SKILL.md / llms | https://creem.io/SKILL.md (v0.3.0), https://docs.creem.io/llms-full.txt, HEARTBEAT.md, MIGRATE-LEMONSQUEEZY.md. Tell our agent to read SKILL.md first |
| Community MCP | github.com/Selenium39/mcp-server-creem (unofficial; skip) |

## 5. "For agents" surface (key for judging)
1. **Agent sandbox** (above): agent creates its own store, hand-off via claim token.
2. **Agentic Marketplace** (https://docs.creem.io/features/agentic-marketplace): invite-only (email support@creem.io). Agents search listings by API/CLI, buy one-time products. Delivery types: `license_key`, `file`, `customer_credits`, `seller_access` (your system issues key via `marketplace.grant.requested` webhook; actions `provision`/`top_up`/`revoke`/`revoke_credit`; reply within 15s with `{status:"ready", env:{ACME_API_KEY:"..."}, key_hint, account_ref, entitlement}`). Owner sets spend limits; "agent pays" is "rolling out". Probably not usable in 1 day (needs approval), but a strong narrative to reference.
3. **Usage billing + credits**: meters (count/sum/avg/min/max/unique), free allowance + cap, prepaid wallets, auto-refill, `customer_credits.exhausted` webhook, double-entry ledger.
4. **AI generation credits** (Nov): credits spent with a Moderation API ID.
5. Moderation API for gen-AI sellers.
6. No x402 support from CREEM found. Industry context: x402 (Coinbase/Linux Foundation) + AWS AgentCore payments GA Aug 2026, AWS Marketplace x402 19 Nov 2026. A bridge "x402-style HTTP 402 challenge that settles into CREEM credits" would be novel and on-theme.

## 6. Recent timeline
| Date | Launch |
|---|---|
| 17 Sep 2026 | Creem 2.0 + EUR 5M seed (Inovo VC lead, Practica, Antler): custom-domain checkout, usage billing/credits, short links, agent control (API/CLI/MCP), affiliates+splits v2, embeddable checkout, Partner plan, mobile apps. Product Hunt Product of the Day |
| Oct 2026 | `creem listen`, one-click test cards, cart-recovery controls, Askel.ai acquisition (Joosep Koljalg = Head of Payments) |
| Nov 2026 | AI generation credits, Growth page, **Catalog as code** (`external_id` upserts, `dry_run`, `/v1/catalog/validate`), SDK 2.0, `credits.reversed`, iDEAL/GCash/DANA/AlipayHK, 55 new countries |
| ~12-29 Nov | docs: hosted MCP, **agent sandbox** (`/v1/sandboxes`), Agentic Marketplace, SKILL.md v0.3.0 |

## 7. What the CREEM team talks about (what impresses them)
- Vyacheslav Koliyanov (CTO, founding engineer, 15 yrs mobile/fintech backend; "a lot of my year went into billing and keeping Creem stable and reliable"): reliability + billing correctness, merchants with tiny teams needing payments fast. LinkedIn: linkedin.com/in/koliyanov-vyacheslav-99aa4b27
- His 2.0 post: "setting up billing should take a prompt, not a phd" and "building the infrastructure to standardize **outcome based billing** for the AI era".
- CEO Gabriel Ferraz (ex-Adyen): companies "look more like a code repository than an org chart"; small teams of humans + AI agents; "programmable money", revenue splits/coordination.
- Martins Jurkans (judge, "Head of Making It Work"/ops): real checkout flow working.
- No conference talks / interviews by Koliyanov found. Treat the above as the themes.
- **Impress by**: (a) agent self-provisions via `/v1/sandboxes` with zero human steps, then hands over claim link; (b) catalog-as-code idempotent (`external_id`, `dry_run`, `/v1/catalog/validate`); (c) correct idempotent webhook handler with signature verification and retry-safe logic; (d) credits ledger with `idempotency_key` on every debit, race-safe under concurrency; (e) a real test checkout completing end to end with test card in the demo; (f) outcome-based pricing (charge per verified result) using meters; (g) honest limits (sandbox is test-only, claim flow).

## 8. Ten fastest primitives (test base `https://test-api.creem.io`, header `x-api-key: $K`)
Setup: `K=$(jq -r .apiKey ~/.creem/sandbox.json)`

| # | Primitive | Endpoint | Minimal sketch |
|---|---|---|---|
| 1 | Self-provision sandbox | `POST /v1/sandboxes` | `curl -X POST .../v1/sandboxes -H "User-Agent: myagent/1.0" -o ~/.creem/sandbox.json` |
| 2 | Upsert product/tier (catalog as code) | `POST /v1/products` | `{"external_id":"pro-monthly","name":"Pro","price":1900,"currency":"USD","billing_type":"recurring","billing_period":"every-month"}`; add `?dry_run=true` to preview; also `POST /v1/catalog/validate` for the batch |
| 3 | Checkout link | `POST /v1/checkouts` | `{"product_id":"prod_..","success_url":"https://app/ok","metadata":{"userId":"u1"},"request_id":"r1"}` -> `checkout_url`. SDK `creem.checkouts.create({productId,successUrl,metadata})`. Optional `units`, `discount_code`, `trial_period_days`, `custom_price`? (field exists in schema) |
| 4 | Poll/verify checkout | `GET /v1/checkouts?checkout_id=` | status `completed`, includes order, subscription, `license_keys[]` |
| 5 | Webhook endpoint + verify | `POST /v1/webhooks`, `GET /v1/webhooks/{id}/secret` | `{"url":"https://x/api/webhook","events":[]}`; verify `HMAC_SHA256(secret, rawBody)` hex == `creem-signature` (timingSafeEqual); or `creem listen --forward-to` locally |
| 6 | Meter + usage ingest | `POST /v1/meters`, `POST /v1/events/ingest` | meter `{"name":"Tokens","event_name":"llm.completion","aggregation":"sum","aggregation_property":"tokens","unit_label":"tokens","external_id":"tokens"}`; ingest `{"events":[{"name":"llm.completion","customer_id":"cust_..","event_id":"req_8f2a","properties":{"tokens":1250}}]}` (idempotent by `event_id`, <=100/call) |
| 7 | Credit account + top-up | `POST /v1/customer-credits/accounts`, `.../accounts/{id}/credit` | `{"customer_id":"cust_..","name":"credits","unit_label":"credits"}` then `{"amount":"500","reference":"pack_1","idempotency_key":"pack_1"}` |
| 8 | Per-request debit + balance | `POST .../accounts/{id}/debit`, `GET .../accounts/{id}/balance` | `{"amount":"1","reference":"req_42","idempotency_key":"req_42"}`; 402 your own API when debit fails / `customer_credits.exhausted` |
| 9 | Discount code | `POST /v1/discounts` | `{"name":"Launch","code":"LAUNCH20","type":"percentage","percentage":20,"duration":"once","external_id":"launch20"}` (field names via CLI flags; confirm in OpenAPI (?)) |
| 10 | License key add-on + validate | product `features:[{type:"licenseKey"}]`; `POST /v1/licenses/activate` then `/validate` | `{"key":"XXXX-XXXX","instance_name":"agent-1"}` (body field names (?)); alt: revenue split `POST /v1/splits` `{"type":"store","type_reference":"sto_..","recipients":[{...,"share":..}]}` |
Bonus: `POST /v1/customers` `{"email":"a@b.c","external_id":"user_42"}` (need `customer_id` for events/credits); `POST /v1/refunds` `{"transaction_id":"txn_.."}`; `POST /v1/customers/billing` portal; `GET /v1/stats/summary`; `POST /v1/subscriptions/{id}/upgrade`.

## 9. Idea fit (judging: CREEM+Keenable integration = 20 pts)
| Idea | CREEM primitives | Verdict |
|---|---|---|
| Pricing Lab | #1, #2 (loop over tiers, `external_id`), #3, #5, test card 4111 | Fastest; hits sandbox + catalog-as-code. Needs headless browser or hosted checkout page to actually pay (or assert via sandbox; CLI has no "pay" call (?)) |
| "Add payments to my repo" | #1,#2,#3,#5 + `creem listen`; SKILL.md as spec | Strong narrative; PR + webhook test passing |
| Agent sells to agents | #6,#7,#8 + `customer_credits.exhausted` webhook; 402 on exhaustion | Most forward-looking; judge CTO cares about billing correctness. Idempotency key = request id |
Risks: Agentic Marketplace is invite-only; "agent pays" not live; sandbox emails disabled; no Python SDK found; Homebrew broken (use npx/curl).

## 10. Open questions to ask at 10:30 CREEM workshop
1. Exact request body for `/v1/splits` recipients and `/v1/licenses/activate`.
2. Can a test checkout be completed programmatically (headless) or only via browser with test card? Any "simulate payment" endpoint in sandbox?
3. Is the Agentic Marketplace sandbox-enabled for the hackathon (agent-pays)?
4. Do meters in a sandbox settle into credits automatically (unit_label = credit bucket) and bill a subscription's metered price?
5. Python SDK exists?
