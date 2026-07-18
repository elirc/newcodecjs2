import type { Availability, EventType, User } from "../domain/types";

export const host: User = {
  id: "usr_maya",
  name: "Maya Chen",
  email: "maya@example.com",
  timezone: "America/Los_Angeles",
  slug: "maya"
};

export const availability: Availability = {
  id: "avail_working_hours",
  userId: host.id,
  name: "Working Hours",
  timezone: host.timezone,
  rules: [
    { dayOfWeek: 1, startTime: "09:00", endTime: "17:00" },
    { dayOfWeek: 2, startTime: "09:00", endTime: "17:00" },
    { dayOfWeek: 3, startTime: "09:00", endTime: "17:00" },
    { dayOfWeek: 4, startTime: "09:00", endTime: "17:00" },
    { dayOfWeek: 5, startTime: "09:00", endTime: "15:00" }
  ],
  dateOverrides: [{ date: "2026-07-04", unavailable: true }]
};

export const eventType: EventType = {
  id: "evt_intro",
  userId: host.id,
  title: "Intro Call",
  slug: "intro",
  durationMinutes: 30,
  description: "A quick introduction call.",
  color: "#2563eb",
  locationType: "google_meet",
  minNoticeHours: 4,
  maxFutureDays: 45,
  bufferBeforeMinutes: 10,
  bufferAfterMinutes: 10,
  requiresConfirmation: false,
  availabilityId: availability.id
};

