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

## Running it

| Command | What it does |
|---|---|
| `npm run dev` | Starts the Express webhook server (`POST /webhook/dispute`), auto-restarts on file changes. Port 3000 by default — pass `PORT=xxxx` if that's taken. |
| `npm run demo` | Runs the single mocked webhook dispute through the full pipeline once, prints the trace to the console. |
| `npm run batch` | Runs all 9 fixtures in `data/dispute_batch.json` through the pipeline and prints aggregate metrics (pass rate, ₹ auto-cleared, escalation counts/reasons). |
| `npm run showcase` | Runs a fail-case trace, a pass-case trace, and the full batch summary in one sequence — the live demo script. |
| `npm run build` | Compiles to `dist/`. |
| `npm run start` | Runs the compiled server from `dist/` (run `build` first). |
| `npm test` | Runs the unit test suite (no network calls, no API keys needed). |

`demo`, `batch`, `showcase`, and the webhook server all make real Gemini and
Razorpay API calls. `npm test` does not — it's fully offline.

### Testing the webhook with Postman

1. `PORT=4001 npm run dev`
2. `POST http://localhost:4001/webhook/dispute`, no body required
3. The response is the routing decision (`submit` or `exception_queue`);
   the full trace (gate reasons, AI output, Razorpay response) prints in
   the server's terminal, not in the Postman response.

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
```

`src/pipeline.ts`'s `processDispute()` is the single entry point every
runner (webhook, demo, batch, showcase) shares.
