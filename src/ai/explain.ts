import { GateFailureReason } from "../types";

export function explainGateFailure(reasons: GateFailureReason[]): string {
  return `STUB explanation: routed to exception queue for: ${reasons.join(", ")}`;
}
