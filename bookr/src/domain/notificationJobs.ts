import type { Booking, Webhook } from "./types";

export type NotificationJob =
  | { type: "email.booking_confirmation"; bookingId: string; recipient: "host" | "invitee"; runAtUtc: string }
  | { type: "email.booking_reminder"; bookingId: string; recipient: "host" | "invitee"; runAtUtc: string }
  | { type: "webhook.delivery"; bookingId: string; webhookId: string; event: "booking.created" | "booking.cancelled" | "booking.rescheduled"; runAtUtc: string };

export function planBookingCreatedJobs(input: {
  booking: Booking;
  hostWebhookSubscriptions: Webhook[];
  nowUtc: string;
}): NotificationJob[] {
  const reminderAt = new Date(Date.parse(input.booking.startUtc) - 24 * 60 * 60 * 1000).toISOString();
  const jobs: NotificationJob[] = [
    { type: "email.booking_confirmation", bookingId: input.booking.id, recipient: "host", runAtUtc: input.nowUtc },
    { type: "email.booking_confirmation", bookingId: input.booking.id, recipient: "invitee", runAtUtc: input.nowUtc }
  ];

  if (reminderAt > input.nowUtc) {
    jobs.push({ type: "email.booking_reminder", bookingId: input.booking.id, recipient: "host", runAtUtc: reminderAt });
    jobs.push({ type: "email.booking_reminder", bookingId: input.booking.id, recipient: "invitee", runAtUtc: reminderAt });
  }

  for (const webhook of input.hostWebhookSubscriptions) {
    if (webhook.events.includes("booking.created")) {
      jobs.push({ type: "webhook.delivery", bookingId: input.booking.id, webhookId: webhook.id, event: "booking.created", runAtUtc: input.nowUtc });
    }
  }

  return jobs;
}

