import { describe, expect, it } from "vitest";
import { formatCaseTrace } from "./format";
import { ProcessDisputeResult } from "../pipeline";
import { DisputePayload, Evidence, OrderRecord } from "../types";

const dispute: DisputePayload = {
  disputeId: "dp_1",
  orderId: "order_1",
  filedAt: "2026-08-10T10:00:00.000Z",
  respondBy: "2026-08-20T10:00:00.000Z",
  reasonCode: "item_not_delivered",
};

const order: OrderRecord = { orderId: "order_1", trackingId: "TRACK_1", amount: 1000 };

const evidence: Evidence = {
  orderId: "order_1",
  trackingId: "TRACK_1",
  deliveryTs: "2026-08-05T09:00:00.000Z",
  carrier: "bluedart",
  proofOfDeliveryUrl: "https://example.invalid/pod.pdf",
};

describe("formatCaseTrace", () => {
  it("renders a submit-path trace with the narrative and Razorpay result", () => {
    const result: ProcessDisputeResult = {
      decision: { action: "submit", gateResult: { pass: true, reasons: [] }, stoppingReasons: [] },
      order,
      evidence,
      narrative: "The item was delivered.",
      razorpayResult: { status: 404, body: { message: "no Route matched" } },
    };
    const trace = formatCaseTrace(dispute, result);
    expect(trace).toContain("dp_1");
    expect(trace).toContain("PASS");
    expect(trace).toContain("SUBMIT");
    expect(trace).toContain("The item was delivered.");
    expect(trace).toContain("status=404");
    expect(trace).toContain(`Respond by: ${dispute.respondBy}`);
  });

  it("renders an exception-queue trace with gate reasons and escalation", () => {
    const result: ProcessDisputeResult = {
      decision: {
        action: "exception_queue",
        gateResult: { pass: false, reasons: ["delivery postdates dispute: ..."] },
        stoppingReasons: [],
      },
      order,
      evidence,
      escalation: {
        disputeId: "dp_1",
        orderId: "order_1",
        triggeredBy: "gate_rule",
        reasons: ["delivery postdates dispute: ..."],
        explanation: "explanation text",
        status: "pending_review",
      },
    };
    const trace = formatCaseTrace(dispute, result);
    expect(trace).toContain("FAIL");
    expect(trace).toContain("delivery postdates dispute");
    expect(trace).toContain("EXCEPTION_QUEUE");
    expect(trace).toContain("triggered by gate_rule");
    expect(trace).toContain("explanation text");
  });

  it("renders triggered stopping rules distinctly from gate reasons", () => {
    const result: ProcessDisputeResult = {
      decision: {
        action: "exception_queue",
        gateResult: { pass: true, reasons: [] },
        stoppingReasons: ["conflicting evidence: ..."],
      },
      order,
      evidence,
    };
    const trace = formatCaseTrace(dispute, result);
    expect(trace).toContain("Stopping rules: TRIGGERED");
    expect(trace).toContain("conflicting evidence");
  });
});
