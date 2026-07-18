import { z } from "zod";
import { buildDashboardMetrics } from "../domain/analytics";
import { pageByCreatedAt } from "../domain/cursorPagination";
import { InMemoryIdempotencyStore } from "../domain/idempotency";
import { requirePermission } from "../domain/rbac";
import type { Event, Member, Payment } from "../domain/types";

const createPaymentSchema = z.object({
  amount: z.number().int().positive(),
  currency: z.string().length(3),
  customerId: z.string().nullable(),
  mode: z.enum(["live", "test"]),
  metadata: z.record(z.string()).default({})
});

export interface PayrStore {
  payments: Payment[];
  events: Event[];
  idempotency: InMemoryIdempotencyStore<Payment>;
}

export function createPaymentRoute(store: PayrStore, member: Member, headers: Record<string, string>, body: unknown): Payment {
  requirePermission(member, "payments.write");
  const idempotencyKey = headers["idempotency-key"];
  if (!idempotencyKey) throw new Error("Idempotency-Key header is required");

  const replay = store.idempotency.get(member.orgId, idempotencyKey);
  if (replay) return replay.response;

  const input = createPaymentSchema.parse(body);
  const payment: Payment = {
    id: crypto.randomUUID(),
    orgId: member.orgId,
    mode: input.mode,
    customerId: input.customerId,
    amount: input.amount,
    currency: input.currency.toUpperCase(),
    status: "succeeded",
    paymentMethodType: "card",
    cardLastFour: "4242",
    cardBrand: "visa",
    idempotencyKey,
    failureReason: null,
    failureCode: null,
    metadata: input.metadata,
    createdAt: new Date().toISOString()
  };

  store.payments.push(payment);
  store.events.push({
    id: crypto.randomUUID(),
    orgId: member.orgId,
    type: "payment.created",
    payload: { payment },
    apiVersion: "2026-07-04",
    idempotencyKey,
    ipAddress: headers["x-forwarded-for"] ?? "127.0.0.1",
    createdAt: payment.createdAt
  });

  store.idempotency.set(member.orgId, idempotencyKey, payment);
  return payment;
}

export function metricsRoute(store: PayrStore, member: Member, query: { from: string; to: string; granularity: "day" | "week" | "month"; mode: "live" | "test" }) {
  requirePermission(member, "payments.read");
  return buildDashboardMetrics(
    store.payments.filter((payment) => payment.orgId === member.orgId && payment.mode === query.mode),
    query
  );
}

export function listPaymentsRoute(store: PayrStore, member: Member, query: { cursor?: string; status?: string; mode: "live" | "test" }) {
  requirePermission(member, "payments.read");
  const rows = store.payments
    .filter((payment) => payment.orgId === member.orgId && payment.mode === query.mode)
    .filter((payment) => !query.status || payment.status === query.status);

  return pageByCreatedAt(rows, { cursor: query.cursor, limit: 25 });
}
