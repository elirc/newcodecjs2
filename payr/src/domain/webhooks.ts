import { createHmac, timingSafeEqual } from "node:crypto";
import type { Event, WebhookDelivery, WebhookEndpoint } from "./types";

const retryDelaysMs = [
  60 * 1000,
  5 * 60 * 1000,
  30 * 60 * 1000,
  2 * 60 * 60 * 1000,
  24 * 60 * 60 * 1000
];

export function signWebhookPayload(payload: string, secret: string, timestamp: string): string {
  return createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
}

export function verifyWebhookSignature(input: {
  payload: string;
  secret: string;
  timestamp: string;
  signature: string;
}): boolean {
  const expected = signWebhookPayload(input.payload, input.secret, input.timestamp);
  if (Buffer.byteLength(expected) !== Buffer.byteLength(input.signature)) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(input.signature));
}

export function shouldDeliver(endpoint: WebhookEndpoint, event: Event): boolean {
  if (endpoint.status !== "enabled") return false;
  return endpoint.events.some((subscription) => subscription.endsWith(".*")
    ? event.type.startsWith(subscription.replace(".*", "."))
    : subscription === event.type);
}

export function scheduleNextDeliveryAttempt(input: {
  delivery: WebhookDelivery;
  statusCode: number | null;
  responseBody: string | null;
  nowMs: number;
}): WebhookDelivery {
  const failed = !input.statusCode || input.statusCode < 200 || input.statusCode >= 300;
  const delay = retryDelaysMs[input.delivery.attemptNumber - 1];

  return {
    ...input.delivery,
    statusCode: input.statusCode,
    responseBody: input.responseBody,
    attemptNumber: input.delivery.attemptNumber + 1,
    nextRetryAt: failed && delay ? new Date(input.nowMs + delay).toISOString() : null
  };
}
