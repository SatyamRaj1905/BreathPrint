# Performance budgets and method

BreathPrint has one application route (`/`) and three API routes. Navigation changes the dashboard view locally. There are no map/chart packages, external fonts, analytics, AI SDKs, background polling or generated image assets. The server invokes Gemini only after an explicit request.

## Algorithms and bounded work

The planner creates a fixed six-action checklist. AQI lookup scans at most five threshold entries before the severe category. Goal selection uses a fixed map, and completion impact checks a maximum of six identifiers. These are bounded operations; expressed against action count, planning/export are O(n), without sorting or nested growing collections.

Validated storage is capped at 4,096 characters and six unique completed actions. There is no user-output cache. The server caches configuration through module composition and uses a fixed-size process limiter rather than an unbounded per-IP map. It accepts at most 20 live generation requests per minute, 100 per UTC day and two concurrently; each request has at most one retry under one 8-second external-call deadline. The browser cancels superseded requests and applies a 10-second assistant deadline.

Prompt size is ≤6,000 UTF-8 bytes; the generation output cap is 1,024 tokens, with a 16,384-byte provider-response read limit. These are resource caps, not measured latency guarantees or a promise that Google accepts every request.

## Browser bundle gate

`npm run build` invokes `scripts/check-bundle-budget.mjs`; deployment therefore enforces the same budgets as local builds. Measurement uses compiled `.next/static` chunks, sums physical byte lengths and separately sums each file compressed with Node gzip. This estimates transfer weight without a web-server compression assumption. Source maps are excluded.

| Bundle scope                                        |     Raw limit |    Gzip limit |
| --------------------------------------------------- | ------------: | ------------: |
| Modern route JavaScript                             | 650,000 bytes | 210,000 bytes |
| All JavaScript chunks, including compatibility code | 750,000 bytes | 235,000 bytes |
| All route CSS                                       |  45,000 bytes |  10,000 bytes |

The all-chunk measurement is a conservative upper bound for the single page; it is not a network trace asserting that every browser downloads every compatibility chunk. The modern-route measurement should be considered alongside it, not substituted silently.

## Initial measurement and explicit tradeoff

The first production build measured **715,608 bytes raw / 219,459 bytes gzip** across all JavaScript chunks, and **21,663 bytes raw / 5,297 bytes gzip** for CSS. The day-zero provisional 450 KB / 150 KB all-JavaScript target was below the measured Next.js/React runtime plus the runtime-validation dependency. This is a documented budget revision before establishing the final baseline, not an unreported regression.

Zod remains in the interactive path because validating profile, browser storage and API boundaries is a correctness requirement. Removing that validation merely to reduce a bundle number would weaken the playbook’s trust boundaries. Local SVG/CSS and a server-side REST provider adapter avoid additional visualization, font and SDK weight. Final measurements and any further tradeoff must be refreshed from the final command output in `JUDGING.md`; subsequent increases require explicit justification and budget review.

## Reproduce

```bash
npm run build
npm run bundle:check
```

Read `test-results/bundle.json` for machine-readable output. Production-browser journeys check responsive layout and interaction; they are not a Lighthouse/Web Vitals report. No LCP, INP, TTFB, server-memory or real-user latency number is claimed without separate measurements. Render cold starts and Gemini availability require hosted checks with the real deployment.

## Final local measurement

Final release gate, 28 November 2026: modern-route JavaScript **623,607 raw /186,169 gzip bytes**, all JavaScript **736,596 /226,080**, CSS **27,943 /6,514**. All original established budgets pass. The 187-city catalog, richer routines/AI and live autocomplete add 19,853 raw /6,335 gzip bytes to the preceding modern-route baseline 603,754 /179,834. Autocomplete and immediate global selection account for the latest 2,475 raw /849 gzip JS bytes and 808 raw /188 gzip CSS bytes; this buys accessible suggestions and a canonical state transition. The feature cost is explicit and no limit was raised. No dependencies, external data provider, font or design service were added.

Source maxima: complexity 10, function 60 nonblank lines, file 277 physical lines across 46 files. Reproduce with `npm run quality:measure`.

The planner benchmark warms 100 times, then measures 1,000 six-action plans including assertion overhead. Final Node 24.16.0 local sample: total **36.349 ms**, mean **0.0363 ms**, p95 **0.0585 ms**. The gate is 2,000 ms per 1,000 plans. The 187-city catalog plus Other city across four goals produced a largest sampled grounding of **2,819 UTF-8 bytes**, below 6,000. The adapter enforces its prompt limit on every call. Timings vary with host/load; they are not deployed/browser latency claims. `npm test` regenerates `test-results/domain-performance.json`.

Local city search indexes names, states and aliases once. It scans at most 188 entries and 80 query characters, returns at most 12 matches, and makes no network request. Planning and completion remain fixed-size; projections reuse `src/domain/impact.ts` instead of duplicating arithmetic. Stream cleanup cannot hold an awaited request past its deadline. Public live generation is bounded per process; scaling requires shared quotas as documented in `SECURITY.md`.
