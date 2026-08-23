import { GateFailureReason } from "../types";

// AI touchpoint 2 (fail path). Receives ONLY the gate's structured failure
// reasons — never raw evidence, never unverified dispute metadata. Must name
// the specific tripped rule, not a generic rejection (CLAUDE.md invariant).
// STUB: slice 5 — replace with a real LLM call generating the plain-language explanation.
export function explainGateFailure(reasons: GateFailureReason[]): string {
  return `STUB explanation: routed to exception queue for: ${reasons.join(", ")}`;
}
