import { receiveDisputeWebhook } from "./webhook/receiver";
import { assembleEvidence } from "./evidence/assemble";
import { verifyGate } from "./gate/verify";
import { routeOnGateResult } from "./gate/route";
import { generateDefenseNarrative } from "./ai/narrative";
import { explainGateFailure } from "./ai/explain";
import { contestWithEvidence, logToExceptionQueue } from "./razorpay/client";
import { RoutingDecision } from "./types";

// Runs one dispute through webhook -> evidence -> gate -> routing decision.
// The AI/Razorpay steps after routing are stubbed this slice but wired at the
// correct boundary: AI only ever receives gate-cleared fields, gate stays pure.
export async function runPipeline(): Promise<RoutingDecision> {
  const dispute = receiveDisputeWebhook();
  const evidence = assembleEvidence(dispute);

  const gateResult = verifyGate(dispute, evidence);
  const decision = routeOnGateResult(gateResult);

  console.log(
    `[gate] dispute=${dispute.disputeId} inputs=${JSON.stringify({ dispute, evidence })} ` +
      `pass=${gateResult.pass} reasons=${JSON.stringify(gateResult.reasons)} routing=${decision.action}`
  );

  if (decision.action === "submit") {
    const narrative = generateDefenseNarrative(evidence);
    await contestWithEvidence(dispute.disputeId, narrative);
    console.log(`[route] dispute=${dispute.disputeId} action=submit narrative="${narrative}"`);
  } else {
    const explanation = explainGateFailure(decision.gateResult.reasons);
    await logToExceptionQueue(dispute.disputeId, explanation);
    console.log(`[route] dispute=${dispute.disputeId} action=exception_queue explanation="${explanation}"`);
  }

  return decision;
}
