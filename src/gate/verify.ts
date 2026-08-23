import { DisputePayload, Evidence, GateResult } from "../types";

// Verify gate — deterministic only. NO network calls, NO LLM/AI imports, ever.
// STUB: slice 2 — replace with the real 3 rules (delivery timing, tracking ID
// match, required fields) from CLAUDE.md's "Verify gate rules". This slice
// always passes so the end-to-end skeleton can be demoed and depth added later.
export function verifyGate(dispute: DisputePayload, evidence: Evidence): GateResult {
  return { pass: true, reasons: [] };
}
