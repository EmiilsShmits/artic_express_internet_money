> **Emīls's view, not a team decision.** From an AI-assisted overnight research run (3 Dec 00:55–07:45). Words like "pick", "call" or "recommendation" are proposals. See [docs/archive/README.md](/docs/archive/README.md).

# CREEM machine-buyer and headless test-checkout flow (read-only research, 3 Dec 2026)

Sources: docs.creem.io llms-full.txt (1.19 MB, pulled 3 Dec), creem.io/SKILL.md v0.3.0, creem.io/marketplace/SKILL.md, creem.io/agentic-payment-terms, docs pages cited inline. No keys, no API calls to Creem. Unproven = marked (?).
Changelog (creem.featurebase.app/changelog) is JS-rendered; fetch returned nothing. Docs pages carry the 2026-11 changes instead.

## 0. Bottom line
| Question | Answer |
|---|---|
| Is there a "pay"/"simulate payment" call for a test checkout? | **No.** Not in REST, CLI (full command table checked), SDK or MCP. Only route: open `checkout_url` in a browser and pay with 4111 1111 1111 1111. Docs never mention headless automation, bot blocking or CAPTCHA on the hosted page (silence, not a guarantee) |
| Is there any API that charges without the hosted page? | **Yes, but only after a first browser checkout:** `POST /v1/customers/{id}/charge` (card-on-file). Needs per-store enablement by Creem support, so likely not on a fresh sandbox (?) |
| Can a product auto-grant credits on checkout? | **Yes, no webhook code needed.** Product `features:[{type:"customerCredits",...}]`. Do NOT also credit in a webhook (double credit) |
| Meter events in sandbox | Settle as **credit debits** (prepaid usage price on a paid subscription), not invoices. Postpaid (bill at renewal) is off by default, needs support. Sandbox behaviour not separately documented, "every test mode endpoint works" |
| Agentic Marketplace / agent-pays in sandbox | **Not documented as test-capable.** All marketplace URLs are `api.creem.io` (live); listing needs invite + Creem review. Treat as narrative only |

## 1. (a) Completing a test payment headless
### What exists
| Route | Detail | Source |
|---|---|---|
| Browser + test card | `4111 1111 1111 1111` ok, `4507 9900 0000 0028` declined, `...0010` insufficient funds, `...0044` bad CVC; any future expiry/CVV/billing | https://docs.creem.io/getting-started/test-mode |
| Embedded checkout | Modal/iframe on our own site with `onComplete` callback. Still a browser, but it is our page, so Playwright can drive it | https://docs.creem.io/features/checkout/embedded-checkout |
| Dashboard "Send test event" | Webhook settings, delivers a sample `checkout.completed` (with populated `license_keys`) to our endpoint. Tests the handler, creates no order/customer/card. Dashboard only (needs claimed store) | llms-full.txt, license section |
| `creem listen --forward-to URL` | Streams real store webhooks to localhost with real signature. Does not create events | https://docs.creem.io/code/cli |
| Free product (price 0) | One-time product with `price: 0` still goes through a checkout session but "no payment is collected", saves no card. Possibly the cheapest browser path (no card typing) (?) | https://docs.creem.io/features/one-time-payment |
| Card-on-file charge | See (c). Headless, but needs one prior browser payment | https://docs.creem.io/api-reference/charge-customer |

### What does not exist
- CLI `creem checkouts` has only `create` and `get` (`--product --units --custom-price --discount --customer-email --success-url --metadata`). `creem transactions` has only `get/list/refund`. No pay/confirm/simulate/fixture verbs.
- Checkout `custom_price` is a price override (100..99999999, one-time only), not a payment shortcut.
- Poll with `GET /v1/checkouts?checkout_id=` or `creem checkouts get <id>` for status `completed`.

