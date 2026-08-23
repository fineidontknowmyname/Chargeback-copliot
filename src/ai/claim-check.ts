import { Evidence } from "../types";

export function narrativeTraceableToFields(narrative: string, fields: Evidence): boolean {
  const lower = narrative.toLowerCase();
  return [fields.orderId, fields.trackingId, fields.carrier].every((value) =>
    lower.includes(value.toLowerCase())
  );
}
