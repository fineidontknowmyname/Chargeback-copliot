import { afterEach, describe, expect, it, vi } from "vitest";
import { callGemini } from "./gemini";

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.GEMINI_API_KEY;
});

describe("callGemini", () => {
  it("throws if GEMINI_API_KEY is not set", async () => {
    delete process.env.GEMINI_API_KEY;
    await expect(callGemini("prompt")).rejects.toThrow("GEMINI_API_KEY");
  });

  it("extracts and trims text from a successful response", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: "  generated narrative  " }] } }],
        }),
      })
    );
    const result = await callGemini("prompt");
    expect(result).toBe("generated narrative");
  });

  it("throws on a non-ok response", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        text: async () => "server error",
      })
    );
    await expect(callGemini("prompt")).rejects.toThrow("Gemini API error 500");
  });

  it("throws when the response has no text", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ candidates: [] }),
      })
    );
    await expect(callGemini("prompt")).rejects.toThrow("Gemini API returned no text");
  });

  it("retries once after a 429 with a short retryDelay, then succeeds", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    const rateLimitBody = JSON.stringify({
      error: {
        details: [{ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "0s" }],
      },
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 429, text: async () => rateLimitBody })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ candidates: [{ content: { parts: [{ text: "retried result" }] } }] }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const result = await callGemini("prompt");
    expect(result).toBe("retried result");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not retry a 429 whose suggested delay exceeds the retry cap", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    const rateLimitBody = JSON.stringify({
      error: {
        details: [{ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "53s" }],
      },
    });
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 429, text: async () => rateLimitBody });
    vi.stubGlobal("fetch", fetchMock);

    await expect(callGemini("prompt")).rejects.toThrow("Gemini API error 429");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("throws if the retry also fails", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    const rateLimitBody = JSON.stringify({
      error: {
        details: [{ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "0s" }],
      },
    });
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 429, text: async () => rateLimitBody });
    vi.stubGlobal("fetch", fetchMock);

    await expect(callGemini("prompt")).rejects.toThrow("Gemini API error 429");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
