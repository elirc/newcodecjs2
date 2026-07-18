export interface IdempotencyRecord<T> {
  orgId: string;
  key: string;
  response: T;
  createdAtMs: number;
  expiresAtMs: number;
}

export class InMemoryIdempotencyStore<T> {
  private records = new Map<string, IdempotencyRecord<T>>();

  get(orgId: string, key: string, nowMs = Date.now()): IdempotencyRecord<T> | null {
    const record = this.records.get(this.cacheKey(orgId, key));
    if (!record) return null;
    if (record.expiresAtMs <= nowMs) {
      this.records.delete(this.cacheKey(orgId, key));
      return null;
    }
    return record;
  }

  set(orgId: string, key: string, response: T, nowMs = Date.now()): IdempotencyRecord<T> {
    const record = {
      orgId,
      key,
      response,
      createdAtMs: nowMs,
      expiresAtMs: nowMs + 24 * 60 * 60 * 1000
    };
    this.records.set(this.cacheKey(orgId, key), record);
    return record;
  }

  private cacheKey(orgId: string, key: string): string {
    return `${orgId}:${key}`;
  }
}