### Recommended headless harness (for Pricing Lab)
1. `POST /v1/checkouts` with `request_id`, `metadata`, `customer.email`.
2. Playwright (headless Chromium) opens `checkout_url`, fills email, card 4111..., any expiry/CVC, submits.
3. Assert via `GET /v1/checkouts?checkout_id=` + `checkout.completed` webhook (via `creem listen`). Do not scrape the DOM for success.
4. Risks (?): unknown anti-bot on test checkout, Apple/Google Pay iframes, Stripe-style card iframes need frame locators. Must be tried live in the first hour. Fallback: the person at the keyboard pays once; everything after is API (credits/meters/charge).
- Sandbox caveat: unclaimed store sends no buyer emails (https://docs.creem.io/ai/for-agents/sandbox), so do not wait for receipts.
- Docs explicitly say agent can run "test payments" itself ("create the store, build the integration and run test payments yourself"): https://docs.creem.io/ai/for-agents/sandbox. No recipe given for how, which implies the browser flow.

## 2. (b) Product that auto-credits on checkout
Verbatim shapes from https://docs.creem.io/features/usage-based-billing (Step 5) and https://docs.creem.io/merchant-of-record/account-reviews/gen-ai-technical-integration-guide.

One-time credit pack (creates a bucket-funding grant when paid):
```json
POST /v1/products
{ "name": "500 image credits", "description": "Top up", "price": 500, "currency": "EUR",
  "billing_type": "onetime",
  "features": [ { "type": "customerCredits", "description": "500 image credits",
    "customer_credits": { "amount": "500", "unit_label": "images", "bucket_name": "images" } } ] }
```
- `amount` is a **string**. When settling usage through Creem, the bucket holds minor units of product currency (EUR 10 pack = `"1000"`). For self-debited credits, units are whatever you choose.
- `bucket_name` selects the wallet (`"default"` = shared wallet). Point it at the same bucket a usage price debits.
- Subscription plans: same feature on a `recurring` product grants credits on every paid renewal. Add `"resets_each_period": true` to expire unused credits. `"requires_moderation": true` makes them AI-generation credits (spend needs a Moderation API id on debit, avoid unless needed).
- Buyer-to-wallet link: create checkout with `"customer": {"id": "cust_..."}` so credits land on that customer (gen-AI guide Step 4). With only an email, Creem creates/matches the customer by email.
- After payment: webhook `credits.granted`. Guide warning: "Don't also add credits from `checkout.completed`" (double credit). Manual alternative: `POST /v1/customer-credits/accounts/{id}/credit {"amount":"500","reference":"order_1","idempotency_key":"order_1"}` in a webhook handler (https://docs.creem.io/features/customer-credits/introduction). Pick one path per product.
- Account auto-creation on purchase: not stated. Safe path: `POST /v1/customer-credits/accounts {"customer_id","name","unit_label"}` first (optional `initial_balance`), then checkout with that `customer.id` (?).
- Debit: `POST .../accounts/{id}/debit {"amount":"1","reference":"req_42","idempotency_key":"req_42"}`. Over-balance returns `422 insufficient_balance` (this is our HTTP 402 hook). `customer_credits.exhausted` fires only for Creem-settled usage, not for manual debits (https://docs.creem.io/code/webhooks).
- Dashboard shows "Delivery > wallet credits" for the same thing.

## 3. (c) Returning machine buyer, top-up without a new checkout
Three mechanisms, all need a prior browser checkout that saved a card.

### 3a. Card-on-file charge (we trigger)
Docs: https://docs.creem.io/features/card-on-file-charges, https://docs.creem.io/api-reference/charge-customer
```
POST https://api.creem.io/v1/customers/{customer_id}/charge   (test base: test-api.creem.io (?))
Headers: x-api-key, Idempotency-Key (REQUIRED)
{ "product_id":"prod_topups", "currency":"USD", "amount":2000,
  "credits": { "amount":"2000", "account_id":"cca_..." } }   // credits.account_id optional
```
- `amount` before tax, min 100, max 99999999 minor units. `credits` required when `amount` differs from product price.
- Results: `201 charged`, `402 declined|expired` (`decline_category`), `202 reserved|charging|needs_attention` (settles by webhook, poll `GET /v1/saved-card-charges/{id}`).
- Preconditions (all of them): store enabled by support@creem.io ("available on request"); product is **one-time**, fixed price, `top_ups_enabled: true`; customer paid for that product via a Creem checkout **with a card**; cards from subscription checkouts cannot be charged yet. One card per customer per store (newer replaces older).
- Scoped key scopes: `saved-card-charges:write` / `:read`. Errors: `403 saved_card_charges_unavailable`, `422 reattempt_limit`, `card_do_not_retry`, `consent_revoked`, `409 idempotency_key_reused`.
- Webhooks: `checkout.completed`, `credits.granted`, `saved_card_charge.failed`, `saved_card_consent.revoked`.
- Limits per charge / per customer-month / per store-24h: undisclosed, ask support.

### 3b. Auto top-up on threshold (Creem triggers, dashboard-config)
https://docs.creem.io/features/customer-credits/auto-refill (section "Auto top-ups"): on the credits delivery, enable **Enable auto top ups**, set "Auto top up when credits go below" and "Top up to this many credits". Creem charges the saved card when a debit crosses it. One top-up per drop, no retry after a decline. Same enablement prerequisites as 3a. Dashboard fields only; no API field names published (?).

### 3c. Auto-refill for prepaid usage (Creem-settled meters)
Same page, "Automatic refill for prepaid usage". Per customer+bucket consent object: `top-up product` (required), `enabled` (default off), `threshold` (0), `max refills per day` (1), `cooldown` minutes (0), `monthly cap` minor units pre-tax (0 = none). Webhooks `customer_credits.exhausted`, `credits.auto_recharged`, `credits.granted`.
**Blocker:** "The switch for customers to opt in from the hosted customer portal is not available yet... contact support@creem.io." There is no documented API to set consent. So 3c is not self-serve today.

### Verdict
For a returning machine buyer in a 1-day build: do **3a if support enables it for our store at the 10:30 workshop** (ask by name: "enable card-on-file charges on our test store"). Otherwise, "top up" = new checkout link per pack, or credit manually and mark as test.

## 4. (d) Meter events in sandbox
https://docs.creem.io/features/usage-based-billing
- Ingest `POST /v1/events/ingest` (<=100 events, 202). Fields: `name`, exactly one of `customer_id` | `external_customer_id`, `event_id` (idempotency, unique per store; omitted = new id each request, a retry double counts), `timestamp`, `properties` (<=50 keys). Warnings: `no_matching_meter`, `meter_archived`, `timestamp_outside_late_window`.
- Verify without billing: `POST /v1/events/preview`, `GET /v1/events`, `GET /v1/meters/{id}/consumed?customer=`.
- **Billing is credit-based, not invoice-based.** Product `usage_prices[]`: `{"meter_id","unit_price" (minor units per single unit, fractional ok),"free_allowance","settlement_mode":"prepaid","target_account":"shared"|"per_unit","cap"}`. Creem recomputes the month's running total on each change and debits the difference; webhook `credits.consumed` with `balance_after_minor_units`.
- Preconditions: recurring product only (price must be > 0, a base price is required, "Creem refuses a subscription at price 0"), customer needs a **live subscription** (needs a browser checkout); packs-only customers must be debited by us via the credits API. Windows are UTC calendar months. Paused subscriptions not settled. Month-end usage without a later event stays uncollected.
- Postpaid (usage billed at renewal): exists, "off by default", needs support (https://docs.creem.io/getting-started/migrate/polar, via llms-full.txt).
- Sandbox: no doc says sandbox differs, and `creem_test_` keys have the "every test mode endpoint" statement. Whether a sandbox subscription settles instantly = must test live. Recommendation: for the demo, debit credits ourselves per request with `idempotency_key` = request id (proven, instant, race-safe), and use meters only as a parallel analytics/outcome counter.

## 5. (e) Exact request bodies
### POST /v1/licenses/activate (https://docs.creem.io/api-reference/endpoint/activate-license)
```json
{ "key": "ABC123-XYZ456-XYZ456-XYZ456", "instance_name": "agent-1" }
```
Both required. Response `LicenseEntity`: `id, mode, object, product_id, status (inactive|active|expired|disabled), key, activation, activation_limit (nullable), expires_at (nullable), created_at, instance{id,name,status active|deactivated,created_at}`. Validate/deactivate: CLI `licenses validate --key --instance-id`, `deactivate --key --instance-id`. Key is delivered in `checkout.completed.license_keys[]` (one per license feature x units) and `GET /v1/checkouts`. Add-on: product `features:[{type:"licenseKey"}]`.

### POST /v1/splits (https://docs.creem.io/api-reference/endpoint/create-split, https://docs.creem.io/features/split-payments)
```json
{ "description": "Co-founder revenue share",
  "type": "store",                     // "store" | "product"
  "type_reference": "store_YOUR_STORE_ID",   // store id, or product id when type=product
  "recipients": [ { "recipient_type": "store", "recipient_reference": "store_PARTNER_STORE_ID", "amount": 25 } ] }
```
Required: `type, type_reference, recipients`. Recipient required: `recipient_type` (`store`|`email`), `recipient_reference` (store id or email), `amount` (percentage 1..100, sum <= 100, 1..10 recipients). Email invitee makes the split start disabled until accepted. Store recipients must be real onboarded stores, so a 2nd sandbox store id may not qualify (?). Also `GET /v1/splits`, `GET|DELETE /v1/splits/{id}`; CLI `creem splits create --type --type-reference --recipient '{json}'`. (Earlier note had `share`: wrong, the field is `amount`.)

### POST /v1/discounts (https://docs.creem.io/api-reference/endpoint/create-discount-code)
```json
{ "name": "Launch Week Special", "code": "LAUNCH50", "type": "percentage", "percentage": 50,
  "duration": "once", "applies_to_products": ["prod_..."], "expiry_date": "2026-12-31T23:59:59Z", "max_redemptions": 100 }
```
Required: `name`, `type` (`percentage`|`fixed`), `duration` (`forever`|`once`|`repeating`), and at least one product in `applies_to_products` (<=100) **or** `applies_to_product_external_ids`. Fixed type: `amount` (cents) + `currency`. Repeating: `duration_in_months` (subscriptions only). Optional: `code` (auto-generated if empty, max 14 chars (?)), `external_id`, `expiry_date`, `max_redemptions`. `If-None-Match: *` for create-only (412 if exists), `?dry_run=true`. After first redemption, type/amount/percentage/currency/duration are locked (`409 discount_redeemed`); duplicate code `409 discount_code_taken`. Apply at checkout with `discount_code` (CLI `--discount`). (Earlier note omitted `applies_to_products`: it is required.)

## 6. (f) "Agentic Payment Terms" and the marketplace
### What the terms are
Official text: https://creem.io/agentic-payment-terms (effective 17 Nov 2026, Creem legal). paymentpick.com only mirrors the date. It is **a buyer-side consent agreement**, not a protocol or API:
- Applies when a **buyer** purchases a product "using Your agent". Buyer ticks the "Agentic Payments Confirmation" at checkout, which sets per-purchase limits and whether all payments go through the agent (s.2.1).
- Grants Creem/merchant authorisation for payments executed by the buyer's agent, indefinite consent for future merchant-initiated payments executed by that agent (s.2.4). Buyer is solely liable for agent actions (s.3.1). Terminates when buyer closes account or withdraws authorisation (s.4.1).
- Practical meaning: it is the legal wrapper for "human pays once, ticks the box, then the agent buys alone within caps". Merchant of record stays Creem.

### How the agent purchase actually works (https://creem.io/marketplace/SKILL.md, https://docs.creem.io/features/agentic-marketplace)
| Step | Call | Notes |
|---|---|---|
| Search (no key) | `GET https://api.creem.io/v1/marketplace/listings?q=&category=&priceMax=&billing=&deliveryType=&seller=&limit=` | Public. Categories apis/data/sdks_and_tools/ui_kits/templates/credits |
| Terms link | `GET /v1/marketplace/agentic-terms` -> `{url}` | |
| Checkout link | `POST /v1/marketplace/listings/{id}/checkout` body `{"agentReference":"run 42","agentSetup":{"agentName":"Research bot","perPurchaseCapMinor":2000,"dailyCapMinor":5000,"monthlyCapMinor":10000,"capCurrency":"USD"}}` -> `{checkoutId, checkoutUrl, claimToken, listing}` | Caps ordered per-purchase <= day <= month, under a Creem ceiling. `agentSetup` only on one-time listings |
| Human pays | Owner opens `checkoutUrl`, types own email, edits caps, ticks terms, pays by card | **A human with a real card on live Creem.** "You never pay" |
| Claim goods | `POST /v1/marketplace/orders/claim {"token":"<claimToken>"}` -> `pending`/`unlocked` + goods + `agentInstructions`; first claim also returns agent key `creem_agent_...` once | |
| Agent buys alone | `POST /v1/marketplace/buy`, `Authorization: Bearer creem_agent_...`, `{"listingId","idempotencyKey","initiatedBy":"owner"|"agent"}` -> state `charged|refused|approval_pending|declined|needs_attention|...` | One-time products only; refusal codes `over_purchase_cap`, `over_daily_cap`, `over_monthly_cap`, `tax_quote_unavailable`, `charge_unavailable`, ... Approve-each mode polls `GET /v1/marketplace/purchases/{id}` |
| Top-up | Second `buy` on a `seller_access` listing -> `top_up` on same `grantId` | Seller replies within 2 h or auto-refund |
| MCP | `https://marketplace-mcp.creem.io/mcp` (no auth): `search_listings, get_listing, get_agentic_terms, create_checkout_link, get_order_by_token, ack_order, buy_listing, get_purchase` | |

### Seller side (what we would build to "sell to agents")
- Opt-in per product in dashboard "Marketplace", plus card text, category, review, and invite from support@creem.io ("open to sellers by invitation"; store must pass account review, "Creem has switched the Marketplace on for your store").
- Delivery by product add-on: `license_key` > `file` > `customer_credits` > else `seller_access` (webhook `marketplace.grant.requested`, actions `provision|top_up|revoke|revoke_credit`, 15 s reply `{"status":"ready","env":{"ACME_API_KEY":"..."},"key_hint","account_ref","entitlement"}`; test asks arrive with `object.test:true` during review; "Send test event" does not offer this event).
- Seller usage report: `POST /v1/marketplace/grants/{grantId}/usage {"balance":8200,"unit":"requests","resetsAt":null}`; late answer `POST /v1/marketplace/grants/{g}/operations/{o}/result` (scope `marketplace:write`).
- Do not put the customerCredits add-on on a `seller_access` product (the agent then gets credits, no key).

### Sandbox availability
- Every marketplace URL in both docs is `api.creem.io` (live). No `test-api` marketplace endpoint or test-mode statement anywhere. Buying needs a real card from a real human and a real approved listing. **Not usable in a sandbox, not self-serve in a day.** (?) Could be enabled by Creem on request: ask at the workshop.
- Reasonable hackathon interpretation: build our own mini "agent-pays" with the sandbox primitives (credits wallet + 402 + card-on-file charge/top-up), and describe Marketplace `seller_access` as the production path. Optionally write a `marketplace.grant.requested` handler (pure webhook, signature + `operationId` idempotency, testable offline with a signed fake body) to show readiness.

## 7. Proven vs must-test-live (feasibility round, first hour)
| Claim | Status | Evidence / test |
|---|---|---|
| Keyless sandbox creation returns key + store + claim token | Documented, exact shape | https://docs.creem.io/ai/for-agents/sandbox. Test: curl once, UA header set |
| Product upsert, checkout link, `GET /v1/checkouts` poll | Documented | Test: 5 minutes |
| API/CLI call that simulates or completes a test payment | **Does not exist** (CLI + OpenAPI checked) | n/a |
| Playwright can complete hosted test checkout with 4111... | **Must test live** | 15-30 min. Try plain Playwright first, then embedded checkout in our own page. Check bot protection, iframe card fields, email requirement |
| Webhook delivery + HMAC verify (`creem-signature`) | Documented | Use `creem listen`. Test: 10 min |
| Product with `customerCredits` feature auto-grants on checkout | Documented (gen-AI guide, usage-billing Step 5) | Must test: does the account get created automatically, does `credits.granted` fire in sandbox, is `bucket_name:"default"` a customer wallet |
| Manual credit/debit/balance with `idempotency_key`; `422 insufficient_balance` | Documented | Test: no browser needed (customer via `POST /v1/customers`, account via `/customer-credits/accounts`). Fully headless, **best proven core loop** |
| Race-safe concurrent debits | Claimed ("No race conditions to debug") | Must test with parallel debits using same/different keys |
| Card-on-file `POST /v1/customers/{id}/charge` in sandbox | Documented for prod, sandbox unknown, needs support enablement | Ask at 10:30 workshop; then 1 browser pay + 1 API charge |
| Auto top-up threshold (dashboard) | Documented, same gate | Same |
| Prepaid-usage auto-refill consent via API | **Not available** (portal switch "not available yet") | Ask support, else skip |
| Meters settle against credits in sandbox (needs paid subscription) | Documented generally, sandbox unproven | Needs 1 browser-paid recurring checkout, then ingest events, read `credits.consumed` |
| Meter events create invoices/charges | **No**: prepaid settlement only (postpaid off by default) | n/a |
| License activate/validate/deactivate | Documented, body above | Test via checkout of `licenseKey` product (needs browser pay) |
| Split creation with email recipient | Documented, starts disabled | Store-id recipient needs a second real store (?) |
| Discount create + apply at checkout (`discount_code`) | Documented | Test: no browser for create, browser for apply |
| Marketplace listing, `buy`, agent key in sandbox | **Not available** / unproven; invite-only, live API | Ask workshop; do not plan the demo on it |
| Agentic Payment Terms | Legal consent text, not an API | https://creem.io/agentic-payment-terms |

## 8. What this means for the ideas
| Idea | Impact |
|---|---|
| Agent sells to agents (credits wallet + 402) | **Core loop is provable headless today:** create customer + account, credit (simulating a pack purchase or `initial_balance`), debit per request with `idempotency_key`, 402 on `insufficient_balance`. Only the "buyer pays money" step needs one browser checkout (human or Playwright) or card-on-file if enabled. Honest demo line: first top-up via checkout link, later top-ups via card-on-file (if approved) |
| Pricing Lab ("run test checkouts to prove each tier") | Needs the Playwright harness. Make it a gated stretch: assert tier correctness via `POST /v1/catalog/validate`, `GET /v1/products/{id}`, `?dry_run=true` and `checkouts create` (session exists with right price) as the headless evidence, and treat a browser-paid checkout per tier as the optional proof. Keep a recorded fallback |
| Add payments to my repo | Unaffected (webhook + `creem listen` + one human/Playwright pay) |
| Marketplace-flavoured pitch | Cite the Agentic Payment Terms flow as the production path (human pays once, caps, agent key), implement the sandbox equivalent with credits + card-on-file |

## 9. Questions for the 10:30 CREEM workshop (sharper than 01-creem list)
1. Please enable card-on-file charges and `top_ups_enabled` on our sandbox store (storeId in `~/.creem/sandbox.json`): does `/v1/customers/{id}/charge` work on `test-api.creem.io`?
2. Does the hosted test checkout allow headless Chromium (any bot protection)? Is there a pre-filled test-card URL param or a "complete test payment" internal call?
3. Can the marketplace (`/v1/marketplace/*`, `creem_agent_` keys) run in test mode, and can Creem switch it on for a hackathon store?
4. Does a customerCredits product purchase auto-create the credit account in sandbox, and is `credits.granted` emitted there?
5. Can the auto-refill consent be set by API or by Creem staff for a test customer?
