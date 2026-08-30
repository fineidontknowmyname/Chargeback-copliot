import { describe, expect, it } from "vitest";
import { deriveGroundedClaims, narrativeTraceableToFields } from "./claim-check";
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

describe("deriveGroundedClaims", () => {
  it("returns one entry per field whose value actually appears in the narrative", () => {
    const narrative = "Order order_1 was delivered by bluedart, tracking TRACK_1.";
    const claims = deriveGroundedClaims(narrative, {
      orderId: "order_1",
      trackingId: "TRACK_1",
      carrier: "bluedart",
      proofOfDeliveryUrl: "https://example.invalid/pod.pdf",
    });
    const groundedFields = claims.map((c) => c.field).sort();
    expect(groundedFields).toEqual(["carrier", "orderId", "trackingId"]);
  });

  it("omits fields whose value doesn't appear in the narrative", () => {
    const narrative = "The item was delivered before the dispute was filed.";
    const claims = deriveGroundedClaims(narrative, { orderId: "order_1", carrier: "bluedart" });
    expect(claims).toEqual([]);
  });

  it("tolerates markdown-escaped underscores the same way narrativeTraceableToFields does", () => {
    const narrative = "Order order\\_1 was delivered by bluedart.";
    const claims = deriveGroundedClaims(narrative, { orderId: "order_1" });
    expect(claims).toEqual([{ claim: "order_1", field: "orderId", value: "order_1" }]);
  });

  it("skips empty field values instead of matching them against everything", () => {
    const narrative = "Some narrative text.";
    const claims = deriveGroundedClaims(narrative, { carrier: "" });
    expect(claims).toEqual([]);
  });
});
