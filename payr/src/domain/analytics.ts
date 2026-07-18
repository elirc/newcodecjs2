import type { Payment } from "./types";

export interface DashboardMetrics {
  grossVolume: number;
  netVolume: number;
  successfulPayments: number;
  newCustomers: number;
  series: Array<{ bucket: string; grossVolume: number; paymentCount: number }>;
}

export function buildDashboardMetrics(payments: Payment[], input: { from: string; to: string; granularity: "day" | "week" | "month" }): DashboardMetrics {
  const scoped = payments.filter((payment) => payment.createdAt >= input.from && payment.createdAt <= input.to);
  const succeeded = scoped.filter((payment) => payment.status === "succeeded" || payment.status === "refunded" || payment.status === "partially_refunded");

  return {
    grossVolume: succeeded.reduce((sum, payment) => sum + payment.amount, 0),
    netVolume: succeeded.filter((payment) => payment.status === "succeeded").reduce((sum, payment) => sum + payment.amount, 0),
    successfulPayments: succeeded.length,
    newCustomers: new Set(scoped.map((payment) => payment.customerId).filter(Boolean)).size,
    series: buildSeries(succeeded, input.granularity)
  };
}

function buildSeries(payments: Payment[], granularity: "day" | "week" | "month") {
  const buckets = new Map<string, { bucket: string; grossVolume: number; paymentCount: number }>();
  for (const payment of payments) {
    const bucket = bucketFor(payment.createdAt, granularity);
    const current = buckets.get(bucket) ?? { bucket, grossVolume: 0, paymentCount: 0 };
    current.grossVolume += payment.amount;
    current.paymentCount += 1;
    buckets.set(bucket, current);
  }
  return [...buckets.values()].sort((a, b) => a.bucket.localeCompare(b.bucket));
}

function bucketFor(iso: string, granularity: "day" | "week" | "month"): string {
  if (granularity === "month") return iso.slice(0, 7);
  if (granularity === "week") {
    const date = new Date(iso);
    const monday = new Date(date);
    monday.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    return monday.toISOString().slice(0, 10);
  }
  return iso.slice(0, 10);
}

