import { describe, expect, it } from "vitest";
import {
  buildCaseLabel,
  buildRawEvidence,
  deriveAiOutput,
  deriveGateTrace,
  deriveRealOrMocked,
  extractReasonFieldValues,
} from "./derive";
import { DisputePayload, Evidence, GateResult, OrderRecord } from "../types";
import { ProcessDisputeResult } from "../pipeline";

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

describe("deriveGateTrace", () => {
  it("marks all 3 rules pass on a clean result", () => {
    const gateResult: GateResult = { pass: true, reasons: [] };
    const trace = deriveGateTrace(gateResult);
    expect(trace).toHaveLength(3);
    expect(trace.every((step) => step.result === "pass")).toBe(true);
  });

  it("marks only the failing rule as fail, with its reason attached", () => {
    const gateResult: GateResult = {
      pass: false,
      reasons: ["delivery postdates dispute: delivered 2026-08-15T09:00:00.000Z, dispute filed 2026-08-10T10:00:00.000Z"],
    };
    const trace = deriveGateTrace(gateResult);
    const timing = trace.find((s) => s.rule === "delivery timing")!;
    expect(timing.result).toBe("fail");
    expect(timing.reason).toContain("delivery postdates dispute");
    expect(trace.find((s) => s.rule === "tracking ID match")!.result).toBe("pass");
    expect(trace.find((s) => s.rule === "required fields")!.result).toBe("pass");
  });

  it("joins multiple missing-field reasons into the single required-fields entry", () => {
    const gateResult: GateResult = {
      pass: false,
      reasons: ["missing trackingId", "missing carrier"],
    };
    const trace = deriveGateTrace(gateResult);
    const requiredFields = trace.find((s) => s.rule === "required fields")!;
    expect(requiredFields.result).toBe("fail");
    expect(requiredFields.reason).toContain("missing trackingId");
    expect(requiredFields.reason).toContain("missing carrier");
  });
});

describe("extractReasonFieldValues", () => {
  it("extracts both timestamps from a delivery-postdates reason", () => {
    const fields = extractReasonFieldValues(
      "delivery postdates dispute: delivered 2026-08-15T09:00:00.000Z, dispute filed 2026-08-10T10:00:00.000Z"
    );
    expect(fields).toEqual({
      deliveryTs: "2026-08-15T09:00:00.000Z",
      filedAt: "2026-08-10T10:00:00.000Z",
    });
  });

  it("extracts both tracking IDs from a mismatch reason", () => {
    const fields = extractReasonFieldValues("tracking ID mismatch: evidence has TRACK_A, order has TRACK_B");
    expect(fields).toEqual({ evidenceTrackingId: "TRACK_A", orderTrackingId: "TRACK_B" });
  });

  it("extracts the field name from a missing-field reason", () => {
    expect(extractReasonFieldValues("missing carrier")).toEqual({ missingField: "carrier" });
  });

  it("returns an empty object for an unrecognized reason format", () => {
    expect(extractReasonFieldValues("some unrelated reason")).toEqual({});
  });
});

