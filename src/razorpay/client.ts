const RAZORPAY_BASE_URL = "https://api.razorpay.com/v1";

function authHeader(): string {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    console.error("[razorpay] RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not set");
    throw new Error("RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not set");
  }
  return "Basic " + Buffer.from(`${keyId}:${keySecret}`).toString("base64");
}

export interface RazorpayResponse {
  status: number;
  body: unknown;
}

export async function contestWithEvidence(disputeId: string, narrative: string): Promise<RazorpayResponse> {
  console.log(`[razorpay] contest request: disputeId=${disputeId} narrativeChars=${narrative.length}`);

  const response = await fetch(`${RAZORPAY_BASE_URL}/disputes/${disputeId}/contest`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: authHeader(),
    },
    body: JSON.stringify({
      evidence: {
        explanation_letter: narrative,
      },
    }),
  });

  const body = await response.json().catch(() => undefined);
  console.log(`[razorpay] contest response: disputeId=${disputeId} status=${response.status}`);
  return { status: response.status, body };
}

export async function logToExceptionQueue(disputeId: string, explanation: string): Promise<{ status: "logged" }> {
  console.log(`[exception-queue] dispute=${disputeId} explanation="${explanation}"`);
  return { status: "logged" };
}
