import type { Availability, AvailableSlot, Booking, BusyBlock, EventType } from "./types";

const minute = 60 * 1000;

export interface AvailabilityRequest {
  eventType: EventType;
  availability: Availability;
  bookings: Booking[];
  externalBusyBlocks: BusyBlock[];
  rangeStartUtc: string;
  rangeEndUtc: string;
  inviteeTimezone: string;
  nowUtc: string;
}

export function getAvailableSlots(request: AvailabilityRequest): AvailableSlot[] {
  const candidateStarts = expandRulesToCandidateStarts(request);
  const busyBlocks = [
    ...request.bookings
      .filter((booking) => booking.status === "confirmed" || booking.status === "pending")
      .map((booking) => ({ startUtc: booking.startUtc, endUtc: booking.endUtc, source: "bookr" as const })),
    ...request.externalBusyBlocks
  ].map((block) => applyBuffer(block, request.eventType));

  return candidateStarts
    .map((startUtc) => ({
      startUtc,
      endUtc: addMinutes(startUtc, request.eventType.durationMinutes),
      label: formatSlotLabel(startUtc, request.inviteeTimezone),
      inviteeTimezone: request.inviteeTimezone
    }))
    .filter((slot) => withinBookingWindow(slot.startUtc, request))
    .filter((slot) => !busyBlocks.some((busy) => overlaps(slot, busy)));
}

export function overlaps(left: { startUtc: string; endUtc: string }, right: { startUtc: string; endUtc: string }): boolean {
  return Date.parse(left.startUtc) < Date.parse(right.endUtc) && Date.parse(right.startUtc) < Date.parse(left.endUtc);
}

function expandRulesToCandidateStarts(request: AvailabilityRequest): string[] {
  const starts: string[] = [];
  const cursor = new Date(request.rangeStartUtc);
  const end = new Date(request.rangeEndUtc);

  while (cursor <= end) {
    const date = cursor.toISOString().slice(0, 10);
    const override = request.availability.dateOverrides.find((item) => item.date === date);
    const dayRules = override
      ? override.unavailable ? [] : [{ dayOfWeek: cursor.getUTCDay(), startTime: override.startTime ?? "09:00", endTime: override.endTime ?? "17:00" }]
      : request.availability.rules.filter((rule) => rule.dayOfWeek === cursor.getUTCDay());

    for (const rule of dayRules) {
      let start = combineDateAndTimeUtc(date, rule.startTime);
      const endOfRule = combineDateAndTimeUtc(date, rule.endTime);
      while (Date.parse(addMinutes(start, request.eventType.durationMinutes)) <= Date.parse(endOfRule)) {
        starts.push(start);
        start = addMinutes(start, request.eventType.durationMinutes);
      }
    }

    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return starts;
}

function withinBookingWindow(startUtc: string, request: AvailabilityRequest): boolean {
  const earliest = Date.parse(request.nowUtc) + request.eventType.minNoticeHours * 60 * minute;
  const latest = Date.parse(request.nowUtc) + request.eventType.maxFutureDays * 24 * 60 * minute;
  const start = Date.parse(startUtc);
  return start >= earliest && start <= latest;
}

function applyBuffer(block: BusyBlock, eventType: EventType): BusyBlock {
  return {
    ...block,
    startUtc: new Date(Date.parse(block.startUtc) - eventType.bufferBeforeMinutes * minute).toISOString(),
    endUtc: new Date(Date.parse(block.endUtc) + eventType.bufferAfterMinutes * minute).toISOString()
  };
}

function addMinutes(iso: string, minutes: number): string {
  return new Date(Date.parse(iso) + minutes * minute).toISOString();
}

function combineDateAndTimeUtc(date: string, time: string): string {
  return new Date(`${date}T${time}:00.000Z`).toISOString();
}

function formatSlotLabel(startUtc: string, timezone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(startUtc));
}

