import { describe, expect, it } from "vitest";
import { summarizeErrorMessage } from "./writeSummary";

describe("summarizeErrorMessage", () => {
  it("extracts just the first line of the nested error.message from a Gemini-style error body", () => {
    const raw = `Gemini API error 429: ${JSON.stringify({
      error: {
        code: 429,
        message: "You exceeded your current quota.\nPlease retry in 21s.",
        status: "RESOURCE_EXHAUSTED",
        details: [{ "@type": "type.googleapis.com/google.rpc.Help", links: [] }],
      },
    })}`;
    const summary = summarizeErrorMessage(raw);
    expect(summary).toBe("Gemini API error 429: You exceeded your current quota.");
    expect(summary).not.toContain("RESOURCE_EXHAUSTED");
    expect(summary).not.toContain("google.rpc.Help");
  });

  it("truncates a long message with no embedded JSON instead of leaving it unbounded", () => {
    const raw = "x".repeat(500);
    const summary = summarizeErrorMessage(raw);
    expect(summary.length).toBeLessThan(210);
    expect(summary.endsWith("...")).toBe(true);
  });

  it("passes short plain messages through unchanged", () => {
    expect(summarizeErrorMessage("network timeout")).toBe("network timeout");
  });
});
