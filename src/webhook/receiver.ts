import { DisputePayload } from "../types";

// STUB: slice 3+ — real trigger stays mocked by design (see VERTICAL_DEVELOPMENT.md,
// "What never becomes real"). This just returns a hardcoded fake dispute for slice 1.
export function receiveDisputeWebhook(): DisputePayload {
  return {
    disputeId: "dp_stub_001",
    orderId: "order_stub_001",
    filedAt: "2026-08-20T10:00:00.000Z",
    reasonCode: "item_not_delivered",
  };
}
