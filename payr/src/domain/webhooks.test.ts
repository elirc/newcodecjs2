import { describe, expect, it } from "vitest";
import { scheduleNextDeliveryAttempt, shouldDeliver, signWebhookPayload, verifyWebhookSignature } from "./webhooks";
import type { Event, WebhookDelivery, WebhookEndpoint } from "./types";

describe("webhooks", () => {
  it("signs and verifies payloads with HMAC", () => {
    const payload = JSON.stringify({ id: "evt_1" });
    const timestamp = "2026-07-04T12:00:00.000Z";
    const signature = signWebhookPayload(payload, "secret", timestamp);

    expect(verifyWebhookSignature({ payload, secret: "secret", timestamp, signature })).toBe(true);
  });

  it("matches wildcard subscriptions", () => {
    const endpoint: WebhookEndpoint = { id: "wh_1", orgId: "org_1", url: "https://example.com", events: ["payment.*"], secret: "secret", status: "enabled" };
    const event: Event = { id: "evt_1", orgId: "org_1", type: "payment.created", payload: {}, apiVersion: "2026-07-04", idempotencyKey: null, ipAddress: "127.0.0.1", createdAt: "2026-07-04T12:00:00.000Z" };

    expect(shouldDeliver(endpoint, event)).toBe(true);
  });

  it("schedules exponential retry after failed delivery", () => {
    const delivery: WebhookDelivery = { id: "del_1", endpointId: "wh_1", eventId: "evt_1", statusCode: null, responseBody: null, nextRetryAt: null, attemptNumber: 1 };
    const next = scheduleNextDeliveryAttempt({ delivery, statusCode: 500, responseBody: "error", nowMs: Date.parse("2026-07-04T12:00:00.000Z") });

    expect(next.nextRetryAt).toBe("2026-07-04T12:01:00.000Z");
  });
});

