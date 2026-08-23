import { DisputePayload, Evidence, GateResult } from "../types";

export function verifyGate(dispute: DisputePayload, evidence: Evidence): GateResult {
  return { pass: true, reasons: [] };
}
