import { describe, expect, it } from "vitest";
import { findDeliveryEvidence, findOrderRecord } from "./store";
import { verifyGate } from "../gate/verify";
import { DisputePayload } from "../types";

describe("synthetic evidence store", () => {
  it("sources evidence and order records from the data files", () => {
    const evidence = findDeliveryEvidence("order_stub_001");
    const order = findOrderRecord("order_stub_001");
    expect(evidence.trackingId).toBe("TRACK_STUB_001");
    expect(order.trackingId).toBe("TRACK_STUB_001");
  });

  it("throws for an orderId with no DB row", () => {
    expect(() => findDeliveryEvidence("does_not_exist")).toThrow();
    expect(() => findOrderRecord("does_not_exist")).toThrow();
  });

  it("changing which DB row backs the evidence changes the gate outcome", () => {
    const cleanDispute: DisputePayload = {
      disputeId: "dp_test_clean",
      orderId: "order_stub_001",
      filedAt: "2026-08-20T10:00:00.000Z",
      respondBy: "2026-08-30T10:00:00.000Z",
      reasonCode: "item_not_delivered",
    };
    const cleanResult = verifyGate(
      cleanDispute,
      findDeliveryEvidence("order_stub_001"),
      findOrderRecord("order_stub_001")
    );
    expect(cleanResult.pass).toBe(true);

    const xDispute: DisputePayload = {
      disputeId: "dp_test_x",
      orderId: "order_x_001",
      filedAt: "2026-08-10T10:00:00.000Z",
      respondBy: "2026-08-20T10:00:00.000Z",
      reasonCode: "item_not_delivered",
    };
    const xResult = verifyGate(
      xDispute,
      findDeliveryEvidence("order_x_001"),
      findOrderRecord("order_x_001")
    );
    expect(xResult.pass).toBe(false);
    expect(xResult.reasons.some((r) => r.startsWith("delivery postdates dispute"))).toBe(true);
  });
});
