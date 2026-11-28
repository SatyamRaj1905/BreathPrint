# BreathPrint

**A practical clean-air companion for families and communities.**

BreathPrint turns a searchable city choice, an Indian AQI reading and a few everyday preferences into a manageable household plan for winter smog. It pairs sourced, deterministic guidance with a short Gemini explanation, so useful routines remain available when an API key, connection or model quota is unavailable.

Built from scratch with Next.js, React and TypeScript. The interface uses handwritten CSS and local SVG illustrations; no ready-made design-generation service is used.

## What you can do

- Search 187 major Indian cities with live suggestions by name, state or familiar former names. Selecting one updates the app and saved city immediately; personalize the rest for your household, commute and air cleaner.
- Follow six sourced actions for travel, activity, indoor sources, filtration, ventilation and shared no-idling habits. My routine separates pending and completed choices, with reset/undo.
- Compare zero to seven replaced car round trips per week with a transparent what-if slider, separately from completed impact.
- Ask **Gemini 3.1 Flash-Lite** for a summary and individual grounded action explanations for your family, commute, home or community. Visitors enter no key or code.
- Open **Ask BreathPrint** for a conversation about AQI labels, city search, routines, indoor air, carbon estimates, community plans and project privacy. Quick questions and built-in answers also work without Gemini.
- Download a community checklist containing the plan, reading provenance, sources and calculation caveats.
- Keep the profile and checklist on your own device without an account or database.

The catalog is curated, not an official population or pollution ranking. City values are **illustrative scenarios**, not live monitoring or forecasts. You can enter an official local reading; its freshness is not independently verified. The displayed scale is India’s national AQI, not US AQI. The app supports everyday planning and does not diagnose conditions or predict health outcomes.

## Run locally

Use Node **24.16.0**; `.nvmrc` and the package engine constrain the supported runtime.

```bash
nvm install
nvm use
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The ignored `.env.local` file is already prepared. Set your Google AI Studio key there:

```dotenv
GEMINI_API_KEY=your_google_ai_studio_key
APP_ORIGIN=http://localhost:3000
```

Restart the development server after changing environment variables. Keys stay server-side; never use a `NEXT_PUBLIC_` variable for a secret. If your checkout does not contain `.env.local`, copy `.env.example` first. Leaving the key blank enables the supported demo path.

The fixed model identifier is `gemini-3.1-flash-lite`. Google lists a free tier for standard text input and output, subject to your project’s active quotas and eligibility. Visitors never provide credentials: the owner configures the key once on the server. Plan explanations and chat share limits of 20 accepted live generations/minute, 100/day and 2 concurrently per running instance; these do not replace provider quotas or billing controls. Free-tier inputs may be used to improve Google products. Plan explanations send bounded canonical facts, your selected goal and coarse household settings. Chat sends your current question, a topic identifier and relevant trusted facts; full conversation history is not sent. The server omits a separate city/address field from Gemini grounding, but anything you type into a question can reach Gemini. Leave out private information. See [Google’s model and pricing page](https://ai.google.dev/gemini-api/docs/models/gemini-3.1-flash-lite), [quota guidance](https://ai.google.dev/gemini-api/docs/rate-limits) and [data-use terms](https://ai.google.dev/gemini-api/terms).

## Try the complete journey

1. Open **Personalize my plan** and type a city, state or familiar former name in **Search cities**. Click a live suggestion, or use Arrow keys and Enter.
2. Choosing a city immediately updates the whole app and saved location, and starts a fresh city checklist. Save applies other AQI/lifestyle edits; Cancel discards only those other edits. Inspect reading provenance and action details.
3. Explore **My routine**, compare a hypothetical commute change, and mark actions only after doing them. Avoiding the usual car round trip is the only numeric carbon credit.
4. Select a goal and choose **Explain my plan**. The panel labels Gemini output or its canonical fallback.
5. Visit **Indoor air**, then **Community**, and download the checklist.
6. Open **Our approach** for sources, privacy and calculation assumptions.
7. Use the **Ask BreathPrint** chat button to ask a project question or select a quick question. Try “Is this live AQI?” and “How is my carbon impact calculated?” The response labels Gemini or built-in guidance. Conversations keep at most six exchanges in memory; Clear chat removes them, and closing chat cancels an outstanding request. Unsupported questions and medical treatment questions receive a scoped built-in answer.

The default New Delhi example is AQI 342, **Very poor**. It is a scenario, not today’s reading. An eight-kilometre one-way car trip produces an illustrative avoided round-trip estimate of 3.98 kg CO₂ only if that trip is actually replaced without another journey. Replacement travel is not calculated. This is not a measured reduction in local particulate pollution or exposure.

## Engineering and verification

The supplied [playbook](FIRST_ATTEMPT_98_PLAYBOOK.md) governs the build. Architecture, contracts and a rubric-to-evidence matrix were established before feature implementation. Strict TypeScript and global ESLint limits enforce zero warnings, complexity ≤10, production function length ≤60 nonblank lines and TS/TSX file length ≤400 physical lines, without per-file exceptions.

```bash
npx playwright install chromium
npm run verify:full
```

Verified locally on 29 November 2026: **811 tests, 34 production-browser checks and the development regression passed**, measured logic coverage 100% across all four metrics, zero lint warnings and zero known production dependency vulnerabilities. Tested views have zero serious/critical axe findings. The gate runs formatting, lint, types, architecture checks, measured source budgets, logic coverage, production build, bundle budgets, browser journeys and the production dependency audit. [JUDGING.md](JUDGING.md) contains measured release evidence and verification limits. [QUALITY.md](QUALITY.md) explains the confirmed GitHub failure and maintainability refactors. The supplied earlier evaluation reports 97.1 overall and 89 for Code Quality; the revised checkout has not been rescored.

| Guide                                | Purpose                                                        |
| ------------------------------------ | -------------------------------------------------------------- |
| [DEPLOY.md](DEPLOY.md)               | Exact Render setup, environment and hosted smoke checks        |
| [ARCHITECTURE.md](ARCHITECTURE.md)   | Canonical ownership, dependency direction and failure behavior |
| [QUALITY.md](QUALITY.md)             | Code-quality findings, CI repair and before/after evidence     |
| [TESTING.md](TESTING.md)             | Test pyramid, coverage scope and reproducible commands         |
| [PERFORMANCE.md](PERFORMANCE.md)     | Measurement method, budgets and tradeoffs                      |
| [SECURITY.md](SECURITY.md)           | Trust boundaries, secret handling and deployment constraints   |
| [ACCESSIBILITY.md](ACCESSIBILITY.md) | Semantic behavior and assistive-technology checklist           |
| [RUNBOOK.md](RUNBOOK.md)             | Operation, troubleshooting and recovery                        |

Live Gemini acceptance requires your key; hosted verification requires a deployment URL. Neither is implied by mocked provider tests or a successful local build. No commit or push is performed automatically.
