import { receiveDisputeWebhook } from "./webhook/receiver";
import { assembleEvidence, fetchOrderRecord } from "./evidence/assemble";
import { verifyGate } from "./gate/verify";
import { routeOnGateResult } from "./gate/route";
import { evaluatePreStoppingReasons, stopReasonForClaimCheckFailure } from "./gate/stopping";
import { generateDefenseNarrative } from "./ai/narrative";
import { explainGateFailure } from "./ai/explain";
import { contestWithEvidence, logToExceptionQueue, RazorpayResponse } from "./razorpay/client";
import { buildEscalationRecord, logEscalation } from "./escalation/queue";
import { DisputePayload, EscalationRecord, Evidence, OrderRecord, RoutingDecision } from "./types";

export interface ProcessDisputeResult {
  decision: RoutingDecision;
  order: OrderRecord;
  evidence: Evidence;
  narrative?: string;
  razorpayResult?: RazorpayResponse;
  escalation?: EscalationRecord;
}

export async function processDispute(dispute: DisputePayload): Promise<ProcessDisputeResult> {
  const evidence = assembleEvidence(dispute);
  const order = fetchOrderRecord(dispute.orderId);

  const gateResult = verifyGate(dispute, evidence, order);
  const preStoppingReasons = evaluatePreStoppingReasons(dispute, order, gateResult);
  let decision = routeOnGateResult(gateResult, preStoppingReasons);

  console.log(
    `[gate] dispute=${dispute.disputeId} inputs=${JSON.stringify({ dispute, evidence })} ` +
      `pass=${gateResult.pass} reasons=${JSON.stringify(gateResult.reasons)} routing=${decision.action} ` +
      `stoppingReasons=${JSON.stringify(decision.stoppingReasons)}`
  );

  if (decision.action === "submit") {
    const { narrative, traceableToFields } = await generateDefenseNarrative(evidence);

    if (!traceableToFields) {
      const stoppingReasons = [stopReasonForClaimCheckFailure()];
      decision = { action: "exception_queue", gateResult, stoppingReasons };
      const explanation = `${stoppingReasons[0]}: narrative was "${narrative}"`;
      const escalation = buildEscalationRecord(dispute, gateResult, stoppingReasons, explanation);
      logEscalation(escalation);
      await logToExceptionQueue(dispute.disputeId, explanation);
      console.log(`[route] dispute=${dispute.disputeId} action=exception_queue (stopped pre-submission)`);
      return { decision, order, evidence, narrative, escalation };
    }

    const razorpayResult = await contestWithEvidence(dispute.disputeId, narrative);
    console.log(
      `[route] dispute=${dispute.disputeId} action=submit narrative="${narrative}" ` +
        `razorpay_status=${razorpayResult.status} razorpay_body=${JSON.stringify(razorpayResult.body)}`
    );
    return { decision, order, evidence, narrative, razorpayResult };
  }

  const explanation =
    decision.stoppingReasons.length > 0
      ? decision.stoppingReasons.join("; ")
      : await explainGateFailure(decision.gateResult.reasons);
  await logToExceptionQueue(dispute.disputeId, explanation);
  const escalation = buildEscalationRecord(dispute, gateResult, decision.stoppingReasons, explanation);
  logEscalation(escalation);
  console.log(`[route] dispute=${dispute.disputeId} action=exception_queue explanation="${explanation}"`);
  return { decision, order, evidence, escalation };
}

export async function runPipeline(): Promise<RoutingDecision> {
  const dispute = receiveDisputeWebhook();
  const result = await processDispute(dispute);
  return result.decision;
}
