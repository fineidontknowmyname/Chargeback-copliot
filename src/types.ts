export interface DisputePayload {
  disputeId: string;
  orderId: string;
  filedAt: string; // ISO timestamp
  reasonCode: "item_not_delivered";
}

export interface Evidence {
  orderId: string;
  trackingId: string;
  deliveryTs: string; // ISO timestamp
  carrier: string;
  proofOfDeliveryUrl: string;
}

export type GateFailureReason = string;

export interface GateResult {
  pass: boolean;
  reasons: GateFailureReason[];
}

export type RoutingDecision =
  | { action: "submit"; gateResult: GateResult }
  | { action: "exception_queue"; gateResult: GateResult };
