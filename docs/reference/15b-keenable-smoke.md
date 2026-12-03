> **Reference notes.** From an AI-assisted research run on 3 Dec, before the idea was chosen. API facts marked as tested were tested live; re-check anything the demo depends on. Ideas named here are not what we are building: see [docs/SPEC.md](/docs/SPEC.md).

# 15b Keenable keyless smoke test (3 Dec 2026, ~02:20 Helsinki, no key)
Scripts: scratchpad tests/ (urllib, python3 stdlib). Keyless `/v1/search/public`, `/v1/fetch/public`, MCP tools.

## Verdict table
| # | Test | Result |
|---|---|---|
| 1 | Search latency, 10 queries (plain, site:, published_after, realtime, max_results) | p50 **0.30 s**, min 0.26, max 0.35. All 200, 5 results each, relevant top hits (linear.app/pricing.md, kela.fi/transport-by-taxi, docs.creem.io) |
| 2 | Fetch 5 pages (keyless, 1 URL/call, max_chars 3000) | All 200 and clean markdown. notion.com/pricing 0.29 s (but returned FAQ chunk, not plan table: use `prompt`); kela.fi taxi page 0.31 s clean headings; bbc.com/news 4.6 s (live read, fresh headlines); EU Parliament PDF 0.37 s clean text; linear.app/pricing 5.3 s (live), tiers listed but price numbers absent in first 3k chars. JS-heavy app.diagrams.net (plugin tool) returned UI chrome plus blob: image junk, 39k chars: poor |
| 3 | Time Machine keyless (`/v1/time-machine/{search,fetch,versions}`) | **HTTP 401** (not 403) `{"error":"Missing authentication","message":"Either X-API-Key header or Authorization Bearer token is required..."}`. Key needed; org flag untested |
| 4 | SELECT `https://select.keenable.ai/mcp` keyless | **HTTP 401**, `{"error": "Missing authentication: send an OAuth bearer token or an X-Api-Key header"}`, header `www-authenticate: Bearer resource_metadata=".../.well-known/oauth-protected-resource/mcp"` (OAuth discoverable) |
| 4b | `https://api.keenable.ai/mcp` keyless initialize | 200, server keenable-mcp-server 0.4.0, protocol 2025-03-26 |
| 5 | Wayback CDX, 200s, from=2024, collapse=digest | notion.so/pricing 146 (137 in 2024, 4 in 2025, 5 in 2026); linear.app/pricing 177 (31/46/100); vercel.com/pricing 422 (106/137/179). Caveat: unique digest overcounts (page noise, A/B, dynamic bits); Notion sparse after 2024 and may redirect to notion.com. Use `collapse=timestamp:6` + diff of extracted prices |
| 6 | Rate-limit headers (keyless) | `X-RateLimit-Limit: 1000`, `X-RateLimit-Remaining` (decrements by 1/call), `X-RateLimit-Reset` (ISO time, top of hour window). Matches 1,000/hr per IP. Also `X-Request-Id`. No Retry-After seen (no 429 hit at ~3 rps sequential) |

## Takeaways
- Keyless usable for live demo search: ~0.3 s p50. Budget: 1,000 calls/hr/IP shared by the whole team (check `X-RateLimit-Remaining`).
- Live fetch (max_age_hours 0 or uncached) is 4-5 s; indexed fetch ~0.3 s.
- Pricing pages: always pass `content.prompt` (or MCP `prompt`) e.g. "List all pricing tiers with monthly prices", otherwise long pages truncate before the plan table.
- JS-heavy SPAs: expect junk; avoid as targets.
- Time Machine and SELECT both need a key/OAuth: create account + ARCTIC27 first (human). Wayback CDX works keyless as the price-history fallback.
- Not tested: authed billing, TM 403 flag, SELECT credits.
