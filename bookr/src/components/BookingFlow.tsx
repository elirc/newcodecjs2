import type { AvailableSlot, EventType, User } from "../domain/types";

interface BookingFlowProps {
  host: User;
  eventType: EventType;
  slots: AvailableSlot[];
  selectedSlot: AvailableSlot | null;
  inviteeTimezone: string;
  onTimezoneChange: (timezone: string) => void;
  onSelectSlot: (slot: AvailableSlot) => void;
  onSubmit: (input: { name: string; email: string; notes?: string }) => void;
}

export function BookingFlow(props: BookingFlowProps) {
  return (
    <main className="mx-auto grid max-w-5xl grid-cols-[280px_1fr] gap-8 p-8">
      <aside>
        <h1 className="text-2xl font-semibold">{props.eventType.title}</h1>
        <p className="mt-2 text-sm text-neutral-600">With {props.host.name}</p>
        <p className="mt-4 text-sm">{props.eventType.durationMinutes} minutes</p>
        <select className="mt-6 w-full rounded border p-2" value={props.inviteeTimezone} onChange={(event) => props.onTimezoneChange(event.target.value)}>
          <option value="America/Los_Angeles">America/Los_Angeles</option>
          <option value="America/Chicago">America/Chicago</option>
          <option value="Europe/London">Europe/London</option>
          <option value="Pacific/Auckland">Pacific/Auckland</option>
        </select>
      </aside>
      <section>
        <h2 className="text-sm font-semibold uppercase text-neutral-500">Available times</h2>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {props.slots.map((slot) => (
            <button
              key={slot.startUtc}
              className="rounded border p-3 text-left hover:border-blue-500"
              onClick={() => props.onSelectSlot(slot)}
            >
              {slot.label}
            </button>
          ))}
        </div>
        {props.selectedSlot ? (
          <form
            className="mt-8 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              props.onSubmit({ name: String(data.get("name")), email: String(data.get("email")), notes: String(data.get("notes") ?? "") });
            }}
          >
            <input name="name" className="w-full rounded border p-2" placeholder="Your name" />
            <input name="email" className="w-full rounded border p-2" placeholder="you@example.com" />
            <textarea name="notes" className="w-full rounded border p-2" placeholder="Notes" />
            <button className="rounded bg-blue-600 px-4 py-2 text-white">Confirm</button>
          </form>
        ) : null}
      </section>
    </main>
  );
}

