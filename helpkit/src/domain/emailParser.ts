import type { Attachment } from "./types";

export interface ParsedInboundEmail {
  fromEmail: string;
  fromName: string | null;
  subject: string;
  text: string;
  html: string | null;
  attachments: Attachment[];
  messageId: string | null;
  inReplyTo: string | null;
  references: string[];
}

export function normalizeInboundEmail(payload: Record<string, unknown>): ParsedInboundEmail {
  return {
    fromEmail: String(payload.fromEmail ?? payload.from ?? ""),
    fromName: payload.fromName ? String(payload.fromName) : null,
    subject: String(payload.subject ?? "No subject"),
    text: stripQuotedReply(String(payload.text ?? "")),
    html: payload.html ? sanitizeHtml(String(payload.html)) : null,
    attachments: Array.isArray(payload.attachments) ? payload.attachments as Attachment[] : [],
    messageId: payload.messageId ? String(payload.messageId) : null,
    inReplyTo: payload.inReplyTo ? String(payload.inReplyTo) : null,
    references: Array.isArray(payload.references) ? payload.references.map(String) : []
  };
}

function stripQuotedReply(text: string): string {
  return text.split("\n").filter((line) => !line.trimStart().startsWith(">")).join("\n").trim();
}

function sanitizeHtml(html: string): string {
  return html.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "");
}

