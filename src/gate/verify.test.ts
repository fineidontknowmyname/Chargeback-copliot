import { describe, expect, it } from "vitest";
import { verifyGate } from "./verify";
import { receiveDisputeWebhook } from "../webhook/receiver";
import { DisputePayload, Evidence, OrderRecord } from "../types";

const dispute: DisputePayload = {
  disputeId: "dp_x_001",
  orderId: "order_x_001",
  filedAt: "2026-08-10T10:00:00.000Z",
  respondBy: "2026-08-20T10:00:00.000Z",
  reasonCode: "item_not_delivered",
};

const order: OrderRecord = {
  orderId: "order_x_001",
  trackingId: "TRACK_X_001",
  amount: 2199,
};

const cleanEvidence: Evidence = {
  orderId: "order_x_001",
  trackingId: "TRACK_X_001",
  deliveryTs: "2026-08-05T09:00:00.000Z",
  carrier: "bluedart",
  proofOfDeliveryUrl: "https://example.invalid/pod/x.pdf",
};

describe("verifyGate", () => {
  it("passes a clean fixture with no reasons", () => {
    const result = verifyGate(dispute, cleanEvidence, order);
    expect(result.pass).toBe(true);
    expect(result.reasons).toEqual([]);
  });

  it("fails X's fixture when delivery postdates the dispute", () => {
    const xEvidence: Evidence = {
      ...cleanEvidence,
      deliveryTs: "2026-08-15T09:00:00.000Z",
    };
    const result = verifyGate(dispute, xEvidence, order);
    expect(result.pass).toBe(false);
    expect(result.reasons).toContain(
      `delivery postdates dispute: delivered ${xEvidence.deliveryTs}, dispute filed ${dispute.filedAt}`
    );
  });

  it("fails when the evidence tracking ID doesn't match the order's", () => {
    const mismatchedEvidence: Evidence = {
      ...cleanEvidence,
      trackingId: "TRACK_WRONG_001",
    };
    const result = verifyGate(dispute, mismatchedEvidence, order);
    expect(result.pass).toBe(false);
    expect(result.reasons).toContain(
      `tracking ID mismatch: evidence has ${mismatchedEvidence.trackingId}, order has ${order.trackingId}`
    );
  });

  it("does not false-positive a tracking mismatch on clean evidence", () => {
    const result = verifyGate(dispute, cleanEvidence, order);
    expect(result.reasons.some((r) => r.startsWith("tracking ID mismatch"))).toBe(false);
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

describe("respondBy fixture coverage", () => {
  it("X's fixture carries a present, correctly-typed respondBy", () => {
    expect(typeof dispute.respondBy).toBe("string");
    expect(new Date(dispute.respondBy).toString()).not.toBe("Invalid Date");
  });

  it("the clean-pass webhook fixture carries a present, correctly-typed respondBy", () => {
    const cleanPassDispute = receiveDisputeWebhook();
    expect(typeof cleanPassDispute.respondBy).toBe("string");
    expect(new Date(cleanPassDispute.respondBy).toString()).not.toBe("Invalid Date");
  });
});
