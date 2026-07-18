import { describe, expect, it } from "vitest";
import { planBookingCreatedJobs } from "./notificationJobs";
import type { Booking, Webhook } from "./types";

describe("notification jobs", () => {
  it("plans confirmation, reminder, and webhook jobs after booking commit", () => {
    const booking: Booking = {
      id: "booking_1",
      eventTypeId: "evt_1",
      hostUserId: "usr_1",
      inviteeName: "Sam",
      inviteeEmail: "sam@example.com",
      inviteeTimezone: "America/Chicago",
      startUtc: "2026-07-10T17:00:00.000Z",
      endUtc: "2026-07-10T17:30:00.000Z",
      status: "confirmed",
      cancellationReason: null,
      rescheduledToBookingId: null,
      meetingUrl: null,
      notes: null
    };
    const webhook: Webhook = { id: "wh_1", userId: "usr_1", url: "https://example.com", events: ["booking.created"], secret: "secret" };

    const jobs = planBookingCreatedJobs({ booking, hostWebhookSubscriptions: [webhook], nowUtc: "2026-07-04T16:00:00.000Z" });

    expect(jobs.map((job) => job.type)).toContain("email.booking_confirmation");
    expect(jobs.map((job) => job.type)).toContain("email.booking_reminder");
    expect(jobs.map((job) => job.type)).toContain("webhook.delivery");
  });
});

