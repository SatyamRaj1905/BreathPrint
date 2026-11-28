# Security boundaries

## Scope and data

BreathPrint is a single-instance hackathon assistant without user accounts, a server database or public posting. It accepts bounded enum/numeric profile settings and optional chat questions of at most 500 characters. City selection and optional sensitivity preferences remain in browser storage. Plan explanations send coarse settings and trusted action facts to Gemini. Chat additionally sends the current question, a topic identifier and relevant trusted facts; free text can contain whatever the user types, so the interface explicitly asks users to omit private information. There are no dedicated name, address, medical-history or geolocation fields.

An explicit AI request transmits the validated profile to this app’s server; app code does not persist requests. Provider grounding omits the raw profile and a separate city field. This cannot remove private details a user includes in their question. Chat stores at most six exchanges in browser memory, sends no full transcript and does not use localStorage for messages. Clear removes the conversation; close/clear/profile changes cancel obsolete requests and ignore stale results. The browser-local profile is not encrypted and is accessible to people using the same browser profile. There is no visitor credential or provider-key input or cross-device synchronization.

## Secrets and provider access

- `GEMINI_API_KEY` exists only in server environment configuration. `.env.local` is ignored; `.env.example` contains blank values.
- The fixed `gemini-3.1-flash-lite` adapter uses a server-side request header, not a query-string key. `server-only` protects infrastructure imports, and the architecture gate checks browser/server boundaries.
- Production live generation requires an exact HTTPS `APP_ORIGIN` and the owner’s server key. Same-origin visitors can request explanations without a code. Visitors never receive the provider key. Requests are strictly schema-validated, streamed within byte/time bounds and subject to shared process quotas.
- Health exposes only model/readiness booleans. Public errors omit stacks, credentials and provider messages. Do not add prompt or environment dumps to production logs.

Google’s free tier may use content to improve products and imposes account/project limits. Session-only storage describes this application, not Google’s retention policy. Avoid supplying sensitive details. See the [official model pricing and data-use table](https://ai.google.dev/gemini-api/docs/models/gemini-3.1-flash-lite), [quota documentation](https://ai.google.dev/gemini-api/docs/rate-limits) and [Gemini terms](https://ai.google.dev/gemini-api/terms).

## API and resource limits

`src/server/guard.ts` rejects mismatched origins, unsupported content type, invalid JSON, unknown schema fields and out-of-range values. Bodies are streamed with a 4,096-byte plan-request cap or 8,192-byte chat cap and a 3-second read deadline; declared length does not replace the streaming limit. `body.ts` rejects invalid UTF-8 and cancels oversized reads.

The plan and chat routes share one generation limiter: at most 20 accepted requests per minute, 100 per UTC day and two simultaneous requests in one process. Each can make at most two provider attempts, sharing an 8-second deadline. Prompt size is capped at 6,000 UTF-8 bytes, output at 1,024 tokens, and the provider envelope at 16,384 bytes. Generated output must match a narrow runtime schema. Chat sources and topic identifiers are selected deterministically; unsupported topics and medical-treatment questions do not invoke the model. Cancellation and stale-response protection prevent an obsolete result from replacing current state.

The limiter is deliberately process-local, not distributed; restarts reset it and multiple instances would each have their own allowance. Chat questions are untrusted text within a bounded FAQ context. Prompt instructions and runtime schemas limit authority, but cannot prove generated semantic correctness or fully detect prompt injection. No credentials, system secrets or tools are provided to the model. The origin check protects normal browser flows; it is not authentication, because non-browser clients can forge that header. Add distributed quota enforcement before scaling. Up to two provider attempts can occur per accepted generation; the daily app limit therefore bounds attempts at 200 per process/day, not across restarts. App limits are not a Google billing cap and do not guarantee a free quota will accept every request. There is no unbounded output cache or background polling.

## Content and browser headers

React renders user and generated fields as text. No arbitrary HTML or Markdown execution is used. Gemini cannot alter the AQI, safety cards, calculations, completion state or downloaded action facts. Schema validation constrains structure and identifiers; it does not prove every generated sentence is factually correct, so output is labeled and the deterministic cards remain the authority.

`next.config.ts` applies CSP, anti-framing, nosniff, no-referrer, permissions and HSTS headers. Production CSP restricts resource origins to self and forbids framing, while allowing inline scripts/styles required by this implementation. Only `NODE_ENV=development` additionally enables `'unsafe-eval'` for React debug stack reconstruction and WebSocket schemes for hot reload; production, test and unset environments keep both permissions blocked. This follows [Next.js CSP guidance](https://nextjs.org/docs/app/guides/content-security-policy). It therefore does not provide nonce-based inline-script isolation. No external fonts, analytics or image hosts are needed by the dashboard.

## Reproduce checks

```bash
npm run lint
npm run type-check
npm run architecture:check
npm test
npm run audit:prod
```

Provider and handler tests cover unauthorized configuration, request bounds, origins, malformed/blocked output, throttling, retry and timeout behavior. Inspect production headers with `curl -I` against the actual deployed origin. Before sharing source, inspect ignored files and search production browser chunks for a known canary secret; do not place real credentials in command arguments or output. Final audit and secret-boundary evidence belongs in `JUDGING.md`; no hosted security review is implied by local checks.

If a key leaks, revoke it in Google AI Studio, replace the Render secret, redeploy and review provider usage. Never paste a provider key into a webpage field or share it with visitors.

## Final local evidence

29 November 2026: full release gate and production audit passed with **zero known production advisories**. A clean production build using a non-secret provider-key canary was scanned: neither canary nor server secret variable names appeared in 10 browser JavaScript chunks. Production-browser integration verifies guards and headers. These checks do not validate a real Gemini credential or the future hosted origin. See `JUDGING.md` for verification limits and the disclosed development-toolchain maintenance item.

Both response contracts enforce a shared generation-provenance invariant, preventing fallback output from being labeled as Gemini generation. The shared browser transport also enforces a 16,384-byte streamed response cap and one ten-second fetch/read deadline; abort, oversized and malformed responses keep canonical fallbacks. These browser checks complement server bounds. Source URLs are chosen from a typed canonical catalog, not generated markup.
