import { afterEach, describe, expect, it, vi } from "vitest";
import { contestWithEvidence, logToExceptionQueue } from "./client";

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
});

describe("contestWithEvidence", () => {
  it("throws if Razorpay credentials are not set", async () => {
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    await expect(contestWithEvidence("dp_1", "narrative")).rejects.toThrow(
      "RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET"
    );
  });

  it("sends Basic auth built from the key id/secret and returns the status/body", async () => {
    process.env.RAZORPAY_KEY_ID = "key_id";
    process.env.RAZORPAY_KEY_SECRET = "key_secret";
    const fetchMock = vi.fn().mockResolvedValue({
      status: 400,
      json: async () => ({ error: { description: "dispute not found" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await contestWithEvidence("dp_1", "narrative");

    expect(result).toEqual({ status: 400, body: { error: { description: "dispute not found" } } });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.razorpay.com/v1/disputes/dp_1/contest");
    expect(init.headers.Authorization).toBe(
      "Basic " + Buffer.from("key_id:key_secret").toString("base64")
    );
    expect(JSON.parse(init.body)).toEqual({ evidence: { explanation_letter: "narrative" } });
  });
});

describe("logToExceptionQueue", () => {
  it("logs without calling Razorpay", async () => {
    const result = await logToExceptionQueue("dp_1", "explanation");
    expect(result).toEqual({ status: "logged" });
  });
});
