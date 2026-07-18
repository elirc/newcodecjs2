import { describe, expect, it } from "vitest";
import { getAvailableSlots, overlaps } from "./availabilityEngine";
import { availability, eventType } from "../data/seed";

describe("availability engine", () => {
  it("removes slots blocked by existing bookings plus buffers", () => {
    const slots = getAvailableSlots({
      eventType,
      availability,
      bookings: [
        {
          id: "booking_1",
          eventTypeId: eventType.id,
          hostUserId: eventType.userId,
          inviteeName: "Pat",
          inviteeEmail: "pat@example.com",
          inviteeTimezone: "America/Chicago",
          startUtc: "2026-07-06T09:30:00.000Z",
          endUtc: "2026-07-06T10:00:00.000Z",
          status: "confirmed",
          cancellationReason: null,
          rescheduledToBookingId: null,
          meetingUrl: null,
          notes: null
        }
      ],
      externalBusyBlocks: [],
      rangeStartUtc: "2026-07-06T00:00:00.000Z",
      rangeEndUtc: "2026-07-06T23:59:59.000Z",
      inviteeTimezone: "America/Chicago",
      nowUtc: "2026-07-04T16:00:00.000Z"
    });

    expect(slots.some((slot) => slot.startUtc === "2026-07-06T09:30:00.000Z")).toBe(false);
  });

  it("detects overlapping time ranges", () => {
    expect(overlaps(
      { startUtc: "2026-07-06T09:00:00.000Z", endUtc: "2026-07-06T09:30:00.000Z" },
      { startUtc: "2026-07-06T09:15:00.000Z", endUtc: "2026-07-06T09:45:00.000Z" }
    )).toBe(true);
  });
});

