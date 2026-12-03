> **Reference notes.** From an AI-assisted research run on 3 Dec, before the idea was chosen. API facts marked as tested were tested live; re-check anything the demo depends on. Ideas named here are not what we are building: see [docs/SPEC.md](/docs/SPEC.md).

# Keenable deep-dive (researched 3 Dec 2026, read-only, keyless Keenable tools)

## TL;DR
- **Arctic Express perk: promo `ARCTIC27` = $300 credits (75k calls), valid until 6 Dec 23:59 Helsinki; winning team gets +$10,000 Keenable credits.** Redeem: sign up at app.keenable.ai -> Billing -> Promo code. Source: https://artifacts.keenable.ai/arctic/ . Contact: George (email on that page).
- Keenable's own 3 hackathon ideas are NOT published anywhere I could find (not on iterate page, artifacts.keenable.ai/arctic, docs, HN, blog). Ask at the 11:30 workshop. Implied direction from their pages: market mapping, pricing monitoring, lead enrichment, deep research (SELECT), historical backtesting (Time Machine), monitors.
- **Time Machine is gated (Early Access, API key + org flag, no SDK/MCP/CLI).** Email support@keenable.ai or ask George at the event to enable it EARLY, or the CREEM "Pricing Lab" idea breaks. SELECT needs a free account (OAuth or API key via MCP), no REST endpoint with a key.
- Judge angle: Keenable must be load-bearing (SELECT + Time Machine + Monitors + x402 are what they push), not just "search_web_pages bolted on".

