import type { SlotLock } from "./bookingService";

export class InMemorySlotLock implements SlotLock {
  private lockedSlots = new Set<string>();

  async withSlotLock<T>(eventTypeId: string, startUtc: string, action: () => Promise<T>): Promise<T> {
    const key = `${eventTypeId}:${startUtc}`;
    if (this.lockedSlots.has(key)) {
      throw new Error("Slot is currently locked");
    }

    this.lockedSlots.add(key);
    try {
      return await action();
    } finally {
      this.lockedSlots.delete(key);
    }
  }
}

