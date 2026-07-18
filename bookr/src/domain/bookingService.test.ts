import { describe, expect, it } from "vitest";
import { createBooking } from "./bookingService";
import { InMemorySlotLock } from "./slotLock";
import { availability, eventType, host } from "../data/seed";
import type { Booking } from "./types";

describe("booking service", () => {
  it("revalidates the slot inside the lock before creating a booking", async () => {
    const store: { bookings: Booking[] } = { bookings: [] };
    const lock = new InMemorySlotLock();
    const startUtc = "2026-07-06T09:00:00.000Z";

    await createBooking({
      host,
      eventType,
      availability,
      store,
      lock,
      externalBusyBlocks: [],
      invitee: { name: "Sam", email: "sam@example.com", timezone: "America/Chicago" },
      startUtc,
      nowUtc: "2026-07-04T16:00:00.000Z"
    });

    await expect(createBooking({
      host,
      eventType,
      availability,
      store,
      lock,
      externalBusyBlocks: [],
      invitee: { name: "Taylor", email: "taylor@example.com", timezone: "America/Chicago" },
      startUtc,
      nowUtc: "2026-07-04T16:00:00.000Z"
    })).rejects.toThrow("no longer available");
  });
});
