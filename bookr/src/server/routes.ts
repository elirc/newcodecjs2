import { z } from "zod";
import { getAvailableSlots } from "../domain/availabilityEngine";
import { createBooking, type BookingStore, type SlotLock } from "../domain/bookingService";
import type { Availability, BusyBlock, EventType, User } from "../domain/types";

const bookingSchema = z.object({
  eventTypeId: z.string(),
  startUtc: z.string(),
  invitee: z.object({
    name: z.string().min(1),
    email: z.string().email(),
    timezone: z.string()
  })
});

export interface BookrContext {
  users: User[];
  eventTypes: EventType[];
  availabilities: Availability[];
  store: BookingStore;
  externalBusyBlocks: BusyBlock[];
  lock: SlotLock;
}

export function availabilityRoute(ctx: BookrContext, query: { eventTypeId: string; monthStartUtc: string; timezone: string }) {
  const eventType = mustFind(ctx.eventTypes, query.eventTypeId);
  const availability = mustFind(ctx.availabilities, eventType.availabilityId);
  return getAvailableSlots({
    eventType,
    availability,
    bookings: ctx.store.bookings,
    externalBusyBlocks: ctx.externalBusyBlocks,
    rangeStartUtc: query.monthStartUtc,
    rangeEndUtc: new Date(Date.parse(query.monthStartUtc) + 31 * 24 * 60 * 60 * 1000).toISOString(),
    inviteeTimezone: query.timezone,
    nowUtc: new Date().toISOString()
  });
}

export async function bookingRoute(ctx: BookrContext, body: unknown) {
  const input = bookingSchema.parse(body);
  const eventType = mustFind(ctx.eventTypes, input.eventTypeId);
  const host = mustFind(ctx.users, eventType.userId);
  const availability = mustFind(ctx.availabilities, eventType.availabilityId);

  return createBooking({
    host,
    eventType,
    availability,
    store: ctx.store,
    lock: ctx.lock,
    externalBusyBlocks: ctx.externalBusyBlocks,
    invitee: input.invitee,
    startUtc: input.startUtc,
    nowUtc: new Date().toISOString()
  });
}

function mustFind<T extends { id: string }>(items: T[], id: string): T {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) throw new Error(`Missing record ${id}`);
  return item;
}

