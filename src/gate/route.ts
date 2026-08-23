import { GateResult, RoutingDecision } from "../types";

export function routeOnGateResult(gateResult: GateResult, preStoppingReasons: string[] = []): RoutingDecision {
  if (preStoppingReasons.length > 0) {
    return { action: "exception_queue", gateResult, stoppingReasons: preStoppingReasons };
  }
  if (gateResult.pass) {
    return { action: "submit", gateResult, stoppingReasons: [] };
  }
  return { action: "exception_queue", gateResult, stoppingReasons: [] };
}
