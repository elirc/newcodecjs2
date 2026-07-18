import type { Payment, PaymentStatus } from "../domain/types";

const statuses: PaymentStatus[] = ["succeeded", "succeeded", "succeeded", "failed", "pending", "refunded"];
const brands = ["visa", "mastercard", "amex"];

export function generatePayments(count: number, orgId = "org_acme"): Payment[] {
  return Array.from({ length: count }, (_, index) => {
    const createdAt = new Date(Date.UTC(2026, 0, 1) + index * 90 * 60 * 1000).toISOString();
    const status = statuses[index % statuses.length];
    return {
      id: `pay_${index.toString().padStart(6, "0")}`,
      orgId,
      mode: index % 7 === 0 ? "live" : "test",
      customerId: `cus_${index % 500}`,
      amount: 1200 + (index % 200) * 137,
      currency: "USD",
      status,
      paymentMethodType: "card",
      cardLastFour: String(1000 + (index % 8999)),
      cardBrand: brands[index % brands.length],
      idempotencyKey: `seed_${index}`,
      failureReason: status === "failed" ? "Card declined" : null,
      failureCode: status === "failed" ? "card_declined" : null,
      metadata: { cohort: index % 2 === 0 ? "self-serve" : "sales-led" },
      createdAt
    };
  });
}

export const samplePayments = generatePayments(1000);

