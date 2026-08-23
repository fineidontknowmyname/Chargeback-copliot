import { GateFailureReason } from "../types";
import { callGemini } from "./gemini";

export async function explainGateFailure(reasons: GateFailureReason[]): Promise<string> {
  return callGemini(buildExplanationPrompt(reasons));
}

function buildExplanationPrompt(reasons: GateFailureReason[]): string {
  return [
    "A merchant's chargeback defense was routed to an exception queue because it failed one or more automated verification rules.",
    "Use ONLY the rule failure reasons listed below. Do not invent, assume, or add any date, ID, name, or claim that is not explicitly given.",
    "Write 1-3 sentences of plain language for a merchant's operations team, naming the exact rule(s) that failed and the specific contradiction in the data. Do not write a generic rejection message.",
    "",
    "Rule failure reasons:",
    ...reasons.map((reason) => `- ${reason}`),
  ].join("\n");
}
