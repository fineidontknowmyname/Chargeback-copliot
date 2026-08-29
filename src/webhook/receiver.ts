import { DisputePayload } from "../types";

export function receiveDisputeWebhook(): DisputePayload {
  return {
    disputeId: "dp_stub_001",
    orderId: "order_stub_001",
    filedAt: "2026-08-20T10:00:00.000Z",
    respondBy: "2026-08-30T10:00:00.000Z",
    reasonCode: "item_not_delivered",
  };
}
