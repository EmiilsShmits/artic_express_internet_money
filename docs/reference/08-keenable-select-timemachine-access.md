> **Reference notes.** From an AI-assisted research run on 3 Dec, before the idea was chosen. API facts marked as tested were tested live; re-check anything the demo depends on. Ideas named here are not what we are building: see [docs/SPEC.md](/docs/SPEC.md).

# 08 - Keenable SELECT + Time Machine: programmatic access (checked 3 Dec 2026)

Sources re-read live (max_age 0): docs.keenable.ai/select.md, api-reference/time-machine.md, guides/historical-research.md, changelog.md, pay-per-request.md, recipes/enrich-a-list-with-select.md, rate-limits.md, api-reference/openapi.json, llms.txt; iterate.inc resources tab; artifacts.keenable.ai/arctic.

## TL;DR
| Item | Verdict |
|---|---|
| SELECT with API key | MCP only (Streamable HTTP, `X-API-Key`). Docs: "SELECT has no REST endpoint that takes an API key." No new REST/async endpoint (openapi.json confirmed: only `POST /v1/x402/select`). |
| SELECT REST route | x402 only: `POST https://api.keenable.ai/v1/x402/select`, $0.10 USDC on Base, no account, API key ignored. Or ZeroClick prepaid (min $0.50). Needs a funded wallet - not covered by ARCTIC27. |
| Time Machine | REST, curl-style, `X-API-Key`, per-org Early Access flag. No SDK/CLI/MCP. Email support@keenable.ai with the `request_id` from the 403, or ask Keenable contact (George). |
| ARCTIC27 credits on SELECT / TM | NOT documented. TM bills own SKUs from org balance ($4/1k), so credits very likely cover TM (402 `Insufficient credits` is the only failure mode documented). SELECT "charged to the organization of the account you connect" ($0.10), balance use not stated explicitly. Verify with `GET /v1/billing` before/after one query. |
| Keenable's 3 ideas | Still NOT published (iterate resources tab, artifacts.keenable.ai/arctic, docs). Ask at workshop / George. |

