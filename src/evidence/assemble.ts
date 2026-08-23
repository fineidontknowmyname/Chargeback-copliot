import { DisputePayload, Evidence, OrderRecord } from "../types";

export function assembleEvidence(dispute: DisputePayload): Evidence {
  return {
    orderId: dispute.orderId,
    trackingId: "TRACK_STUB_001",
    deliveryTs: "2026-08-15T09:00:00.000Z",
    carrier: "stub-carrier",
    proofOfDeliveryUrl: "https://example.invalid/pod/stub.pdf",
  };
}

export function fetchOrderRecord(orderId: string): OrderRecord {
  return {
    orderId,
    trackingId: "TRACK_STUB_001",
  };
}
