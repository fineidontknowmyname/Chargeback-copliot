export interface DisputePayload {
  disputeId: string;
  orderId: string;
  filedAt: string;
  reasonCode: "item_not_delivered";
}

export interface Evidence {
  orderId: string;
  trackingId: string;
  deliveryTs: string;
  carrier: string;
  proofOfDeliveryUrl: string;
}

export interface OrderRecord {
  orderId: string;
  trackingId: string;
}

export type GateFailureReason = string;

export interface GateResult {
  pass: boolean;
  reasons: GateFailureReason[];
}

export type RoutingDecision =
  | { action: "submit"; gateResult: GateResult }
  | { action: "exception_queue"; gateResult: GateResult };
