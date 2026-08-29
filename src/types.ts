export interface DisputePayload {
  disputeId: string;
  orderId: string;
  filedAt: string;
  respondBy: string;
  reasonCode: "item_not_delivered";
  reportedTrackingId?: string;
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
  amount: number;
}

export type GateFailureReason = string;

export interface GateResult {
  pass: boolean;
  reasons: GateFailureReason[];
}

export type EscalationTrigger = "gate_rule" | "stopping_rule";

export interface EscalationRecord {
  disputeId: string;
  orderId: string;
  triggeredBy: EscalationTrigger;
  reasons: string[];
  explanation: string;
  status: "pending_review";
}

export type RoutingDecision =
  | { action: "submit"; gateResult: GateResult; stoppingReasons: string[] }
  | { action: "exception_queue"; gateResult: GateResult; stoppingReasons: string[] };
