import { describe, expect, it } from "vitest";
import { verifyGate } from "./verify";
import { DisputePayload, Evidence, OrderRecord } from "../types";

const dispute: DisputePayload = {
  disputeId: "dp_priya_001",
  orderId: "order_priya_001",
  filedAt: "2026-08-10T10:00:00.000Z",
  reasonCode: "item_not_delivered",
};

const order: OrderRecord = {
  orderId: "order_priya_001",
  trackingId: "TRACK_PRIYA_001",
};

const cleanEvidence: Evidence = {
  orderId: "order_priya_001",
  trackingId: "TRACK_PRIYA_001",
  deliveryTs: "2026-08-05T09:00:00.000Z",
  carrier: "bluedart",
  proofOfDeliveryUrl: "https://example.invalid/pod/priya.pdf",
};

describe("verifyGate", () => {
  it("passes a clean fixture with no reasons", () => {
    const result = verifyGate(dispute, cleanEvidence, order);
    expect(result.pass).toBe(true);
    expect(result.reasons).toEqual([]);
  });

  it("fails Priya's fixture when delivery postdates the dispute", () => {
    const priyaEvidence: Evidence = {
      ...cleanEvidence,
      deliveryTs: "2026-08-15T09:00:00.000Z",
    };
    const result = verifyGate(dispute, priyaEvidence, order);
    expect(result.pass).toBe(false);
    expect(result.reasons).toContain("delivery postdates dispute");
  });

  it("fails when the evidence tracking ID doesn't match the order's", () => {
    const mismatchedEvidence: Evidence = {
      ...cleanEvidence,
      trackingId: "TRACK_WRONG_001",
    };
    const result = verifyGate(dispute, mismatchedEvidence, order);
    expect(result.pass).toBe(false);
    expect(result.reasons).toContain("tracking ID mismatch");
  });

  it("does not false-positive a tracking mismatch on clean evidence", () => {
    const result = verifyGate(dispute, cleanEvidence, order);
    expect(result.reasons).not.toContain("tracking ID mismatch");
  });

  it("fails when a required field is missing", () => {
    const incompleteEvidence: Evidence = {
      ...cleanEvidence,
      carrier: "",
    };
    const result = verifyGate(dispute, incompleteEvidence, order);
    expect(result.pass).toBe(false);
    expect(result.reasons).toContain("missing carrier");
  });

  it("does not false-positive a missing field on clean evidence", () => {
    const result = verifyGate(dispute, cleanEvidence, order);
    expect(result.reasons.some((r) => r.startsWith("missing "))).toBe(false);
  });
});