describe("deriveAiOutput", () => {
  it("builds a narrative output for a submit decision", () => {
    const result: ProcessDisputeResult = {
      decision: { action: "submit", gateResult: { pass: true, reasons: [] }, stoppingReasons: [] },
      order,
      evidence,
      narrative: "Order order_1 was delivered by bluedart, tracking TRACK_1.",
    };
    const output = deriveAiOutput(result);
    expect(output.touchpoint).toBe("narrative");
    expect(output.grounded_claims.length).toBeGreaterThan(0);
  });

  it("builds a failure_explanation output for a normal gate-rule escalation", () => {
    const result: ProcessDisputeResult = {
      decision: {
        action: "exception_queue",
        gateResult: { pass: false, reasons: ["missing carrier"] },
        stoppingReasons: [],
      },
      order,
      evidence,
      escalation: {
        disputeId: "dp_1",
        orderId: "order_1",
        triggeredBy: "gate_rule",
        reasons: ["missing carrier"],
        explanation: "This defense could not be cleared: the carrier field is missing.",
        status: "pending_review",
      },
    };
    const output = deriveAiOutput(result);
    expect(output.touchpoint).toBe("failure_explanation");
  });

  it("returns no ai_output for a pre-gate stopping-rule case (AI never called)", () => {
    const result: ProcessDisputeResult = {
      decision: {
        action: "exception_queue",
        gateResult: { pass: true, reasons: [] },
        stoppingReasons: ["conflicting evidence: ..."],
      },
      order,
      evidence,
      escalation: {
        disputeId: "dp_1",
        orderId: "order_1",
        triggeredBy: "stopping_rule",
        reasons: ["conflicting evidence: ..."],
        explanation: "conflicting evidence: ...",
        status: "pending_review",
      },
    };
    const output = deriveAiOutput(result);
    expect(output.touchpoint).toBeNull();
  });

  it("still shows the rejected narrative for a claim-check stopping-rule case (AI was called)", () => {
    const result: ProcessDisputeResult = {
      decision: {
        action: "exception_queue",
        gateResult: { pass: true, reasons: [] },
        stoppingReasons: ["AI narrative failed claim-vs-fields check, not submitted"],
      },
      order,
      evidence,
      narrative: "A narrative missing the required fields.",
    };
    const output = deriveAiOutput(result);
    expect(output.touchpoint).toBe("narrative");
    expect(output.text).toBe("A narrative missing the required fields.");
  });
});

describe("deriveRealOrMocked", () => {
  it("marks ai_output real and razorpay_call real when both actually ran", () => {
    const result: ProcessDisputeResult = {
      decision: { action: "submit", gateResult: { pass: true, reasons: [] }, stoppingReasons: [] },
      order,
      evidence,
      narrative: "text",
      razorpayResult: { status: 200, body: {} },
    };
    const aiOutput = deriveAiOutput(result);
    expect(deriveRealOrMocked(result, aiOutput)).toEqual({
      dispute_event: "mocked",
      evidence_source: "mocked",
      gate: "real",
      ai_output: "real",
      razorpay_call: "real",
    });
  });

  it("marks ai_output not_applicable when the AI was never called", () => {
    const result: ProcessDisputeResult = {
      decision: {
        action: "exception_queue",
        gateResult: { pass: true, reasons: [] },
        stoppingReasons: ["conflicting evidence: ..."],
      },
      order,
      evidence,
    };
    const aiOutput = deriveAiOutput(result);
    expect(deriveRealOrMocked(result, aiOutput).ai_output).toBe("not_applicable");
  });
});

describe("buildCaseLabel", () => {
  it("labels a clean pass as auto-cleared", () => {
    expect(buildCaseLabel(dispute, { pass: true, reasons: [] }, [])).toBe("Order order_1 — auto-cleared");
  });

  it("labels a stopping-rule case distinctly from an ordinary gate fail", () => {
    expect(buildCaseLabel(dispute, { pass: true, reasons: [] }, ["conflicting evidence: ..."])).toBe(
      "Order order_1 — stopping rule triggered"
    );
  });

  it("labels an ordinary gate fail with the specific rule that failed", () => {
    expect(buildCaseLabel(dispute, { pass: false, reasons: ["missing carrier"] }, [])).toBe(
      "Order order_1 — required fields failed"
    );
  });
});

describe("buildRawEvidence", () => {
  it("maps real Evidence/OrderRecord/DisputePayload fields faithfully, without inventing data", () => {
    const raw = buildRawEvidence(dispute, evidence, order);
    expect(raw.order_record.order_id).toBe("order_1");
    expect(raw.tracking_record.awb_number).toBe("TRACK_1");
    expect(raw.tracking_record.scan_log).toEqual([{ status: "Delivered", ts: "2026-08-05T09:00:00.000Z" }]);
    expect(raw.dispute_record.respond_by).toBe("2026-08-20T10:00:00.000Z");
    expect(raw.comms_snippet).toBeNull();
  });

  it("includes reported_tracking_id only when the dispute actually carries one", () => {
    const withReported: DisputePayload = { ...dispute, reportedTrackingId: "TRACK_OTHER" };
    const raw = buildRawEvidence(withReported, evidence, order);
    expect(raw.dispute_record.reported_tracking_id).toBe("TRACK_OTHER");

    const without = buildRawEvidence(dispute, evidence, order);
    expect(without.dispute_record.reported_tracking_id).toBeUndefined();
  });
});
