# Prepared results (demo safety net)

If a file named `<hostname>.json` exists here, entering that website replays this result
with realistic timing instead of running live research. `www.` is ignored.

Example: `fixtures/prepared/example.com.json` is used for `https://www.example.com/anything`.

```json
{
  "progress": ["Reading your website", "Finding businesses like yours", "Writing your results"],
  "stepMs": 1500,
  "business": { "name": "…", "summary": "…" },
  "sections": [ … same shape as in src/lib/contract.ts … ]
}
```

- Sections and findings are used exactly as written: finding ids are not changed, so keep them unique in the file.
- A finding may carry `"help": "<agent id>"`. The help button then works on a replayed report too (the help run itself is live).
- Each section may carry `"agent": "<agent id>"`. Optional.

Turn replay off with `REPLAY=off`.
