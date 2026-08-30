import "dotenv/config";
import * as fs from "fs";
import * as path from "path";
import { processDispute } from "./pipeline";
import { DisputePayload } from "./types";

const BATCH_PATH = path.join(__dirname, "../data/dispute_batch.json");

export interface BatchMetrics {
  casesInBatch: number;
  casesProcessed: number;
  passCount: number;
  passRate: number;
  amountAutoCleared: number;
  escalationCount: number;
  gateRuleEscalations: number;
  stoppingRuleEscalations: number;
  escalationReasons: string[];
  errors: { disputeId: string; orderId: string; message: string }[];
}

export async function runBatch(): Promise<BatchMetrics> {
  const disputes: DisputePayload[] = JSON.parse(fs.readFileSync(BATCH_PATH, "utf-8"));

  const metrics: BatchMetrics = {
    casesInBatch: disputes.length,
    casesProcessed: 0,
    passCount: 0,
    passRate: 0,
    amountAutoCleared: 0,
    escalationCount: 0,
    gateRuleEscalations: 0,
    stoppingRuleEscalations: 0,
    escalationReasons: [],
    errors: [],
  };

  for (const [index, dispute] of disputes.entries()) {
    console.log(`[batch] processing ${index + 1}/${disputes.length}: dispute=${dispute.disputeId}`);
    try {
      const result = await processDispute(dispute);
      metrics.casesProcessed += 1;

      if (result.decision.action === "submit") {
        metrics.passCount += 1;
        metrics.amountAutoCleared += result.order.amount;
      } else {
        metrics.escalationCount += 1;
        if (result.escalation?.triggeredBy === "stopping_rule") {
          metrics.stoppingRuleEscalations += 1;
        } else {
          metrics.gateRuleEscalations += 1;
        }
        metrics.escalationReasons.push(
          ...(result.decision.stoppingReasons.length > 0
            ? result.decision.stoppingReasons
            : result.decision.gateResult.reasons)
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[batch] dispute=${dispute.disputeId} failed: ${message}`);
      metrics.errors.push({ disputeId: dispute.disputeId, orderId: dispute.orderId, message });
    }
  }

  metrics.passRate = metrics.casesProcessed > 0 ? metrics.passCount / metrics.casesProcessed : 0;
  return metrics;
}

export function printBatchSummary(metrics: BatchMetrics): void {
  console.log("\n[batch-summary]");
  console.log(`cases in batch:          ${metrics.casesInBatch}`);
  console.log(`cases processed:         ${metrics.casesProcessed}`);
  console.log(
    `pass rate:               ${(metrics.passRate * 100).toFixed(1)}% (${metrics.passCount}/${metrics.casesProcessed})`
  );
  console.log(`amount auto-cleared:     ₹${metrics.amountAutoCleared}`);
  console.log(
    `escalations:             ${metrics.escalationCount} (gate rule: ${metrics.gateRuleEscalations}, stopping rule: ${metrics.stoppingRuleEscalations})`
  );
  console.log(`escalation reasons:`);
  for (const reason of metrics.escalationReasons) {
    console.log(`  - ${reason}`);
  }
  if (metrics.errors.length > 0) {
    console.log(`errors (excluded from the metrics above): ${metrics.errors.length}`);
    for (const error of metrics.errors) {
      console.log(`  - ${error.disputeId} (order ${error.orderId}): ${error.message}`);
    }
  }
}

if (require.main === module) {
  runBatch()
    .then(printBatchSummary)
    .catch((err) => {
      console.error("[batch] crashed:", err);
      process.exit(1);
    });
}
