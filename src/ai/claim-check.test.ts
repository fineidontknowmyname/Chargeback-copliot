import { describe, expect, it } from "vitest";
import { narrativeTraceableToFields } from "./claim-check";
import { Evidence } from "../types";

const fields: Evidence = {
  orderId: "order_1",
  trackingId: "TRACK_1",
  deliveryTs: "2026-08-15T09:00:00.000Z",
  carrier: "bluedart",
  proofOfDeliveryUrl: "https://example.invalid/pod.pdf",
};

describe("narrativeTraceableToFields", () => {
  it("passes when the narrative mentions orderId, trackingId, and carrier", () => {
    const narrative = "Order order_1 was delivered by bluedart, tracking TRACK_1, before the dispute was filed.";
    expect(narrativeTraceableToFields(narrative, fields)).toBe(true);
  });

  it("fails when a required field is missing from the narrative", () => {
    const narrative = "The item was delivered before the dispute was filed.";
    expect(narrativeTraceableToFields(narrative, fields)).toBe(false);
  });

  it("tolerates markdown-escaped underscores from the model output", () => {
    const narrative = "Order order\\_1 was delivered by bluedart, tracking TRACK\\_1, before the dispute was filed.";
    expect(narrativeTraceableToFields(narrative, fields)).toBe(true);
  });
});
