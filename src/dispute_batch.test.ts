import { describe, expect, it } from "vitest";
import * as fs from "fs";
import * as path from "path";
import { DisputePayload } from "./types";

const BATCH_PATH = path.join(__dirname, "../data/dispute_batch.json");

describe("dispute_batch.json fixture integrity", () => {
  const disputes: DisputePayload[] = JSON.parse(fs.readFileSync(BATCH_PATH, "utf-8"));

  it("has between 8 and 12 cases", () => {
    expect(disputes.length).toBeGreaterThanOrEqual(8);
    expect(disputes.length).toBeLessThanOrEqual(12);
  });

  it("every case carries a present, correctly-typed respondBy", () => {
    for (const dispute of disputes) {
      expect(typeof dispute.respondBy).toBe("string");
      expect(new Date(dispute.respondBy).toString()).not.toBe("Invalid Date");
    }
  });

  it("at least one case sits near the RuPay-1065-style ~5-day respond-by window", () => {
    const fiveDaysMs = 5 * 24 * 60 * 60 * 1000;
    const toleranceMs = 1 * 24 * 60 * 60 * 1000;
    const hasTightWindow = disputes.some((dispute) => {
      const windowMs = new Date(dispute.respondBy).getTime() - new Date(dispute.filedAt).getTime();
      return Math.abs(windowMs - fiveDaysMs) <= toleranceMs;
    });
    expect(hasTightWindow).toBe(true);
  });
});
