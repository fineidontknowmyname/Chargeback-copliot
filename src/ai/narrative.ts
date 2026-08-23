import { Evidence } from "../types";
import { callGemini } from "./gemini";
import { narrativeTraceableToFields } from "./claim-check";

export interface NarrativeResult {
  narrative: string;
  traceableToFields: boolean;
}

export async function generateDefenseNarrative(clearedFields: Evidence): Promise<NarrativeResult> {
  const narrative = await callGemini(buildNarrativePrompt(clearedFields));
  const traceableToFields = narrativeTraceableToFields(narrative, clearedFields);

  if (!traceableToFields) {
    console.warn(
      `[ai-claim-check] narrative may reference facts outside gate-cleared fields: "${narrative}"`
    );
  }

  return { narrative, traceableToFields };
}

function buildNarrativePrompt(fields: Evidence): string {
  return [
    'You are drafting a chargeback defense narrative for a merchant contesting an "item not delivered" dispute on Razorpay.',
    "Use ONLY the facts listed below. Do not invent, assume, or add any date, ID, name, or claim that is not explicitly given.",
    "Write 2-4 sentences of prose for a human reviewer, stating that the item was delivered before the dispute was filed and citing the tracking ID and carrier as proof.",
    "",
    "Facts:",
    `- Order ID: ${fields.orderId}`,
    `- Tracking ID: ${fields.trackingId}`,
    `- Carrier: ${fields.carrier}`,
    `- Delivery timestamp: ${fields.deliveryTs}`,
    `- Proof of delivery: ${fields.proofOfDeliveryUrl}`,
  ].join("\n");
}
