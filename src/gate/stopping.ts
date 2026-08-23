import { DisputePayload, GateResult, OrderRecord } from "../types";
import { REQUIRED_FIELDS } from "./verify";

export function detectConflictingEvidence(dispute: DisputePayload, order: OrderRecord): string | null {
  if (dispute.reportedTrackingId && dispute.reportedTrackingId !== order.trackingId) {
    return `conflicting evidence: dispute reports tracking ID ${dispute.reportedTrackingId}, order DB has ${order.trackingId}`;
  }
  return null;
}

export function detectMassFieldFailure(gateResult: GateResult): string | null {
  const missingCount = gateResult.reasons.filter((r) => r.startsWith("missing ")).length;
  if (missingCount >= REQUIRED_FIELDS.length) {
    return `malformed input: all ${REQUIRED_FIELDS.length} required fields missing simultaneously`;
  }
  return null;
}

export function evaluatePreStoppingReasons(
  dispute: DisputePayload,
  order: OrderRecord,
  gateResult: GateResult
): string[] {
  return [detectConflictingEvidence(dispute, order), detectMassFieldFailure(gateResult)].filter(
    (reason): reason is string => reason !== null
  );
}

export function stopReasonForClaimCheckFailure(narrative: string): string {
  return `AI narrative failed claim-vs-fields check, not submitted: "${narrative}"`;
}