## Company / differentiation
| Fact | Source |
|---|---|
| Out of stealth 25 Aug 2026, $26M seed (Accel, Conviction); Keenable 1.0 released 12 Nov 2026 | https://techcrunch.com/2026/08/25/accel-backed-keenable-is-indexing-the-web-for-ai-agents , https://usecarly.com/blog/keenable |
| CEO Andrey Styskin (ex-Yandex search), chief scientist Matthias Petri (ex-Amazon AGI, Alexa web grounding) | same |
| Own crawled index, 100B+ docs (not a Google/Bing reseller) | techcrunch |
| p95 <250 ms (us-east), realtime avg 0.34 s/query, p50 <200 ms | https://news.ycombinator.com/item?id=49435555 , https://docs.keenable.ai/benchmarks.md |
| Artificial Analysis Search Index: pro 83 (tied 1st of 18), realtime 82; open benchmark NEEDLE (https://keenableai.github.io/needle) | benchmarks.md |
| Price $4/1k queries, up to 50 results for same price (Exa ~$7/1k + per-result fees; Parallel $5; Tavily ~$8 PAYG, now owned by Nebius) | HN thread, https://ai2.work/blog/keenable-raises-26m-to-build-a-web-search-index-for-ai-agents |
| Pitch: "kitchen sink query" problem. Search so cheap/fast agents ask 10 precise queries, not 1 giant one | https://keenable.ai/promo |
| Dynamic Snippets: returns only spans that answer the query (7 spans = 4.3% of a 22-page paper's tokens) | arctic credits page |
| Unique vs Tavily/Exa/Perplexity: Time Machine (point-in-time), SELECT (SQL over the web), Monitors, x402 pay-per-call, 100k free req/mo, keyless | usecarly.com, docs |
| Weak spot: young, fewer named customers; Web Query Language roadmap items; self-reported latency | usecarly, investment memo https://select.keenable.ai/r/keenable-investment-memo-agent-native-web-search-infrastructure/gnoGSgP1y9KUnhbnQ3odbA |

## Access, pricing, limits
| Mode | Cost | Limits |
|---|---|---|
| Keyless (`/v1/search/public`, `/v1/fetch/public`, MCP `https://api.keenable.ai/mcp`) | free | 10 rps + 1,000/hr per IP (shared per endpoint; I hit 429 with a parallel burst). Raw HTTP needs header `X-Keenable-Title: <app name>`. Keyless fetch = 10 URLs/call. SDKs keyless by default |
| API key (`X-API-Key: keen_...`, env `KEENABLE_API_KEY`) | 100k free req/mo, then $4/1k (1 credit = $0.004) | 10 rps per org (25 after $1k top-ups), no hourly cap. 402 = out of credits (don't retry) |
| SELECT | $0.10 per successful query | via MCP only (account) |
| Time Machine | search $4/1k, fetch $4/1k, versions listing $0 (Early Access) | 20 rps inside org limit |
| x402 pay per request (no account) | $0.01 search/fetch, $0.10 SELECT, USDC on Base | 50 rps/wallet. Also via ZeroClick prepaid ($0.50 min) |
| Monitors | free for now, API key needed | 120 req/min, max 100 active |
Docs: https://docs.keenable.ai/pricing.md , rate-limits.md , pay-per-request.md . Privacy: keyless/default accounts log queries and URLs, so keep secrets out.

## Search API
- `POST https://api.keenable.ai/v1/search` (keyed) or `/v1/search/public`. MCP tool: `search_web_pages`.
- Params: `query` (describe the ideal page, not keywords), `mode` (`pro` default / `realtime`), `site`, `exclude_domains`, `published_after/before`, `acquired_after/before`, `query_time` (upper time bound only, NOT recency), `max_results` (1-50, default 10), `snippet_max_length` (180-10000), `moderation` (moderate/strict; replaced `safety_mode` 23 Nov), `objective` (<=1000 chars, ranks results), `session_id`, `disable_cards`, `output_format`. Query operators: `"phrase"`, `site:a OR site:b`, `-site:x`.
- Response: `results[]` {title, url, snippet, published_at, acquired_at}, `usage`. Recency: use `published_after: "7d"`.
```bash
curl -X POST https://api.keenable.ai/v1/search -H "X-API-Key: $KEENABLE_API_KEY" -H "Content-Type: application/json" \
  -d '{"query":"pricing page of Acme SaaS","site":"acme.com","published_after":"2026-01-01","max_results":5,"mode":"realtime"}'
# keyless
curl -X POST https://api.keenable.ai/v1/search/public -H "X-Keenable-Title: my-hack" -H "Content-Type: application/json" -d '{"query":"...","max_results":3}'
```

## Fetch (markdown)
- `POST /v1/fetch` (keyed, up to 20 URLs) / `/v1/fetch/public` (keyless; 1 URL per call per docs). MCP: `fetch_page_content` (`urls`, `prompt` = LLM extracts only what you ask, `max_chars` default 20k total, `max_age_hours` 0 = live read, -1 = stored only).
- Body: `{"urls":[...],"retrieval":{"max_age_hours":0},"content":{"prompt":"List all pricing tiers with monthly prices"}}`. Check each result for `error`. Live reads bill as `fetch.live`.

## SELECT (SQL over the web) - the pages->sourced table feature
- Separate MCP server: `https://select.keenable.ai/mcp` (old: webql.keenable.ai/mcp). OAuth sign-in or `X-API-Key` header. In Claude Code: `claude mcp add keenable-select --transport http https://select.keenable.ai/mcp --scope user`, then /mcp -> Authenticate. Also in Claude connector directory and ChatGPT/Codex plugin directory. Playground: https://app.keenable.ai/select/start . Docs: https://docs.keenable.ai/select.md
- Tools: `select` (params `query` = one read-only DuckDB-dialect SELECT, `show_preview` bool), `generate_html_report` (brief + result sets -> shareable link), `revoke_html_report`.
- Table functions: `WEB_SEARCH('q1','q2',..., published_after := '1d')` -> cols url,title,content,snippet,published_at,query; `WEB_FETCH('https://..')`. Semantic fns: `SEM_EXTRACT(col,'field')` (supports `evidence := true` for quote), `SEM_EXTRACT_ALL` (+UNNEST), `SEM_MATCH`, `SEM_SCORE`, `SEM_NORM` (dedupe in GROUP BY).
- Pricing-table example for the Pricing Lab idea:
```sql
SELECT competitor, tier, price_usd_month, url
FROM (SELECT url, UNNEST(SEM_EXTRACT_ALL(content,'a pricing plan of the product',
        competitor := 'company name', tier := 'plan name', price_usd_month := 'monthly price USD, number only', evidence := true), recursive := true)
      FROM WEB_SEARCH('Acme alternatives pricing 2026','site:acme.com pricing'))
ORDER BY competitor
```
- Reality check: seconds to minutes per query; big tables return only sample rows (>50k chars) with a result-set id; results kept 30 days; extraction is not fact-checked, cross-check numbers. Keyless x402 route: `POST https://api.keenable.ai/v1/x402/select` ($0.10 USDC). No REST SELECT with API key, so a programmatic app must either speak MCP (Streamable HTTP) to select.keenable.ai or use x402. Plan this in hour 1.
- Recipe: https://docs.keenable.ai/recipes/enrich-a-list-with-select.md . Keenable showcase reports built with SELECT: https://select.keenable.ai/r/... (e.g. "15 Evidence-Backed App Whitespace Ideas").

## Time Machine (page history / web as of a date) - Early Access
- Docs: https://docs.keenable.ai/api-reference/time-machine.md , https://docs.keenable.ai/guides/historical-research.md . API key only, no SDK/CLI/MCP, curl/HTTP only. **403 `Feature not enabled` until org is enabled** (email support@keenable.ai with request_id, or ask Keenable contact).
- Endpoints (POST only, JSON, `as_of` must be RFC3339 with timezone, past only; filters: `include_domains` (one), `published_after/before`; `site`/`mode`/`query_time` rejected):
  - `/v1/time-machine/search` {query, as_of, max_results, snippet_max_length}
  - `/v1/time-machine/fetch` {urls (max 10), as_of, content:{max_chars}} -> status `ok` | `not_captured`, plus `acquired_at`
  - `/v1/time-machine/versions` {url, from, to, collapse: hour|day|week|month|year|none, limit, cursor} -> `versions[].acquired_at`, free
```bash
curl -s -X POST https://api.keenable.ai/v1/time-machine/versions -H "X-API-Key: $KEENABLE_API_KEY" -H "Content-Type: application/json" \
  -d '{"url":"https://example.com/pricing","from":"2024-01-01T00:00:00Z","to":"2026-12-03T00:00:00Z","collapse":"month","limit":24}'
# then read each: /v1/time-machine/fetch with as_of = that acquired_at
```
- Caveat: history depth is per page (unverified for small SaaS pricing pages). Test the pricing pages you care about early. Fallback for "price change over time": Monitors page type (`GET /v1/monitors/{id}/versions`, baseline from creation only) or the Wayback Machine.

## Monitors (bonus, free)
- `POST/GET https://api.keenable.ai/v1/monitors`; type topic or `"type":"page"` (watch one page, diffs via `/versions`); cron schedule, webhook (`monitor.run.completed`), `output_schema` for structured summaries. MCP tools (18 Nov): `create_monitor`, `list_monitors`, `get_monitor_results`, `delete_monitor`. Recipe: https://docs.keenable.ai/recipes/competitor-watch.md . Only sees pages crawled after creation.

## SDKs / CLI / MCP
- `npm i keenable` (`new Keenable().search(q,{maxResults:3})`, `.toContext()` gives numbered cited block); `pip install keenable` (`Keenable().search(q, max_results=3).to_context()`, `AsyncKeenable`); Go `go get github.com/keenableai/keenable-sdk/go`; Rust `cargo add keenable`. SDK >= 0.2.0 for Monitors. CLI: `keenable search|fetch`, `keenable login` (device login). Skills repo: github.com/keenableai/keenable-cli. Claude Code plugin `keenable` is already installed here.
- MCP: `https://api.keenable.ai/mcp` (keyless or key), `/mcp-public` (keyless Codex), `/mcp-oauth`. Docs MCP: `https://docs.keenable.ai/mcp`. Index of docs for agents: https://docs.keenable.ai/llms.txt . OpenAPI: https://docs.keenable.ai/api-reference/openapi.json

## Keenable's "three ideas" - status
Not found. Checked: iterate resources tab, artifacts.keenable.ai/arctic, docs recipes/changelog, HN/TechCrunch, hackathon pages for other events (Drexathon, DNAForge, Archil, Social Good, Beta Fund: those show "three challenges, one starter prompt each" format, so Arctic Express likely has similar content delivered in the workshop). Closest published Keenable demos to riff on:
| Pattern | Evidence |
|---|---|
| Market mapping / enrichment tables | promo page "map a whole market", SELECT enrich recipe |
| Competitor/pricing watch | Monitors recipe, SiliconANGLE use cases "pricing monitoring, lead enrichment" |
| Historical diff report (e.g. who changed subprocessors 2018 vs 2026) | https://artifacts.keenable.ai/subprocessors (Time Machine showcase) |
| Agents paying per call (x402) | docs recipe agent-pays-with-x402; fits CREEM "agent sells to agents" |
| Third-party winners using Keenable | linecheck (site-pinned search), usefulness-search (pay-per-page layer), FaceTime plumbing estimator (live price search with source receipts) |

## What would impress Keenable's team
1. Use their differentiators, not just search: SELECT + Time Machine + Monitors (+ x402 for the CREEM tie-in). The brief literally names Search, SELECT, Time Machine.
2. "Many small precise queries" pattern (the kitchen-sink thesis): show an agent firing 10-30 cheap searches/fetches per task, with call count and cost per task on screen (cost at $4/1k is trivial).
3. Sourced everything: every number in the UI links to a URL (+ `acquired_at`/`as_of` timestamp). Matches their "receipts" ethos and `evidence := true`.
4. Use `published_after`, `site`, `objective`, `max_age_hours: 0` visibly (freshness story); realtime mode for UX, pro for depth.
5. Ship a metered paid endpoint (CREEM credits) where Keenable cost per request is tracked from `usage.cost` per call: margin math makes the business logic score concrete.

## Risks / to-do first hour
- [ ] Redeem ARCTIC27 (human action, needs sign-up), create key, store in secrets/.env (not here); update keys-status.md.
- [ ] Ask Keenable (11:30 workshop / George) to enable Time Machine on our org NOW; confirm depth for target pages; ask for the 3 ideas.
- [ ] Prove SELECT end to end from code (MCP client to select.keenable.ai, or x402) before designing around it; latency is seconds to minutes, so run async/cache result set ids, pre-run demo queries.
- [ ] Keyless rate limit (10 rps/IP, 1k/hr) is shared by 200 hackers on venue wifi/NAT: use a key.
- [ ] Don't send secrets/personal data in queries (logged by default).
