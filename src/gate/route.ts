import { GateResult, RoutingDecision } from "../types";

export function routeOnGateResult(gateResult: GateResult): RoutingDecision {
  if (gateResult.pass) {
    return { action: "submit", gateResult };
  }
  return { action: "exception_queue", gateResult };
}
