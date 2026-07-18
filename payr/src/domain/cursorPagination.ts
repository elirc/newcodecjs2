export interface CursorPage<T> {
  data: T[];
  nextCursor: string | null;
}

export function encodeCursor(record: { createdAt: string; id: string }): string {
  return Buffer.from(`${record.createdAt}|${record.id}`).toString("base64url");
}

export function decodeCursor(cursor: string): { createdAt: string; id: string } {
  const [createdAt, id] = Buffer.from(cursor, "base64url").toString("utf8").split("|");
  return { createdAt, id };
}

export function pageByCreatedAt<T extends { createdAt: string; id: string }>(records: T[], input: { cursor?: string; limit: number }): CursorPage<T> {
  const sorted = [...records].sort((a, b) => `${b.createdAt}:${b.id}`.localeCompare(`${a.createdAt}:${a.id}`));
  const decoded = input.cursor ? decodeCursor(input.cursor) : null;
  const startIndex = decoded
    ? sorted.findIndex((record) => record.createdAt === decoded.createdAt && record.id === decoded.id) + 1
    : 0;
  const data = sorted.slice(Math.max(0, startIndex), Math.max(0, startIndex) + input.limit);

  return {
    data,
    nextCursor: data.length === input.limit && data.at(-1) ? encodeCursor(data.at(-1)!) : null
  };
}

