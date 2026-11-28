# BreathPrint runbook

## Clean setup and local operation

```bash
nvm install
nvm use
npm ci
npm run dev
```

Open `http://localhost:3000`. Use the ignored `.env.local` for your server-side `GEMINI_API_KEY` and local `APP_ORIGIN`. If absent, copy `.env.example` to `.env.local`. Add your key and restart the server to enable Gemini. Leave it blank to use demo mode.

`APP_ORIGIN` must exactly match the browser origin. For local work, visit `localhost:3000` when using the supplied value; `127.0.0.1:3000` is a different origin. For hosted production, use the exact HTTPS origin. [DEPLOY.md](DEPLOY.md) contains the full Render procedure.

## Release and deployment-equivalent commands

```bash
npx playwright install chromium
npm ci
npm run verify:full
```

Run the exact hosting build separately when validating a release:

```bash
npm ci --include=dev && npm run build
npm start
```

Do not run the development and production servers on the same port. The production start uses Render’s `PORT` when supplied, otherwise 3000. Production AI intentionally requires HTTPS configuration; local `npm start` with a localhost origin still supports demo/fallback and deterministic planning.

## Smoke checks

`GET /api/health` returns public configuration status and never an API key . It checks application reachability and configuration, not Gemini connectivity. `POST /api/assistant` and `POST /api/chat` accept only strict JSON from the configured origin. Chat uses the same server key and shared generation quota; no extra service or visitor key is required. Provider failures return labeled canonical guidance; an HTTP 200 alone does not prove live AI succeeded.

Verify personalization, AQI provenance, all views, action completion, refresh persistence and text download. On the assistant, confirm whether the label says generated or demo/fallback. A loaded page can continue deterministic planning and show fallback after a network failure; the app does not promise a first load without network access or install a service worker.

## Troubleshooting

If the React overlay says `eval() is not supported`, restart `npm run dev` and reload the page. `next.config.ts` allows React’s required eval and hot-reload WebSockets only in development. Run `npm run test:dev` to check the actual development page. Production explicitly blocks eval; do not add it unconditionally.

| Symptom                               | Ordered checks and expected signal                                                                                                                                                                                |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm` missing or engine mismatch      | Run `nvm install`, `nvm use`, then `node --version`; expect `v24.16.0`. Reopen the shell if nvm is not loaded.                                                                                                    |
| Build or lint fails                   | Run the exact failing script locally. Fix the reported source/budget issue; do not add lint suppressions or widen budgets silently.                                                                               |
| Assistant says demo guidance          | Confirm the server has `GEMINI_API_KEY` and restart after editing it. Check `aiConfigured` in health. Never print the key in logs.                                                                                |
| Assistant unavailable                 | Check active model access and quotas in Google AI Studio. The app uses one bounded retry; wait and retry manually. A bad key, quota or provider outage must preserve the plan.                                    |
| Connection interrupted                | Restore connectivity and choose **Explain my plan** again. Canonical guidance remains usable on the loaded page.                                                                                                  |
| Origin rejection                      | Match scheme, hostname and port exactly; remove a trailing slash/path from hosted `APP_ORIGIN`. Redeploy changed server configuration.                                                                            |
| Storage notice or missing saved plan  | Private browsing, blocked storage, quota or corruption can prevent persistence. Session planning still works. Close other tabs before resetting site data if you choose to start fresh.                           |
| Render initially shows a loading page | A free instance may be waking. Wait for health to respond, then repeat the smoke journey; consult current Render logs without logging secrets.                                                                    |
| Browser tests cannot launch           | Run `npx playwright install chromium`; ensure no unrelated server occupies production-test port 3100. Production tests use the production build on port 3100; the separate development regression uses port 3000. |

## Recovery and data

There is no server database or shared user-output cache to restore. A profile and checklist live in this browser under versioned key `breathprint:v1`; schema-invalid or oversized data resets to the default scenario. Saving a new profile starts a fresh checklist. A download is local and does not post to a community service.

To rotate credentials, replace the owner’s key in Render and redeploy. Visitors need no key or code. To disable live AI while keeping the planning experience, remove `GEMINI_API_KEY` and redeploy. Do not substitute another model silently.

## Verification status

Final local gate measurements are recorded in `JUDGING.md`. A live provider check and deployed smoke run require the owner’s key and Render URL. Screen-reader, zoom and full RTL manual review must be recorded separately from automated browser checks.

## Chat recovery

Open **Ask BreathPrint** for supported project questions. Ask a quick question first if a free-form question is outside scope. An unavailable, invalid, rate-limited or offline request keeps the matching built-in answer visible. Stop cancels a pending response; Clear chat removes session messages and cancels pending work. Closing cancels pending work, and a profile change clears obsolete conversation context. Messages are not restored after a page reload. No chat transcript is written to browser storage by the app.

## GitHub verification failure

A successful Render build does not imply that GitHub’s broader `verify:full` gate passed. Run the same gate locally before pushing. The failed run for `cea032f` expected an obsolete AQI sentence in a chat test; the revised test verifies the canonical answer for the changed profile, retaining the city/AQI and stale-response checks.

The workflow records `test-results/vitest.junit.xml`, coverage, source/bundle metrics and Playwright failure traces as the `judging-evidence` artifact. Open the named failed step and this artifact to identify the failing assertion. No live provider key is used in CI. Previously failed runs remain failed; the revised checkout needs a new run after you choose to commit and push.
