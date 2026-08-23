import "dotenv/config";
import * as fs from "fs";
import * as path from "path";
import { processDispute } from "./pipeline";
import { formatCaseTrace } from "./trace/format";
import { runBatch, printBatchSummary } from "./runBatch";
import { DisputePayload } from "./types";

const BATCH_PATH = path.join(__dirname, "../data/dispute_batch.json");

async function main() {
  const start = Date.now();
  const disputes: DisputePayload[] = JSON.parse(fs.readFileSync(BATCH_PATH, "utf-8"));

  const xCase = disputes.find((d) => d.disputeId === "dp_batch_postdate_001");
  const cleanCase = disputes.find((d) => d.disputeId === "dp_batch_clean_002");
  if (!xCase || !cleanCase) {
    throw new Error("showcase fixtures not found in dispute_batch.json");
  }

  console.log("\n### CASE 1: X's fixture (delivery postdates dispute) ###");
  const xResult = await processDispute(xCase);
  console.log(formatCaseTrace(xCase, xResult));

  console.log("\n### CASE 2: clean-pass fixture ###");
  const cleanResult = await processDispute(cleanCase);
  console.log(formatCaseTrace(cleanCase, cleanResult));

  console.log("\n### BATCH SUMMARY (all 9 fixtures) ###");
  const metrics = await runBatch();
  printBatchSummary(metrics);

  const elapsedSeconds = ((Date.now() - start) / 1000).toFixed(1);
  console.log(`\n[showcase] total elapsed: ${elapsedSeconds}s`);
}

main().catch((err) => {
  console.error("[showcase] crashed:", err);
  process.exit(1);
});
