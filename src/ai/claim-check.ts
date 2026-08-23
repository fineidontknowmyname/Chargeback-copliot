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
