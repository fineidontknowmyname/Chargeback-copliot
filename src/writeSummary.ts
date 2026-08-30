import "dotenv/config";
import * as fs from "fs";
import * as path from "path";
import { processDispute } from "./pipeline";
import { assembleEvidence, fetchOrderRecord } from "./evidence/assemble";
import { verifyGate } from "./gate/verify";
import { evaluatePreStoppingReasons } from "./gate/stopping";
import {
  AiOutputSummary,
  RawEvidenceSummary,
  RealOrMocked,
  buildCaseLabel,
  buildRawEvidence,
  deriveAiOutput,
  deriveGateTrace,
  deriveRealOrMocked,
  GateTraceStep,
} from "./summary/derive";
import { DisputePayload } from "./types";

const BATCH_PATH = path.join(__dirname, "../data/dispute_batch.json");
const SUMMARY_PATH = path.join(__dirname, "../data/summary.json");

export interface SummaryCase {
  case_id: string;
  label: string;
  status: "pass" | "escalated" | "error";
  respond_by: string;
  amount: number | null;
  raw_evidence: RawEvidenceSummary | null;
  gate_trace: GateTraceStep[];
  stopping_rule_triggered: string | null;
  ai_output: AiOutputSummary;
  real_or_mocked: RealOrMocked;
  error_message?: string;
}

export interface SummaryDocument {
  run_id: string;
  generated_at: string;
  batch_summary: {
    cases_processed: number;
    pass_count: number;
    fail_count: number;
    escalation_count: number;
    error_count: number;
    amount_auto_cleared: number;
    currency: "INR";
  };
  cases: SummaryCase[];
}

const NOT_APPLICABLE_REAL_OR_MOCKED: RealOrMocked = {
  dispute_event: "mocked",
  evidence_source: "mocked",
  gate: "real",
  ai_output: "not_applicable",
  razorpay_call: "stubbed",
};

function buildErrorCase(dispute: DisputePayload, errorMessage: string): SummaryCase {
  try {
    const evidence = assembleEvidence(dispute);
    const order = fetchOrderRecord(dispute.orderId);
    const gateResult = verifyGate(dispute, evidence, order);
    const preStoppingReasons = evaluatePreStoppingReasons(dispute, order, gateResult);

    return {
      case_id: dispute.disputeId,
      label: buildCaseLabel(dispute, gateResult, preStoppingReasons),
      status: "error",
      respond_by: dispute.respondBy,
      amount: order.amount,
      raw_evidence: buildRawEvidence(dispute, evidence, order),
      gate_trace: deriveGateTrace(gateResult),
      stopping_rule_triggered: preStoppingReasons.length > 0 ? preStoppingReasons.join("; ") : null,
      ai_output: { touchpoint: null, text: null, source_fields: [], grounded_claims: [] },
      real_or_mocked: NOT_APPLICABLE_REAL_OR_MOCKED,
      error_message: errorMessage,
    };
  } catch {
    return {
      case_id: dispute.disputeId,
      label: `Order ${dispute.orderId} — processing error`,
      status: "error",
      respond_by: dispute.respondBy,
      amount: null,
      raw_evidence: null,
      gate_trace: [],
      stopping_rule_triggered: null,
      ai_output: { touchpoint: null, text: null, source_fields: [], grounded_claims: [] },
      real_or_mocked: NOT_APPLICABLE_REAL_OR_MOCKED,
      error_message: errorMessage,
    };
  }
}

async function buildCaseEntry(dispute: DisputePayload): Promise<SummaryCase> {
  try {
    const result = await processDispute(dispute);
    const aiOutput = deriveAiOutput(result);
    return {
      case_id: dispute.disputeId,
      label: buildCaseLabel(dispute, result.decision.gateResult, result.decision.stoppingReasons),
      status: result.decision.action === "submit" ? "pass" : "escalated",
      respond_by: dispute.respondBy,
      amount: result.order.amount,
      raw_evidence: buildRawEvidence(dispute, result.evidence, result.order),
      gate_trace: deriveGateTrace(result.decision.gateResult),
      stopping_rule_triggered:
        result.decision.stoppingReasons.length > 0 ? result.decision.stoppingReasons.join("; ") : null,
      ai_output: aiOutput,
      real_or_mocked: deriveRealOrMocked(result, aiOutput),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[write-summary] dispute=${dispute.disputeId} failed: ${message}`);
    return buildErrorCase(dispute, summarizeErrorMessage(message));
  }
}

export function summarizeErrorMessage(message: string): string {
  const jsonStart = message.indexOf("{");
  if (jsonStart === -1) {
    return message.length > 200 ? `${message.slice(0, 200)}...` : message;
  }
  const prefix = message.slice(0, jsonStart).trim();
  try {
    const parsed = JSON.parse(message.slice(jsonStart));
    const innerMessage = parsed?.error?.message;
    if (typeof innerMessage === "string") {
      const short = innerMessage.split("\n")[0];
      return `${prefix} ${short}`.trim();
    }
  } catch {
    // not parseable JSON, fall through to truncation below
  }
  return message.length > 200 ? `${message.slice(0, 200)}...` : message;
}

export async function buildSummaryDocument(): Promise<SummaryDocument> {
  const disputes: DisputePayload[] = JSON.parse(fs.readFileSync(BATCH_PATH, "utf-8"));

  const cases: SummaryCase[] = [];
  for (const [index, dispute] of disputes.entries()) {
    console.log(`[write-summary] processing ${index + 1}/${disputes.length}: dispute=${dispute.disputeId}`);
    cases.push(await buildCaseEntry(dispute));
  }

  const passCount = cases.filter((c) => c.status === "pass").length;
  const escalationCount = cases.filter((c) => c.status === "escalated").length;
  const errorCount = cases.filter((c) => c.status === "error").length;
  const amountAutoCleared = cases
    .filter((c) => c.status === "pass")
    .reduce((sum, c) => sum + (c.amount ?? 0), 0);

  return {
    run_id: `real-run-${Date.now()}`,
    generated_at: new Date().toISOString(),
    batch_summary: {
      cases_processed: cases.length,
      pass_count: passCount,
      fail_count: 0,
      escalation_count: escalationCount,
      error_count: errorCount,
      amount_auto_cleared: amountAutoCleared,
      currency: "INR",
    },
    cases,
  };
}

export async function writeSummary(): Promise<void> {
  const document = await buildSummaryDocument();
  fs.writeFileSync(SUMMARY_PATH, JSON.stringify(document, null, 2) + "\n");
  console.log(`[write-summary] wrote ${document.cases.length} cases to ${SUMMARY_PATH}`);
}

if (require.main === module) {
  writeSummary().catch((err) => {
    console.error("[write-summary] crashed:", err);
    process.exit(1);
  });
}
