import { Evidence } from "../types";

export function generateDefenseNarrative(clearedFields: Evidence): string {
  return `STUB narrative: order ${clearedFields.orderId} delivered via ${clearedFields.carrier} on ${clearedFields.deliveryTs}.`;
}
