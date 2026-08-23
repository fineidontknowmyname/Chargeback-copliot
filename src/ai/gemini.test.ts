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
});
