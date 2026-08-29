import { describe, expect, it } from "vitest";
import {
  detectConflictingEvidence,
  detectMassFieldFailure,
  evaluatePreStoppingReasons,
} from "./stopping";
import { verifyGate } from "./verify";
import { DisputePayload, Evidence, OrderRecord } from "../types";

const order: OrderRecord = { orderId: "order_1", trackingId: "TRACK_1", amount: 1000 };

const dispute: DisputePayload = {
  disputeId: "dp_1",
  orderId: "order_1",
  filedAt: "2026-08-10T10:00:00.000Z",
  respondBy: "2026-08-20T10:00:00.000Z",
  reasonCode: "item_not_delivered",
};

describe("detectConflictingEvidence", () => {
  it("returns null when the dispute doesn't report a tracking ID", () => {
    expect(detectConflictingEvidence(dispute, order)).toBeNull();
  });

  it("returns null when the reported tracking ID matches the order's", () => {
    expect(detectConflictingEvidence({ ...dispute, reportedTrackingId: "TRACK_1" }, order)).toBeNull();
  });

  it("flags a conflict when the reported tracking ID differs from the order's", () => {
    const reason = detectConflictingEvidence({ ...dispute, reportedTrackingId: "TRACK_OTHER" }, order);
    expect(reason).toContain("conflicting evidence");
    expect(reason).toContain("TRACK_OTHER");
    expect(reason).toContain("TRACK_1");
  });
});

describe("detectMassFieldFailure", () => {
  it("returns null when fewer than all required fields are missing", () => {
    const gateResult = { pass: false, reasons: ["missing carrier"] };
    expect(detectMassFieldFailure(gateResult)).toBeNull();
  });

  it("flags malformed input when all required fields are missing", () => {
    const gateResult = {
      pass: false,
      reasons: ["missing trackingId", "missing deliveryTs", "missing carrier", "missing proofOfDeliveryUrl"],
    };
    expect(detectMassFieldFailure(gateResult)).toContain("malformed input");
  });
});

describe("evaluatePreStoppingReasons", () => {
  it("combines conflict and mass-failure detection, ignoring a normal single-rule gate failure", () => {
    const evidence: Evidence = {
      orderId: "order_1",
      trackingId: "TRACK_WRONG",
      deliveryTs: "2026-08-05T09:00:00.000Z",
      carrier: "bluedart",
      proofOfDeliveryUrl: "https://example.invalid/pod.pdf",
    };
    const gateResult = verifyGate(dispute, evidence, order);
    expect(evaluatePreStoppingReasons(dispute, order, gateResult)).toEqual([]);
  });

  it("fires when the dispute's reported tracking ID conflicts with the order's, even on an otherwise clean gate pass", () => {
    const evidence: Evidence = {
      orderId: "order_1",
      trackingId: "TRACK_1",
      deliveryTs: "2026-08-05T09:00:00.000Z",
      carrier: "bluedart",
      proofOfDeliveryUrl: "https://example.invalid/pod.pdf",
    };
    const conflictDispute = { ...dispute, reportedTrackingId: "TRACK_OTHER" };
    const gateResult = verifyGate(conflictDispute, evidence, order);
    expect(gateResult.pass).toBe(true);
    const reasons = evaluatePreStoppingReasons(conflictDispute, order, gateResult);
    expect(reasons).toHaveLength(1);
    expect(reasons[0]).toContain("conflicting evidence");
  });
});
