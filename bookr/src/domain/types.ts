export type ID = string;

export interface User {
  id: ID;
  name: string;
  email: string;
  timezone: string;
  slug: string;
}

export interface EventType {
  id: ID;
  userId: ID;
  title: string;
  slug: string;
  durationMinutes: number;
  description: string;
  color: string;
  locationType: "zoom" | "google_meet" | "phone" | "in_person" | "custom";
  minNoticeHours: number;
  maxFutureDays: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  requiresConfirmation: boolean;
  availabilityId: ID;
}

export interface AvailabilityRule {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface DateOverride {
  date: string;
  startTime?: string;
  endTime?: string;
  unavailable?: boolean;
}

export interface Availability {
  id: ID;
  userId: ID;
  name: string;
  rules: AvailabilityRule[];
  dateOverrides: DateOverride[];
  timezone: string;
}

export type BookingStatus = "confirmed" | "pending" | "cancelled" | "rescheduled";

export interface Booking {
  id: ID;
  eventTypeId: ID;
  hostUserId: ID;
  inviteeName: string;
  inviteeEmail: string;
  inviteeTimezone: string;
  startUtc: string;
  endUtc: string;
  status: BookingStatus;
  cancellationReason: string | null;
  rescheduledToBookingId: ID | null;
  meetingUrl: string | null;
  notes: string | null;
}

export interface CalendarIntegration {
  id: ID;
  userId: ID;
  provider: "google" | "outlook";
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  calendarIdsToCheck: string[];
}

export interface Webhook {
  id: ID;
  userId: ID;
  url: string;
  events: Array<"booking.created" | "booking.cancelled" | "booking.rescheduled">;
  secret: string;
}

export interface BusyBlock {
  startUtc: string;
  endUtc: string;
  source: "bookr" | "google" | "outlook";
}

export interface AvailableSlot {
  startUtc: string;
  endUtc: string;
  label: string;
  inviteeTimezone: string;
}

