> **Emīls's view, not a team decision.** From an AI-assisted overnight research run (3 Dec 00:55–07:45). Words like "pick", "call" or "recommendation" are proposals. See [docs/ideas/README.md](/docs/ideas/README.md).

# CREEM test-mode smoke test (live calls, 3 Dec 2026)

Base `https://test-api.creem.io`, header `x-api-key` (our `creem_test_` key from secrets/.env, never printed). Test mode only, no live API calls.
Script + redacted log: `/private/tmp/claude-501/-Users-shmits-Desktop-arctic-express-hackathon/1f24db5e-5bb6-4a9a-b6ed-3c6e6c116673/scratchpad/tests/` (`c.py`, `log.txt`; scratch, may vanish).
Store `sto_18jSolu2UWTiDNRUJdGQOH` (was empty before the test). All objects prefixed `smoketest-`.

## Bottom line
| Area | Headless? | Verdict |
|---|---|---|
| Auth + list | yes | works |
| Products (one-time, customerCredits feature, upsert, dry_run) | yes | works |
| Checkout session -> `checkout_url` | yes | works (paying it = browser, not tested) |
| Customer create | yes | **works via `POST /v1/customers`, no checkout needed** |
| Credits account, credit, debit, idempotency, 422, balance | yes | works, race-safe in a 10-parallel test |
| Meters + event ingest (idempotent by `event_id`) | yes | works |
| Discount code + checkout with discount | yes | works |
| Keyless `POST /v1/sandboxes` | not run | held: it creates a store + new API key (= creating an access key/identity, needs the user's OK). Endpoint exists (OPTIONS 204, GET 404) |

## Calls (status, latency)
| # | Call | Status | ms | Result |
|---|---|---|---|---|
| 1 | `GET /v1/products/search?page_number=1&page_size=5` | 200 | 259 | `{items:[],pagination:{...}}` |
| 2a | `POST /v1/products` one-time (`price:500,currency:EUR,billing_type:onetime,external_id`) | 200 | 733 | `prod_7awQuI62av9fFPSy7AY0m7`, `write_result.result:"created"`, `tax_category:"saas"`, `tax_mode:"inclusive"` |
| 2b | `POST /v1/products` + `features:[{type:"customerCredits",description,customer_credits:{amount:"500",unit_label,bucket_name:"default"}}]` | 200 | 791 | `prod_6gFQx1OCLx5oVCq5Tfl06E`; echoes `requires_moderation:false,resets_each_period:false` |
| 2c | same one-time body again (same `external_id`) | 200 | 224 | same id, `write_result.result:"unchanged"` (upsert works) |
| 2d | `POST /v1/products?dry_run=true` | 200 | 229 | `write_result:{result:"created",dry_run:true}`, returns a fake id, nothing persisted (search total stays 2) |
| 3a | `POST /v1/checkouts {product_id,success_url,request_id,metadata}` | 200 | 231 | `ch_5GxHjEc0HbYsJHJGvLBroZ`, `status:"pending"`, `checkout_url:"https://creem.io/test/checkout/{prod}/{ch}"`, `mode:"test"` (not opened) |
| 3b | `GET /v1/checkouts?checkout_id=ch_...` | 200 | 178 | `status:"pending"`, metadata echoed |
| 4a | `POST /v1/customers {email,name,external_id}` | 200 | 164 | `cust_GwewJNGwfjfhiVtsHqKf2` |
| 4b | `POST /v1/customer-credits/accounts {customer_id,name,unit_label}` | 201 | 236 | `cca_3Cw0ABUEqm0NWcoAzsWcFE`, `status:"active"` |
| 4c | `POST .../accounts/{id}/credit {amount:"100",reference,idempotency_key}` | 201 | 325 | `cct_...`, entry `side:"credit"` |
| 4d | `POST .../debit {amount:"30",reference:"smoketest-req-42",idempotency_key:"smoketest-req-42"}` | 201 | 327 | `cct_7mrSz...` |
| 4e | same debit, same key | 201 | 227 | **same `cct_7mrSz...` returned, no double debit** |
| 4f | `GET .../balance` | 200 | 191 | `{"balance":"70"}` (string) |
| 4g | debit 1000 > balance | 422 | 321 | `error.code:"insufficient_balance"`, message "current 70, requested debit 1000"; balance stays 70 |
| 4h | same key, different amount (5) | 409 | 269 | `idempotency_key_mismatch` |
| 4i | 10 parallel debits of 10 (distinct keys) on balance 70 | 7x201, 3x422 | 298-430 | balance hit 0 exactly, no overdraft |
| 4j | 5 parallel credits, same key | 5x201 | 230-261 | all return one `cct_`, balance +10 once |
| 4k | create 2nd account with same name for customer | 409 | 142 | `account_name_conflict` (names case-insensitive) |
| 4l | `GET /v1/customer-credits/accounts?customer_id=` / `.../entries` | 200 | 140-187 | list works |
| 5a | `POST /v1/meters {name,event_name,aggregation:"sum",aggregation_property,unit_label,external_id}` | 201 | 210 | `mtr_7iFeXkIGZlQGcHxvtG5Wr0`, `filter:{conjunction:"and",clauses:[]}` |
| 5b | `POST /v1/events/ingest {events:[{name,customer_id,event_id,properties:{tokens:1250}}]}` | 202 | 277 | `{accepted:1,event_ids:[...]}` |
| 5c | same event again | 202 | 277 | same reply; still 1 event stored |
| 5d | same `event_id`, tokens 9999 | 202 | 197 | silently ignored, stored value stays 1250 |
| 5e | `GET /v1/meters/{id}/consumed?customer_id=` | 200 | 167 | `units:"1250"`, period = UTC calendar month |
| 5f | `GET /v1/events?customer_id=` | 200 | 150 | 1 event, `matched_meters:[mtr_...]` |
| 6a | `POST /v1/discounts {name,code:"SMOKE20",type:"percentage",percentage:20,duration:"once",applies_to_products:[...],external_id,max_redemptions:5}` | 200 | 745 | `dis_53MuI0zay9L2I8itJNnV2S`, `redeem_count:0` |
| 6b | `POST /v1/checkouts` + `discount_code:"SMOKE20"`, `customer:{id:"cust_..."}` | 200 | 552 | `checkout_url` returned (discount not visible in response) |
| 7 | `GET` / `OPTIONS /v1/sandboxes`, no key | 404 / 204 | 97 / 89 | POST not sent (see bottom line) |

Latency: reads 90-260 ms, writes 160-800 ms (product/discount creates slowest ~750 ms). No 429 seen at 10 parallel.

## Surprises / gotchas
1. **Two error shapes.** Credits API: `{"error":{type,code,message,param,request_id}}`. Products/meters: NestJS style `{trace_id,status,error,message[],timestamp}`. Handle both.
2. **`description` is required on products** (dry_run without it -> 400 "description must be a string"); not marked required in our notes.
3. Product creates return **200**, credits/meters return **201**, ingest **202**.
4. Meters consumed query param is **`customer_id`**, not `customer` (400 otherwise; 01-creem had `?customer=`).
5. Duplicate `event_id` with different properties is accepted with 202 and **silently dropped**: no dedupe signal, first value wins.
6. Credit amounts and balances are **strings** (`"70"`).
7. `dry_run=true` returns a real-looking `prod_` id that does not exist. Do not store it.
8. Credit account names must be unique per customer (409 `account_name_conflict`): use it as a natural "one wallet per customer" guard.
9. Checkout response does not echo `discount_code` or customer; check via `GET /v1/checkouts` after payment.

## Not verified (needs a browser-paid checkout)
- Paying `checkout_url` (test card 4111...), `checkout.completed` webhook, `status:"completed"`.
- Whether the customerCredits product auto-creates/funds an account on payment, and `credits.granted` in test mode.
- Meter settlement into credits (needs paid recurring subscription with `usage_prices`).
- Card-on-file `POST /v1/customers/{id}/charge` (needs support enablement + prior card checkout).

## What this means
The "agent sells to agents" core loop (customer -> wallet -> credit -> per-request debit with `idempotency_key` = request id -> 422 -> our HTTP 402) is **fully headless and proven** on test mode, including concurrency. A customer does **not** need a paid checkout to exist. Only "real money in" needs one browser checkout.

## Cleanup
Left in the test store: 2 products, 1 customer, 1 credit account (balance 10), 1 meter + 1 event, 1 discount `SMOKE20`, 2 pending checkouts. All `smoketest-`; harmless in test mode, archive later if they clutter the demo.
