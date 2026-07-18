import { createHash, randomBytes } from "node:crypto";
import type { ApiKey, ID, Mode } from "./types";

export interface CreatedApiKey {
  record: ApiKey;
  plaintextKey: string;
}

export function createApiKey(input: {
  orgId: ID;
  type: ApiKey["type"];
  mode: Mode;
  createdBy: ID;
}): CreatedApiKey {
  const secret = randomBytes(24).toString("base64url");
  const prefix = `${input.type === "publishable" ? "pk" : "sk"}_${input.mode}`;
  const plaintextKey = `${prefix}_${secret}`;

  return {
    plaintextKey,
    record: {
      id: crypto.randomUUID(),
      orgId: input.orgId,
      keyPrefix: `${prefix}_${secret.slice(0, 8)}`,
      keyHash: hashApiKey(plaintextKey),
      type: input.type,
      mode: input.mode,
      createdBy: input.createdBy,
      lastUsedAt: null,
      revokedAt: null
    }
  };
}

export function hashApiKey(plaintextKey: string): string {
  return createHash("sha256").update(plaintextKey).digest("hex");
}

export function verifyApiKey(plaintextKey: string, record: ApiKey): boolean {
  return !record.revokedAt && hashApiKey(plaintextKey) === record.keyHash;
}

export function revokeApiKey(record: ApiKey, now = new Date().toISOString()): ApiKey {
  return { ...record, revokedAt: now };
}

