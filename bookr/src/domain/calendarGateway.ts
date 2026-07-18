import type { Booking, BusyBlock, CalendarIntegration } from "./types";

export interface CalendarGateway {
  listBusyBlocks(input: {
    integration: CalendarIntegration;
    rangeStartUtc: string;
    rangeEndUtc: string;
  }): Promise<BusyBlock[]>;
  createEvent(input: { integration: CalendarIntegration; booking: Booking }): Promise<{ externalId: string }>;
}

export class MockCalendarGateway implements CalendarGateway {
  async listBusyBlocks(): Promise<BusyBlock[]> {
    return [];
  }

  async createEvent(input: { booking: Booking }): Promise<{ externalId: string }> {
    return { externalId: `mock_${input.booking.id}` };
  }
}

