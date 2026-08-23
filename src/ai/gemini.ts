const GEMINI_MODEL = "gemini-2.5-flash";
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
const MAX_RETRY_WAIT_MS = 20000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryDelayMs(errorBody: string): number | null {
  try {
    const parsed = JSON.parse(errorBody);
    const retryInfo = parsed?.error?.details?.find(
      (d: any) => d["@type"] === "type.googleapis.com/google.rpc.RetryInfo"
    );
    const match = /^(\d+(?:\.\d+)?)s$/.exec(retryInfo?.retryDelay ?? "");
    return match ? Math.ceil(parseFloat(match[1]) * 1000) : null;
  } catch {
    return null;
  }
}

async function callGeminiOnce(apiKey: string, prompt: string): Promise<{ ok: true; text: string } | { ok: false; status: number; body: string }> {
  const response = await fetch(GEMINI_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        maxOutputTokens: 200,
        thinkingConfig: { thinkingBudget: 0 },
      },
    }),
  });

  if (!response.ok) {
    return { ok: false, status: response.status, body: await response.text() };
  }

  const data = (await response.json()) as any;
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof text !== "string") {
    throw new Error(`Gemini API returned no text: ${JSON.stringify(data)}`);
  }

  return { ok: true, text: text.trim() };
}

export async function callGemini(prompt: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("[gemini] GEMINI_API_KEY is not set");
    throw new Error("GEMINI_API_KEY is not set");
  }

  console.log(`[gemini] request: model=${GEMINI_MODEL} promptChars=${prompt.length}`);

  const first = await callGeminiOnce(apiKey, prompt);
  if (first.ok) {
    console.log(`[gemini] response: responseChars=${first.text.length}`);
    return first.text;
  }
  console.error(`[gemini] request failed: status=${first.status}`);

  const retryDelayMs = first.status === 429 ? parseRetryDelayMs(first.body) : null;
  if (retryDelayMs === null || retryDelayMs > MAX_RETRY_WAIT_MS) {
    throw new Error(`Gemini API error ${first.status}: ${first.body}`);
  }

  console.warn(`[gemini] rate limited, retrying once after ${retryDelayMs}ms`);
  await sleep(retryDelayMs);

  const second = await callGeminiOnce(apiKey, prompt);
  if (second.ok) {
    console.log(`[gemini] retry response: responseChars=${second.text.length}`);
    return second.text;
  }
  console.error(`[gemini] retry failed: status=${second.status}`);
  throw new Error(`Gemini API error ${second.status}: ${second.body}`);
}
