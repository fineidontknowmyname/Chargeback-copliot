import { DisputePayload, Evidence, OrderRecord } from "../types";
import { findDeliveryEvidence, findOrderRecord } from "./store";

export function assembleEvidence(dispute: DisputePayload): Evidence {
  return findDeliveryEvidence(dispute.orderId);
}

export function fetchOrderRecord(orderId: string): OrderRecord {
  return findOrderRecord(orderId);
}
