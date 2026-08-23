import { receiveDisputeWebhook } from "./webhook/receiver";
import { assembleEvidence, fetchOrderRecord } from "./evidence/assemble";
import { verifyGate } from "./gate/verify";
import { routeOnGateResult } from "./gate/route";
import { generateDefenseNarrative } from "./ai/narrative";
import { explainGateFailure } from "./ai/explain";
import { contestWithEvidence, logToExceptionQueue } from "./razorpay/client";
import { RoutingDecision } from "./types";

export async function runPipeline(): Promise<RoutingDecision> {
  const dispute = receiveDisputeWebhook();
  const evidence = assembleEvidence(dispute);
  const order = fetchOrderRecord(dispute.orderId);

  const gateResult = verifyGate(dispute, evidence, order);
  const decision = routeOnGateResult(gateResult);

  console.log(
    `[gate] dispute=${dispute.disputeId} inputs=${JSON.stringify({ dispute, evidence })} ` +
      `pass=${gateResult.pass} reasons=${JSON.stringify(gateResult.reasons)} routing=${decision.action}`
  );

  if (decision.action === "submit") {
    const narrative = await generateDefenseNarrative(evidence);
    const razorpayResult = await contestWithEvidence(dispute.disputeId, narrative);
    console.log(
      `[route] dispute=${dispute.disputeId} action=submit narrative="${narrative}" ` +
        `razorpay_status=${razorpayResult.status} razorpay_body=${JSON.stringify(razorpayResult.body)}`
    );
  } else {
    const explanation = await explainGateFailure(decision.gateResult.reasons);
    await logToExceptionQueue(dispute.disputeId, explanation);
    console.log(`[route] dispute=${dispute.disputeId} action=exception_queue explanation="${explanation}"`);
  }

  return decision;
}
