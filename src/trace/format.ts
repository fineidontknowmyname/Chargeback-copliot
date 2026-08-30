import { DisputePayload } from "../types";
import { ProcessDisputeResult } from "../pipeline";

const DIVIDER = "=".repeat(64);

export function formatCaseTrace(dispute: DisputePayload, result: ProcessDisputeResult): string {
  const lines: string[] = [
    DIVIDER,
    `Dispute: ${dispute.disputeId}  (order ${dispute.orderId})`,
    `Respond by: ${dispute.respondBy}  (filed ${dispute.filedAt})`,
    "-".repeat(64),
  ];

  const gateResult = result.decision.gateResult;
  if (gateResult.pass) {
    lines.push("Gate rules:     PASS (all 3 rules cleared)");
  } else {
    lines.push("Gate rules:     FAIL");
    for (const reason of gateResult.reasons) {
      lines.push(`  - ${reason}`);
    }
  }

  if (result.decision.stoppingReasons.length > 0) {
    lines.push("Stopping rules: TRIGGERED");
    for (const reason of result.decision.stoppingReasons) {
      lines.push(`  - ${reason}`);
    }
  } else {
    lines.push("Stopping rules: none triggered");
  }

  lines.push(`Routing:        ${result.decision.action.toUpperCase()}`);

  if (result.decision.action === "submit" && result.narrative) {
    lines.push(`AI narrative:   "${result.narrative}"`);
    if (result.razorpayResult) {
      lines.push(
        `Razorpay:       status=${result.razorpayResult.status} body=${JSON.stringify(result.razorpayResult.body)}`
      );
    }
  }

  if (result.escalation) {
    lines.push(`Escalation:     status=${result.escalation.status} (triggered by ${result.escalation.triggeredBy})`);
    lines.push(`Explanation:    "${result.escalation.explanation}"`);
  }

  lines.push(DIVIDER);
  return lines.join("\n");
}
