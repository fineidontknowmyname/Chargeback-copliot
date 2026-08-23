import { DisputePayload, EscalationRecord, EscalationTrigger, GateResult } from "../types";

export function buildEscalationRecord(
  dispute: DisputePayload,
  gateResult: GateResult,
  stoppingReasons: string[],
  explanation: string
): EscalationRecord {
  const triggeredBy: EscalationTrigger = stoppingReasons.length > 0 ? "stopping_rule" : "gate_rule";
  const reasons = stoppingReasons.length > 0 ? stoppingReasons : gateResult.reasons;

  return {
    disputeId: dispute.disputeId,
    orderId: dispute.orderId,
    triggeredBy,
    reasons,
    explanation,
    status: "pending_review",
  };
}

export function logEscalation(record: EscalationRecord): void {
  console.log(
    `[escalation] dispute=${record.disputeId} triggeredBy=${record.triggeredBy} ` +
      `reasons=${JSON.stringify(record.reasons)} status=${record.status} explanation="${record.explanation}"`
  );
}
