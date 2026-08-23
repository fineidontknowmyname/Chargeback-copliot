import * as fs from "fs";
import * as path from "path";
import { Evidence, OrderRecord } from "../types";

const ORDERS_PATH = path.join(__dirname, "../../data/orders.json");
const DELIVERY_EVIDENCE_PATH = path.join(__dirname, "../../data/delivery_evidence.json");

function loadOrders(): OrderRecord[] {
  return JSON.parse(fs.readFileSync(ORDERS_PATH, "utf-8"));
}

function loadDeliveryEvidence(): Evidence[] {
  return JSON.parse(fs.readFileSync(DELIVERY_EVIDENCE_PATH, "utf-8"));
}

export function findOrderRecord(orderId: string): OrderRecord {
  const record = loadOrders().find((o) => o.orderId === orderId);
  if (!record) {
    throw new Error(`no order record found for orderId=${orderId}`);
  }
  return record;
}

export function findDeliveryEvidence(orderId: string): Evidence {
  const record = loadDeliveryEvidence().find((e) => e.orderId === orderId);
  if (!record) {
    throw new Error(`no delivery evidence found for orderId=${orderId}`);
  }
  return record;
}
