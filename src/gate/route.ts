import { GateResult, RoutingDecision } from "../types";

// Deterministic routing off the gate result. No AI/network imports — same
// purity constraint as verify.ts.
export function routeOnGateResult(gateResult: GateResult): RoutingDecision {
  if (gateResult.pass) {
    return { action: "submit", gateResult };
  }
  return { action: "exception_queue", gateResult };
}
