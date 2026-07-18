import { getAvailableSlots } from "./availabilityEngine";
import type { Availability, Booking, BusyBlock, EventType, User } from "./types";

export interface SlotLock {
  withSlotLock<T>(eventTypeId: string, startUtc: string, action: () => Promise<T>): Promise<T>;
}

export interface BookingStore {
  bookings: Booking[];
}

export async function createBooking(input: {
  host: User;
  eventType: EventType;
  availability: Availability;
  store: BookingStore;
  lock: SlotLock;
  externalBusyBlocks: BusyBlock[];
  invitee: { name: string; email: string; timezone: string };
  startUtc: string;
  nowUtc: string;
}): Promise<Booking> {
  return input.lock.withSlotLock(input.eventType.id, input.startUtc, async () => {
    const slots = getAvailableSlots({
      eventType: input.eventType,
      availability: input.availability,
      bookings: input.store.bookings,
      externalBusyBlocks: input.externalBusyBlocks,
      rangeStartUtc: input.startUtc,
      rangeEndUtc: input.startUtc,
      inviteeTimezone: input.invitee.timezone,
      nowUtc: input.nowUtc
    });

    if (!slots.some((slot) => slot.startUtc === input.startUtc)) {
      throw new Error("Slot is no longer available");
    }

    const booking: Booking = {
      id: crypto.randomUUID(),
      eventTypeId: input.eventType.id,
      hostUserId: input.host.id,
      inviteeName: input.invitee.name,
      inviteeEmail: input.invitee.email,
      inviteeTimezone: input.invitee.timezone,
      startUtc: input.startUtc,
      endUtc: slots[0].endUtc,
      status: input.eventType.requiresConfirmation ? "pending" : "confirmed",
      cancellationReason: null,
      rescheduledToBookingId: null,
      meetingUrl: null,
      notes: null
    };

    input.store.bookings.push(booking);
    return booking;
  });
}

export function cancelBooking(booking: Booking, reason: string): Booking {
  return { ...booking, status: "cancelled", cancellationReason: reason };
}

