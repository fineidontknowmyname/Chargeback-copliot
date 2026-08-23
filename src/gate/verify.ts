import { DisputePayload, Evidence, GateResult, OrderRecord } from "../types";

export const REQUIRED_FIELDS: (keyof Evidence)[] = [
  "trackingId",
  "deliveryTs",
  "carrier",
  "proofOfDeliveryUrl",
];

export function verifyGate(
  dispute: DisputePayload,
  evidence: Evidence,
  order: OrderRecord
): GateResult {
  const reasons: string[] = [];

  if (new Date(evidence.deliveryTs).getTime() > new Date(dispute.filedAt).getTime()) {
    reasons.push(
      `delivery postdates dispute: delivered ${evidence.deliveryTs}, dispute filed ${dispute.filedAt}`
    );
  }

  if (evidence.trackingId !== order.trackingId) {
    reasons.push(
      `tracking ID mismatch: evidence has ${evidence.trackingId}, order has ${order.trackingId}`
    );
  }

  for (const field of REQUIRED_FIELDS) {
    if (!evidence[field]) {
      reasons.push(`missing ${field}`);
    }
  }

  return { pass: reasons.length === 0, reasons };
}
