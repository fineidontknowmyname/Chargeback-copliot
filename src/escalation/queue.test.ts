import { describe, expect, it } from "vitest";
import { buildEscalationRecord } from "./queue";
import { DisputePayload, GateResult } from "../types";

const dispute: DisputePayload = {
  disputeId: "dp_1",
  orderId: "order_1",
  filedAt: "2026-08-10T10:00:00.000Z",
  respondBy: "2026-08-20T10:00:00.000Z",
  reasonCode: "item_not_delivered",
};

describe("buildEscalationRecord", () => {
  it("marks a case as gate_rule-triggered when there are no stopping reasons", () => {
    const gateResult: GateResult = { pass: false, reasons: ["missing carrier"] };
    const record = buildEscalationRecord(dispute, gateResult, [], "explanation text");
    expect(record.triggeredBy).toBe("gate_rule");
    expect(record.reasons).toEqual(["missing carrier"]);
    expect(record.status).toBe("pending_review");
  });

  it("marks a case as stopping_rule-triggered and uses the stopping reasons", () => {
    const gateResult: GateResult = { pass: true, reasons: [] };
    const record = buildEscalationRecord(dispute, gateResult, ["conflicting evidence: ..."], "explanation text");
    expect(record.triggeredBy).toBe("stopping_rule");
    expect(record.reasons).toEqual(["conflicting evidence: ..."]);
  });
});
