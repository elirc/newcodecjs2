export interface BookingIdempotencyRecord<T> {
  userId: string;
  key: string;
  response: T;
  expiresAtMs: number;
}

export class BookingIdempotencyStore<T> {
  private records = new Map<string, BookingIdempotencyRecord<T>>();

  get(userId: string, key: string, nowMs = Date.now()): T | null {
    const record = this.records.get(this.cacheKey(userId, key));
    if (!record) return null;
    if (record.expiresAtMs <= nowMs) {
      this.records.delete(this.cacheKey(userId, key));
      return null;
    }
    return record.response;
  }

  set(userId: string, key: string, response: T, nowMs = Date.now()): void {
    this.records.set(this.cacheKey(userId, key), {
      userId,
      key,
      response,
      expiresAtMs: nowMs + 24 * 60 * 60 * 1000
    });
  }

  private cacheKey(userId: string, key: string): string {
    return `${userId}:${key}`;
  }
}

