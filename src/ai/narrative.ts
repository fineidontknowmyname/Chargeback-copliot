import { Evidence } from "../types";

// AI touchpoint 1 (pass path). Receives ONLY gate-cleared structured fields —
// never raw evidence, never unverified dispute metadata (CLAUDE.md conventions).
// STUB: slice 4 — replace with a real LLM call generating the defense narrative.
export function generateDefenseNarrative(clearedFields: Evidence): string {
  return `STUB narrative: order ${clearedFields.orderId} delivered via ${clearedFields.carrier} on ${clearedFields.deliveryTs}.`;
}
