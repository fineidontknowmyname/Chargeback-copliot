import { deriveGroundedClaims, GroundedClaim } from "../ai/claim-check";
import { ProcessDisputeResult } from "../pipeline";
import { DisputePayload, Evidence, GateResult, OrderRecord } from "../types";

export interface GateTraceStep {
  rule: string;
  result: "pass" | "fail";
  reason: string | null;
}

const RULE_DEFS: { rule: string; matches: (reason: string) => boolean }[] = [
  { rule: "delivery timing", matches: (r) => r.startsWith("delivery postdates dispute") },
  { rule: "tracking ID match", matches: (r) => r.startsWith("tracking ID mismatch") },
  { rule: "required fields", matches: (r) => r.startsWith("missing ") },
];

export function deriveGateTrace(gateResult: GateResult): GateTraceStep[] {
  return RULE_DEFS.map(({ rule, matches }) => {
    const matching = gateResult.reasons.filter(matches);
    return { rule, result: matching.length > 0 ? "fail" : "pass", reason: matching.length > 0 ? matching.join("; ") : null };
  });
}

export function extractReasonFieldValues(reason: string): Record<string, string> {
  const postdateMatch = reason.match(/^delivery postdates dispute: delivered (\S+), dispute filed (\S+)$/);
  if (postdateMatch) {
    return { deliveryTs: postdateMatch[1], filedAt: postdateMatch[2] };
  }
  const mismatchMatch = reason.match(/^tracking ID mismatch: evidence has (\S+), order has (\S+)$/);
  if (mismatchMatch) {
    return { evidenceTrackingId: mismatchMatch[1], orderTrackingId: mismatchMatch[2] };
  }
  const missingMatch = reason.match(/^missing (\S+)$/);
  if (missingMatch) {
    return { missingField: missingMatch[1] };
  }
  return {};
}

export interface AiOutputSummary {
  touchpoint: "narrative" | "failure_explanation" | null;
  text: string | null;
  source_fields: string[];
  grounded_claims: GroundedClaim[];
}

function buildNarrativeOutput(narrative: string, evidence: Evidence): AiOutputSummary {
  const fields: Record<string, string> = {
    orderId: evidence.orderId,
    trackingId: evidence.trackingId,
    carrier: evidence.carrier,
    deliveryTs: evidence.deliveryTs,
    proofOfDeliveryUrl: evidence.proofOfDeliveryUrl,
  };
  return {
    touchpoint: "narrative",
    text: narrative,
    source_fields: Object.keys(fields),
    grounded_claims: deriveGroundedClaims(narrative, fields),
  };
}

function buildExplanationOutput(explanation: string, gateReasons: string[]): AiOutputSummary {
  const fields = gateReasons.reduce<Record<string, string>>(
    (acc, reason) => ({ ...acc, ...extractReasonFieldValues(reason) }),
    {}
  );
  return {
    touchpoint: "failure_explanation",
    text: explanation,
    source_fields: Object.keys(fields).length > 0 ? Object.keys(fields) : ["gate_trace[].reason"],
    grounded_claims: deriveGroundedClaims(explanation, fields),
  };
}

export function deriveAiOutput(result: ProcessDisputeResult): AiOutputSummary {
  if (result.decision.action === "submit" && result.narrative) {
    return buildNarrativeOutput(result.narrative, result.evidence);
  }

  if (result.decision.stoppingReasons.length > 0) {
    if (result.narrative) {
      return buildNarrativeOutput(result.narrative, result.evidence);
    }
    return { touchpoint: null, text: null, source_fields: [], grounded_claims: [] };
  }

  if (result.escalation?.explanation) {
    return buildExplanationOutput(result.escalation.explanation, result.decision.gateResult.reasons);
  }

  return { touchpoint: null, text: null, source_fields: [], grounded_claims: [] };
}

export interface RealOrMocked {
  dispute_event: "mocked";
  evidence_source: "mocked";
  gate: "real";
  ai_output: "real" | "not_applicable";
  razorpay_call: "real" | "stubbed";
}

export function deriveRealOrMocked(result: ProcessDisputeResult, aiOutput: AiOutputSummary): RealOrMocked {
  return {
    dispute_event: "mocked",
    evidence_source: "mocked",
    gate: "real",
    ai_output: aiOutput.touchpoint !== null ? "real" : "not_applicable",
    razorpay_call: result.razorpayResult ? "real" : "stubbed",
  };
}

export function buildCaseLabel(dispute: DisputePayload, gateResult: GateResult, stoppingReasons: string[]): string {
  if (stoppingReasons.length > 0) {
    return `Order ${dispute.orderId} — stopping rule triggered`;
  }
  if (gateResult.pass) {
    return `Order ${dispute.orderId} — auto-cleared`;
  }
  const failedRule = deriveGateTrace(gateResult).find((step) => step.result === "fail");
  return `Order ${dispute.orderId} — ${failedRule ? `${failedRule.rule} failed` : "escalated"}`;
}

export interface RawEvidenceSummary {
  order_record: { order_id: string; tracking_id: string; amount: number };
  tracking_record: {
    awb_number: string;
    carrier: string | null;
    scan_log: { status: string; ts: string }[];
    proof_of_delivery_url: string | null;
  };
  dispute_record: {
    filed_at: string;
    respond_by: string;
    reason_code: string;
    reported_tracking_id?: string;
  };
  comms_snippet: null;
}

export function buildRawEvidence(dispute: DisputePayload, evidence: Evidence, order: OrderRecord): RawEvidenceSummary {
  return {
    order_record: {
      order_id: order.orderId,
      tracking_id: order.trackingId,
      amount: order.amount,
    },
    tracking_record: {
      awb_number: evidence.trackingId,
      carrier: evidence.carrier || null,
      scan_log: evidence.deliveryTs ? [{ status: "Delivered", ts: evidence.deliveryTs }] : [],
      proof_of_delivery_url: evidence.proofOfDeliveryUrl || null,
    },
    dispute_record: {
      filed_at: dispute.filedAt,
      respond_by: dispute.respondBy,
      reason_code: dispute.reasonCode,
      ...(dispute.reportedTrackingId ? { reported_tracking_id: dispute.reportedTrackingId } : {}),
    },
    comms_snippet: null,
  };
}
