import { Evidence } from "../types";

function stripMarkdownEscapes(text: string): string {
  return text.replace(/\\([_*`\\])/g, "$1");
}

export function narrativeTraceableToFields(narrative: string, fields: Evidence): boolean {
  const lower = stripMarkdownEscapes(narrative).toLowerCase();
  return [fields.orderId, fields.trackingId, fields.carrier].every((value) =>
    lower.includes(value.toLowerCase())
  );
}

export interface GroundedClaim {
  claim: string;
  field: string;
  value: string;
}

export function deriveGroundedClaims(narrative: string, fields: Record<string, string>): GroundedClaim[] {
  const normalized = stripMarkdownEscapes(narrative);
  const lower = normalized.toLowerCase();

  return Object.entries(fields)
    .filter(([, value]) => value && lower.includes(value.toLowerCase()))
    .map(([field, value]) => ({ claim: value, field, value }));
}
