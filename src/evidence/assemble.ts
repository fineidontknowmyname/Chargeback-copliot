import { DisputePayload, Evidence } from "../types";

// STUB: slice 3 — replace with a real lookup against the synthetic order/delivery DB.
// Hardcoded fake evidence for slice 1; deliberately unrelated to gate rule content
// since the gate itself is still stubbed to always pass this slice.
export function assembleEvidence(dispute: DisputePayload): Evidence {
  return {
    orderId: dispute.orderId,
    trackingId: "TRACK_STUB_001",
    deliveryTs: "2026-08-15T09:00:00.000Z",
    carrier: "stub-carrier",
    proofOfDeliveryUrl: "https://example.invalid/pod/stub.pdf",
  };
}
