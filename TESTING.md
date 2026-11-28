# Test strategy and release gate

The playbook’s coverage thresholds apply to meaningful application logic: **95% statements, lines and functions; 90% branches**. `vitest.config.ts` includes every TypeScript file under `src/domain`, `src/application`, `src/client` and `src/server`, including files not reached by a test. No business module is excluded to inflate the result.

React components and the `useAssistant` hook are outside that numerical coverage scope. They are exercised separately with component and production-browser interaction tests. Next route files are thin composition; service, guard and handler seams receive integration tests, and browser/network checks exercise the composed routes. A logic coverage percentage is not a claim of equivalent UI or deployed coverage.

## Test pyramid

| Layer               | What it proves                                                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Domain units        | Every Indian AQI threshold, all city/commute enums, action/source identity, rounding, sensitivity and filtration branches         |
| Contracts           | Strict unknown-field rejection, invalid bounds/types, canonical identifiers, duplicate action rejection and versioned saved state |
| Parity              | Canonical fallback facts and exported checklists retain deterministic provenance and estimates                                    |
| Client adapters     | Validated API responses, HTTP/network fallbacks, empty/corrupt/oversized storage and persistence failures                         |
| Provider seams      | Prompt budget, constrained JSON, malformed/blocked/oversized provider responses, retry limits and overall timeout                 |
| Handler integration | Same-origin/content-type/size enforcement, safe errors, production authorization, rate/concurrency boundaries and recovery        |
| Components          | Accessible control names, selection, completion state, assistant behavior and canceled/stale requests                             |
| Production E 2 E    | Personalization through completion and download, desktop/mobile, navigation, persistence, keyboard, offline fallback and axe      |

Avoid snapshot-only confidence. Tests assert externally meaningful output, state transitions and resource limits. Provider tests use controlled fakes and never require a paid key or silently consume live quota.

## Commands

```bash
nvm use
npm ci
npx playwright install chromium
npm run verify:full
```

`verify:full` runs format checking, zero-warning lint, strict types, source architecture checks, coverage tests, production compilation, bundle-budget enforcement, Playwright and the production dependency audit. Production browser tests start a dedicated `npm start -- --port 3100` server with a matching test origin and no provider key. They refuse to reuse an existing server, so a development instance cannot substitute for the production build. The separate `npm run test:dev` check uses or starts `npm run dev` on port 3000 and verifies CSP, hydration, hot-reload connection and absence of React/CSP errors. Both browser modes run in `verify:full`.

Useful focused commands:

```bash
npm test
npx vitest run tests/domain --coverage --coverage.include='src/domain/**/*.ts'
npx vitest run tests/components.test.tsx --coverage=false
npm run test:e2e
npm run test:dev
npm run audit:prod
```

The domain-only coverage command checks that layer only; it must not replace the full logic coverage gate. Audit checks currently known production dependency advisories, not an independent penetration test.

## Evidence and limits

Coverage output is written to `coverage/coverage-summary.json` and the HTML coverage report. Vitest also writes `test-results/vitest.junit.xml`. Playwright writes `playwright-report/` and failure artifacts under `test-results/`. Bundle measurements are written to `test-results/bundle.json`. Reports are ignored rather than committed; reproduce them with the commands above.

Final measured totals and gate outcomes belong in `JUDGING.md`. The first build, mocked provider tests and local browser checks do not establish a deployed pass or a valid live Gemini key. Run the hosted smoke journey in `DEPLOY.md` with the actual owner configuration. Perform the pending screen-reader, zoom, RTL and manual focus checks in `ACCESSIBILITY.md` separately.

## Final local result

29 November 2026, Node 24.16.0: the full `npm run verify:full` gate passed. Vitest **811/811** across 34 files, with all 39 measured logic modules at 100% for all four metrics: 423 statements, 385 lines, 122 functions and 207 branches. Production browser checks **34/34** passed in 18.6 seconds; the development regression also passed. The corpus includes all 188 canonical city identifiers, alias/state search, safe blank numeric editing, narrative/reason parity, signed provider parts, stalled stream cleanup, key-transition recovery, daily quotas and 26 real architecture-gate fixtures.

Production browser journeys cover desktop/mobile completion and download parity, reversible routine progress, no visitor credentials, individual AI explanations using a controlled response, live search aliases, immediate app-wide city selection, touch/keyboard selection, reload persistence, isolated lifestyle drafts, save-time provenance, visible source links, focus/keyboard recovery and layout at 320px. The modal has a scoped 200% text-size bounds check. Automated axe reports no serious/critical findings in the tested views, including open matching suggestions and no-match city search. `tests/city-picker.test.tsx`, `tests/domain-city-selection.test.ts` and `tests/city-propagation.test.tsx` cover the picker and canonical city transition. Browser runs save desktop/mobile suggestion screenshots under `test-results/`. Live Gemini and hosted checks remain unverified; see `JUDGING.md`.

## Chat verification scope

The FAQ chatbot adds canonical topic/answer parity and strict request/response contracts, shared provider transport regression coverage, origin/type/body/deadline guards, cross-endpoint generation quotas and safe unsupported/medical routing. Client/component coverage includes runtime response validation, offline fallbacks, bounded session history, cancellation, clear/close/profile changes, keyboard input and focus restoration. Production browser journeys cover quick questions, controlled generated answers, fallback recovery, mobile interaction, the open-dialog axe state and narrow/large-text layout. Controlled provider output is not a live Gemini acceptance test.

The browser suite is organized by plan journeys, accessibility, API boundaries, city selection and chat under `tests/e2e/`, with shared setup and axe helpers under `support/`. The original 32 cases are retained and two AQI digit/reflow regressions bring the total to 34. No spec exceeds 285 lines. `QUALITY.md` records the GitHub failure, the copy-independent parity fix and the distinction between local verification and a new hosted CI run.