## (a) Backend call to select.keenable.ai/mcp (Node, official recipe)
Source: https://docs.keenable.ai/recipes/enrich-a-list-with-select.md
```ts
// npm i @modelcontextprotocol/sdk
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
const transport = new StreamableHTTPClientTransport(new URL("https://select.keenable.ai/mcp"),
  { requestInit: { headers: { "X-API-Key": process.env.KEENABLE_API_KEY ?? "" } } });
const client = new Client({ name: "app", version: "1.0.0" });
await client.connect(transport);
// default request timeout is too short: query takes seconds to minutes
const r = await client.callTool({ name: "select", arguments: { query } }, undefined, { timeout: 600_000 });
// r.content = [{type:"text", text:"<table>... + trailing line naming result set id>"}]
await client.close();
```
- Headers: `X-API-Key: keen_...` (or `Authorization: Bearer keen_...` if client only offers that). Standard MCP also sends `Accept: application/json, text/event-stream`, `Content-Type: application/json`, then `Mcp-Session-Id` after `initialize` (use the SDK; raw JSON-RPC needs initialize -> notifications/initialized -> tools/call).
- Minimal raw payload after initialize: `{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"select","arguments":{"query":"SELECT title, url FROM WEB_SEARCH('x') LIMIT 5","show_preview":false}}}` (shape from MCP spec; not shown verbatim in Keenable docs).
- Python: official `mcp` SDK `streamablehttp_client(url, headers={"X-API-Key":...})` (not in Keenable docs; standard SDK).
- Tools: `select(query, show_preview)`, `generate_html_report`, `revoke_html_report`. `webql.keenable.ai/mcp` is the old alias (no redirect).
- Paging: no page cursor. Tables > ~50,000 chars return only a few sample rows (strings clipped); full table stays under the **result set id**, query it with `SELECT ... FROM <result_set_id>` (returns in seconds, no new searches/fetches). Result sets kept 30 days. The result text ends with a line naming the result set id (parse it).
- Server rejects queries that select the whole `content` column. Dialect: DuckDB; functions `WEB_SEARCH(q1,q2,..., published_after:='1d')`, `WEB_FETCH(url,...)`, `SEM_EXTRACT`, `SEM_EXTRACT_ALL`, `SEM_MATCH`, `SEM_SCORE`, `SEM_NORM`.
- Errors: 401 bad/missing credential; 403 allowlist (shouldn't happen in prod); 429 "too many queries running at once, across the cluster or on your account" (retry, `Retry-After` on x402 path); 503 credential check failed; failed queries never charged.

## (b) Published limits per SELECT query
| Item | Published |
|---|---|
| Latency | "seconds to minutes" per query; no numeric SLA. Follow-ups on stored result sets: seconds. |
| Client timeout | recipe uses 600 s; x402 payment window `maxTimeoutSeconds` = 1,200 for SELECT (300 for search/fetch). |
| Max pages/rows per query | NOT published. Showcase mentions 1,125 pages in one stored search. |
| Concurrency | Not numbered; 429 when too many running at once (per account and cluster). Plan 1-3 concurrent max, queue the rest. |
| Rate (x402) | 50 paid requests/s per wallet (not the binding constraint). |
| Reports | `generate_html_report` takes minutes; build from aggregated result sets, not raw hundreds of rows, or client cancels. |
| Accuracy | Extraction not fact-checked; cross-check prices across pages. |

Design implication: never call SELECT in the request path of the demo. Pre-run, store result_set_id, render from cached rows; use `search_web_pages`/`fetch_page_content` (sub-second) for live interactions.

## (c) Credits and Early Access
- ARCTIC27: $300 = 75k calls, redeem at app.keenable.ai -> Billing -> Promo code, until 6 Dec 23:59 Helsinki; winner +$10,000. Page speaks only of "searches or page reads" at $4/1k. Contact george@keenable.ai (https://artifacts.keenable.ai/arctic/).
- Time Machine SKUs: `search.time_machine` $4/1k, `fetch.time_machine` $4/1k, `fetch.time_machine_versions` $0. 402 `Insufficient credits` if balance empty. 20 req/s own limit inside org limit; top-ups don't raise it.
- SELECT: $0.10/successful query -> $300 = 3,000 queries if balance applies. Unconfirmed. Test: `GET https://api.keenable.ai/v1/billing` (X-API-Key) before and after one cheap SELECT.
- Early Access request path (exact): every TM call returns `403 Feature not enabled` (code `time_machine_not_enabled`). Email **support@keenable.ai** with the `request_id` from that response, or "ask your Keenable contact" (George, george@keenable.ai). So: sign up, make key, fire one TM call to get a request_id, email immediately.
- Changelog: TM paths moved to `/v1/time-machine/*` 24 Nov, versions reworked 25 Nov (free during EA), exact dollar strings 26 Nov; SDKs 0.5.0 on 1 Dec have no TM methods. Old `/v1/time_machine/*` works until 1 Mar 2027 - use new paths.

## (d) Time Machine `versions` and coverage
- `POST /v1/time-machine/versions` needs the key AND the org flag (no keyless path). Body: `url` (req), `from`, `to`, `collapse` (none|hour|day|week|month|year), `limit` 1-1000 (default 100), `cursor`, `session_id`. Response: `versions[].acquired_at` newest first, `has_more`, `next_cursor`, `usage` ($0). Empty list (200) if never captured.
- So no way to probe coverage depth before enablement. Once enabled, versions is free: use `collapse:"month"` on target pages to measure depth in a minute.
- Docs say only: "How far back copies go depends on the page" (times 1970-01-01..now). NO statement on capture frequency or covered domains. Showcase pages (WeWork, subprocessors at https://artifacts.keenable.ai/subprocessors) are big/popular sites; WeWork example shows captures at irregular gaps of weeks (2019-08-23, 2019-09-20), i.e. not daily.
- `not_captured` is a normal result; `target_blocked` 403 on versions for some URLs; private URLs 403.
- Fetch: 1-10 URLs, returns `status` ok/not_captured/no_content/failed, never reads live. Search filters: `include_domains` (one domain), `published_after/before`, `max_results` 1-50; no `site`/`exclude_domains`.
- Risk for CREEM "Pricing Lab": small SaaS pricing pages may have 0-few captures. Mitigation: pick target set by probing versions first; keep a Wayback fallback.

## (e) Wayback Machine CDX fallback (keyless, documented)
Source: https://archive.org/developers/wayback-cdx-server.html
- Endpoint `http://web.archive.org/cdx/search/cdx`; params `url`, `from`, `to`, `output=json`, `fl`, `collapse=timestamp:6` (one per month), `filter=statuscode:200`, `limit`. Rate limits not documented (be polite; ~1 req/s per my experience, unverified).
- Example: `https://web.archive.org/cdx/search/cdx?url=creem.io/pricing&output=json&fl=timestamp,statuscode,digest&filter=statuscode:200&collapse=timestamp:6&from=2023`
- Then fetch snapshot: `https://web.archive.org/web/<timestamp>id_/<url>` (`id_` = raw original). Parse price with LLM or `SEM_EXTRACT`-style prompt. `digest` field dedupes unchanged captures. Note: JS-rendered pricing pages often snapshot empty.

## Keenable's 3 ideas
- iterate.inc/arctic-express-hackathon?tab=resources: only sponsors + prizes ($2k/$1.5k/$1k Anthropic credits; Boat $10k/5k/2.5k; Verda EUR10k pool). No ideas.
- artifacts.keenable.ai/arctic/: only the ARCTIC27 promo and George contact. No ideas.
- Not published as of this check. Ask at the workshop. Best-guess direction (from their own showcase): market mapping/enrichment via SELECT, price monitoring, Time Machine historical diffs.

## Recommended plan (hour 1)
1. Sign up, redeem ARCTIC27, create key (human). Fire one TM call, email support@keenable.ai + ping George with request_id.
2. 15-min spike: Node MCP client above, one `SELECT ... FROM WEB_SEARCH(...) LIMIT 5`; check `/v1/billing` delta to learn if credits pay for SELECT.
3. If credits don't cover SELECT: fund x402 wallet (a few $) or ZeroClick $0.50; or restrict SELECT to pre-run demo data and use search/fetch live.
4. Build with a cache table keyed by result_set_id; async job queue; show Time Machine as a bonus layer with Wayback CDX fallback.
