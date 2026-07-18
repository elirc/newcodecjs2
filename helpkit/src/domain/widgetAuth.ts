import { createHmac, timingSafeEqual } from "node:crypto";
import type { Organization } from "./types";

export interface ContactTokenPayload {
  orgId: string;
  contactId: string;
  conversationId?: string;
  exp: number;
}

export function findOrgByWidgetKey(orgs: Organization[], widgetApiKey: string): Organization | null {
  return orgs.find((org) => org.widgetApiKey === widgetApiKey) ?? null;
}

export function signContactToken(payload: ContactTokenPayload, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${signature}`;
}

export function verifyContactToken(token: string, secret: string, nowSeconds = Math.floor(Date.now() / 1000)): ContactTokenPayload {
  const [body, signature] = token.split(".");
  if (!body || !signature) throw new Error("Invalid contact token");

  const expected = createHmac("sha256", secret).update(body).digest("base64url");
  if (Buffer.byteLength(expected) !== Buffer.byteLength(signature)) {
    throw new Error("Invalid contact token signature");
  }

  if (!timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) {
    throw new Error("Invalid contact token signature");
  }

  const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as ContactTokenPayload;
  if (payload.exp <= nowSeconds) throw new Error("Contact token expired");
  return payload;
}
