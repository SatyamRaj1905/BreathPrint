# BreathPrint architecture and day-zero decisions

The supplied challenge is the complete available brief. No official scoring rubric, hidden tests or deployment credentials were supplied. The playbook is binding; the target score is not a predicted result.

## Boundaries

Next.js App Router serves a server-rendered shell. Small client components own the interactive dashboard. UI → application/client adapters → pure domain contracts, catalog and planner. Server API composition → request guards → assistant service → Gemini adapter. Domain code never imports React, Next or server modules. An automated source boundary check runs in the release gate.

`src/domain/contracts.ts` owns strict runtime contracts and enum identifiers. `sources.ts` owns canonical source identifiers and URLs; `catalog.ts` owns action facts typed against those identifiers; `air.ts` owns AQI bands and city scenarios; `planner.ts` composes canonical actions and owns transparent estimates. The canonical plan remains useful with no credentials and no network. Gemini may write a short, visibly labeled introduction and up to three grounded action rationales in exactly the selected ID order; it cannot change safety advice, calculations, the AQI or completed actions.

## Product and trust decisions

- Indian national AQI (0–500), explicitly labeled. City scenarios are illustrative, not monitoring or forecasts. A user may provide an official local reading; the app does not verify its freshness.
- Personalization uses bounded city, transport, distance, household size, sensitivity and purifier availability. No names, precise location, free-text health records or geolocation.
- Impact is an illustrative avoided private-car tailpipe CO₂ estimate, not ambient pollution removed, personal exposure reduction or a health outcome. Method and assumptions are visible.
- `src/domain/cities.ts` composes 187 major Indian city entries plus Other city from small region catalogs. Search indexes names, states and aliases once, scans a bounded catalog and returns at most 12 search matches; no city-search network requests are made. Additional cities share an explicitly illustrative neutral AQI scenario, not claimed local measurements.
- `src/domain/city-selection.ts` owns location changes. A suggestion selection updates the committed city/scenario immediately, clears the old city’s reading timestamp/checkmarks/undo and preserves saved lifestyle settings. The form applies the same canonical change to its draft while keeping other unsaved edits isolated. Typing or dismissing suggestions never commits a city.
- `src/domain/impact.ts` owns all avoided-car arithmetic. The weekly what-if view and completed impact use the same formula, with rounding after total computation; projections never change completed actions.
- `src/domain/household-state.ts` owns deterministic profile-save, city, completion and undo transitions. Save timestamps are explicit inputs. The dashboard hook only coordinates these transitions with storage and UI state.
- Browser storage is versioned, validated and bounded. Optional `readingSavedAt` records plan-save time, not sensor-observation time; legacy states remain valid. Quota/unavailable/corrupt storage keeps the app usable and reports the limitation. A shared community plan is a local downloadable text artifact; there is no invented live community activity.
- Gemini receives only canonical action identifiers/text, goal and coarse household context. Strict output validation, 1,024 output-token cap, a 6 KB prompt budget and one overall 8 s deadline bound work. One retry only for retryable transport/429/5xx errors. Invalid or unavailable output uses the same canonical fallback as offline mode.
- API guards enforce same origin, content type, streaming byte limit, strict schema, global bounded concurrency and request rate. Production live AI requires the owner’s server key and correct HTTPS origin; visitors supply neither a key nor a code. Global per-process limits cap live accepted calls at 20/minute, 100/UTCday and 2 concurrent. This single-process deployment deliberately has no identity service or distributed quota store; scale only after adding shared rate limiting.

## Budgets and tests planned before features

Strict TypeScript; zero lint warnings; all production functions ≤60 nonblank lines, complexity ≤10, TS/TSX files ≤400 physical lines; no per-file exceptions. The provisional all-chunk JS target was 450 KB raw / 150 KB gzip. The first build required an explicit baseline revision for the measured Next/React and validation runtime, documented in `PERFORMANCE.md`. Final enforced budgets: modern-route JS 650,000 raw /210,000 gzip bytes, all JS 750,000 /235,000, all CSS 45,000 /10,000. Styles are owned by named features rather than one dashboard/patch file; all CSS files also have a measured 400-line ceiling. No subsequent silent increase is allowed. No polling or external fonts/images; one request only on explicit AI action.

Coverage thresholds: 95% statements, lines and functions; 90% branches across all domain, application, client and server logic. Components are measured separately by component/interaction tests and desktop/mobile browser journeys, with scope explicitly disclosed. Unit tests prove boundaries/rounding/selection; contracts reject unknown fields; parity tests prove fallback identity; integration tests exercise guard/provider failures; browser tests cover personalization → plan → completion → export, keyboard, storage, offline and axe.

## Failure behavior

No key → labeled demo explanation. Superseded AI state is discarded on key transition so returning to an aborted goal cannot restore a permanently loading result. Timeout, non-JSON, invalid fields, refusal or quota → canonical explanation with a reason. Invalid input → field errors, no plan mutation. Superseded or canceled requests → ignored. Origin/size/auth/rate rejection → stable public error, no provider request. API status never includes secrets. No AI-generated HTML is rendered.

## Project chatbot contract and implementation plan

A separate **Ask BreathPrint** chat answers common project and clean-air planning questions from a small canonical FAQ catalog. It leaves plan explanation and profile editing intact. The domain owns topic identifiers, keyword/follow-up selection, sourced FAQ facts and deterministic answers. Unsupported questions and medical treatment requests receive a scoped built-in response without a model call. Gemini may phrase a supported answer using those facts; it cannot change the plan, invent live data or provide arbitrary links.

The strict chat request contains a question of at most 500 characters, the validated current profile and an optional previous topic identifier. Full conversation history is never sent. The strict response contains a bounded answer, the deterministically selected topic, generation mode and safe failure reason. The browser derives links from canonical sources and renders answer text as text. A modal conversation keeps at most six exchanges in memory, supports quick questions, clear/stop/close and keyboard input, and discards stale responses when the profile changes.

The new `/api/chat` route reuses the canonical provider transport, request guards and the same process-wide generation budget as plan explanations. Chat input is capped at 8,192 UTF-8 bytes; provider prompts remain at most 6,000 bytes, responses 16,384 bytes, output 1,024 tokens, one retry and an overall eight-second deadline. Browser requests have a ten-second deadline. Questions are explicitly sent to the server and, for supported generation, Gemini; the UI asks users to omit private information. The provider receives coarse settings and trusted facts rather than the raw profile or a separate city field. Existing bundle, lint, architecture and coverage budgets remain unchanged. Contract, FAQ parity, provider/guard failure, cancellation, component and desktop/mobile browser checks are required before handoff.

## Quality review boundaries

The browser AI adapters share `src/client/ai-transport.ts`: one HTTP-status policy, 16,384-byte UTF-8 response reader, ten-second fetch/read deadline, cancellation and runtime-schema boundary. Hooks own user interaction and stale-result identity rather than duplicate timers or network parsing. Both generated response schemas use one provenance invariant: Gemini mode requires reason `none`, and fallback mode requires a failure reason.

The architecture gate parses top-level directive prologues, so a client entry anywhere under `src` is protected from direct or transitive server imports. Folder checks remain as an additional guard. Production source budgets have no file exceptions.

All dashboard views share `/`. The brand uses an internal main-content anchor and an ordinary-click Today action, preserving the current session and native modified-click behavior without importing route-prefetch navigation for a local view change.
