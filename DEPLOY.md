# Deploy BreathPrint on Render

Use a **Node Web Service**. The assistant uses a server-side API route, so a static export cannot run the full app. This follows [Render’s Next.js deployment guide](https://render.com/docs/deploy-nextjs-app), using the project’s npm scripts.

## Prepare the source

Run the release gate with the pinned Node version:

```bash
nvm install
nvm use
npm ci
npx playwright install chromium
npm run verify:full
```

Choose when to commit and upload the project to your Git provider. Keep `.env.local`, `.next`, `node_modules`, coverage and test reports out of the repository. The repository already ignores those paths. Upload `package-lock.json` and `render.yaml` with the source.

## Create the service

In Render, create a **Web Service** and connect your repository, or create a **Blueprint** using the included `render.yaml`.

| Setting           | Value                                   |
| ----------------- | --------------------------------------- |
| Runtime           | Node                                    |
| Root directory    | Repository root                         |
| Build command     | `npm ci --include=dev && npm run build` |
| Start command     | `npm start`                             |
| Health check path | `/api/health`                           |
| `NODE_VERSION`    | `24.16.0`                               |
| `NODE_ENV`        | `production`                            |

The start script binds to `0.0.0.0`; Next.js uses Render’s supplied `PORT`. Do not replace it with a development server. The install explicitly includes development dependencies so TypeScript is present even with `NODE_ENV=production`; it does not rely on Next.js installing missing build tools. The build includes the bundle-budget check and fails if a budget is exceeded.

## Configure environment variables

Set these in Render’s environment settings. Render does not receive your local `.env.local` file.

| Variable         | Value and behavior                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------- |
| `APP_ORIGIN`     | Your exact HTTPS service origin, such as `https://breathprint-example.onrender.com`, with no trailing slash or path |
| `GEMINI_API_KEY` | Your Google AI Studio API key; leave blank for a demo deployment                                                    |

Visitors need no API key or access code. Set the owner's Gemini key only in Render's environment settings. The browser calls the same-origin server route; the server applies bounded input, concurrency and minute/day request limits before generation. No credential form is shown to visitors.

The model is fixed to `gemini-3.1-flash-lite`; no model environment override is required. Standard text has a free tier, but quota and account restrictions still apply. Check [official model pricing](https://ai.google.dev/gemini-api/docs/models/gemini-3.1-flash-lite) and [your active rate limits](https://ai.google.dev/gemini-api/docs/rate-limits). Billing configuration determines whether an account can incur charges; the app does not configure Google billing.

Without a key, the demo explanation works. With a key but missing HTTPS origin, production live AI fails closed and the canonical plan remains available. If you switch to a custom domain, update `APP_ORIGIN` to the origin people actually visit and redeploy.

## Verify the deployment

After Render reports a successful deploy:

```bash
curl --fail https://YOUR-SERVICE.onrender.com/api/health
curl -I https://YOUR-SERVICE.onrender.com/
```

Health should return `status: "ok"` and model `gemini-3.1-flash-lite`. `aiConfigured` reports whether a key exists; `liveReady` reports configuration readiness. Neither field proves the key is valid or that the provider is reachable. Inspect CSP, anti-framing, nosniff, referrer and permissions headers on the page response.

In a clean browser, personalize a plan, save it, complete an action, reload, download the community checklist and open every navigation view on desktop and mobile. Request a Gemini explanation directly; confirm the generated label, not just a successful HTTP status. Open **Ask BreathPrint**, ask a supported project question and confirm its generated label and source links where applicable. Try a follow-up, Stop, Clear chat and closing/reopening. Remove the server key in a preview environment to confirm both explanation and chat use labeled built-in fallbacks. Test an intentionally unavailable connection and recovery. Record the deployed URL, date and results in `JUDGING.md` before submission.

## Render free-instance expectations

A free instance is suitable for a hackathon demonstration with platform limits. Render documents idle spin-down, delayed wake-up and an ephemeral server filesystem. Household state is browser-local, so the app does not depend on server-disk persistence. Open the service before judging and verify it is awake; do not add background polling merely to keep it running. Review [Render’s current free-service limitations](https://render.com/docs/free).

This deployment targets one instance. The request limiter is process-local and resets on restart. Explanation and chat share 20/minute, 100/day and 2 concurrent accepted generation requests per process. Add shared rate limiting and provider billing controls before scaling to multiple instances. Restarts reset the process budget; it is not a durable spending cap. See [SECURITY.md](SECURITY.md).

If the build fails, reproduce the exact `npm ci --include=dev && npm run build` command with Node 24.16.0 and inspect the first error. If the UI works but AI falls back, inspect the panel reason and `/api/health`; use [RUNBOOK.md](RUNBOOK.md) for the ordered checks. No hosted result is claimed until these steps are run against the real URL.
