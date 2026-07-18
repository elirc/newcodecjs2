export type ID = string;

export type Role = "owner" | "admin" | "developer" | "viewer";
export type Plan = "free" | "starter" | "pro";
export type PaymentStatus = "pending" | "succeeded" | "failed" | "refunded" | "partially_refunded" | "disputed";
export type Mode = "live" | "test";

export interface Organization {
  id: ID;
  name: string;
  slug: string;
  billingEmail: string;
  plan: Plan;
}

export interface Member {
  id: ID;
  userId: ID;
  orgId: ID;
  role: Role;
}

export interface ApiKey {
  id: ID;
  orgId: ID;
  keyPrefix: string;
  keyHash: string;
  type: "publishable" | "secret";
  mode: Mode;
  createdBy: ID;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

export interface Customer {
  id: ID;
  orgId: ID;
  name: string;
  email: string;
  phone: string | null;
  metadata: Record<string, string>;
  createdVia: "api" | "dashboard";
}

export interface Payment {
  id: ID;
  orgId: ID;
  mode: Mode;
  customerId: ID | null;
  amount: number;
  currency: string;
  status: PaymentStatus;
  paymentMethodType: "card" | "bank_transfer" | "wallet";
  cardLastFour: string | null;
  cardBrand: string | null;
  idempotencyKey: string;
  failureReason: string | null;
  failureCode: string | null;
  metadata: Record<string, string>;
  createdAt: string;
}

export interface Refund {
  id: ID;
  paymentId: ID;
  amount: number;
  reason: string;
  status: "pending" | "succeeded" | "failed";
}

export interface Event {
  id: ID;
  orgId: ID;
  type: "payment.created" | "payment.refunded" | "refund.issued" | "api_key.created" | "api_key.revoked";
  payload: Record<string, unknown>;
  apiVersion: string;
  idempotencyKey: string | null;
  ipAddress: string;
  createdAt: string;
}

export interface WebhookEndpoint {
  id: ID;
  orgId: ID;
  url: string;
  events: string[];
  secret: string;
  status: "enabled" | "disabled";
}

export interface WebhookDelivery {
  id: ID;
  endpointId: ID;
  eventId: ID;
  statusCode: number | null;
  responseBody: string | null;
  nextRetryAt: string | null;
  attemptNumber: number;
}

