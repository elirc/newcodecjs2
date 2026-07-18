"use client";

import { useMemo, useState } from "react";
import { BookingFlow } from "../components/BookingFlow";
import { availability, eventType, host } from "../data/seed";
import { getAvailableSlots } from "../domain/availabilityEngine";
import type { AvailableSlot } from "../domain/types";

export default function BookrPage() {
  const [timezone, setTimezone] = useState("America/Los_Angeles");
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);
  const slots = useMemo(
    () =>
      getAvailableSlots({
        eventType,
        availability,
        bookings: [],
        externalBusyBlocks: [],
        rangeStartUtc: "2026-07-06T00:00:00.000Z",
        rangeEndUtc: "2026-07-12T23:59:59.000Z",
        inviteeTimezone: timezone,
        nowUtc: "2026-07-04T16:00:00.000Z"
      }),
    [timezone]
  );

  return (
    <BookingFlow
      host={host}
      eventType={eventType}
      slots={slots}
      selectedSlot={selectedSlot}
      inviteeTimezone={timezone}
      onTimezoneChange={setTimezone}
      onSelectSlot={setSelectedSlot}
      onSubmit={(input) => alert(`Booking requested for ${input.name}`)}
    />
  );
}

