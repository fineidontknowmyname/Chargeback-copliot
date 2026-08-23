// STUB: slice 6 — replace with real Razorpay Disputes API calls (test mode):
// fetch / accept / contest-with-evidence. This slice never makes a network call.
export async function contestWithEvidence(disputeId: string, narrative: string): Promise<{ status: "stubbed" }> {
  return { status: "stubbed" };
}

export async function logToExceptionQueue(disputeId: string, explanation: string): Promise<{ status: "stubbed" }> {
  return { status: "stubbed" };
}
