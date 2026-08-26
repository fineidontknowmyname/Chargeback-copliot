# Chargeback Copilot

A verified evidence pipeline for UPI chargeback defense. Built for Track 03
(AI Revenue Recovery) as a 10-day hackathon build.

## What this is

A deterministic verify gate decides, with zero AI involvement, whether a
merchant's evidence for an "item not delivered" dispute is strong enough to
submit — and if not, why. AI only ever writes prose: a defense narrative on
pass, or a plain-language explanation on fail. AI never makes a pass/fail/
submit decision, and never sees evidence the gate hasn't already cleared.

**Real:** the verify gate, Gemini 2.5 Flash for both AI touchpoints, and
Razorpay's test-mode Disputes API.
**Mocked:** the triggering dispute webhook and the order/delivery database
(synthetic fixtures standing in for a real store).

## Setup

```
npm install
cp .env.example .env
```

Fill in `.env`:

```
RAZORPAY_KEY_ID=       # Razorpay test-mode key ID
RAZORPAY_KEY_SECRET=   # Razorpay test-mode key secret
GEMINI_API_KEY=        # Google Gemini API key
```

## Quick start

```
npm test                    # offline sanity check — expect "34 passed"
npm run dev                 # starts the server on :4001
```
Then, in a browser: **http://localhost:4001/** — the Ops Console.
Or, from another terminal: `curl -X POST http://localhost:4001/webhook/dispute`
— response is the routing decision (`action: "submit"` or `"exception_queue"`);
the full trace (gate rules, AI output, Razorpay response) prints in the
`dev` terminal, not in the response body.

`{"error":"pipeline_failed"}` back means check the `dev` terminal — almost
always a Gemini/Razorpay API issue (see the quota note below), not a code bug.

## Running it

| Command | What it does | Real API calls? |
|---|---|---|
| `npm test` | Unit test suite — gate, stopping rules, escalation, AI/Razorpay clients (mocked). | No |
| `npm run dev` | Starts the Express server: `POST /webhook/dispute` + serves the Ops Console at `/`. Auto-restarts on file changes. Port 4001 (`PORT=xxxx` to override). | Yes, per request |
| `npm run demo` | Runs the one mocked webhook dispute through the full pipeline once, prints the trace. | Yes, ~1 call |
| `npm run batch` | Runs all 9 fixtures in `data/dispute_batch.json`, prints aggregate metrics (pass rate, ₹ auto-cleared, escalation counts/reasons). | Yes, up to ~7 calls |
| `npm run showcase` | A fail-case trace + a pass-case trace + the full batch summary, timed — the live demo script. | Yes, up to ~9 calls |
| `npm run build` / `npm run start` | Compile to `dist/`, then run the compiled server. | Yes, per request |

### Testing the webhook with Postman

1. `npm run dev`
2. `POST http://localhost:4001/webhook/dispute`, no body required
3. Response is the routing decision; the full trace prints in the server's
   terminal, not in Postman.

## Known constraint: Gemini free-tier quota

The free tier for `gemini-2.5-flash` caps at **20 requests/day** and
**5 requests/minute**. `npm run batch`/`npm run showcase` can each need
up to ~9 real Gemini calls, so heavy iteration in a single day will hit
the daily cap — this shows up as a clean `Gemini API error 429` in the
logs, not a crash. `gemini.ts` retries once on a short rate-limit delay,
but can't do anything about the daily quota resetting. For reliable demo
timing, use a paid tier or a fresh API key.

## Project layout

```
/src/webhook    dispute webhook receiver (mocked trigger)
/src/evidence   evidence + order lookup from the synthetic DB
/src/gate       deterministic verify gate + stopping rules — no AI/network imports, ever
/src/ai         the two AI touchpoints (narrative, explanation) + the Gemini client
/src/razorpay   Disputes API client (contest-with-evidence)
/src/escalation structured escalation records for routed-away cases
/src/trace      human-readable audit trace formatting
/data           synthetic order/delivery/dispute fixtures
/public         Ops Console (static HTML/CSS/JS, no build step) — served at `/` by `npm run dev`
```

`src/pipeline.ts`'s `processDispute()` is the single entry point every
runner (webhook, demo, batch, showcase) shares.

The Ops Console reads `/data/summary.json` (real if present, a labeled
placeholder otherwise) and is read-only — no forms, no filters, click a
case row to expand its trace.
