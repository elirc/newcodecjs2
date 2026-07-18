import { z } from "zod";
import { normalizeInboundEmail } from "../domain/emailParser";
import { roomsForEvent } from "../domain/realtime";
import { assertOrgMatch, scopeByOrg } from "../domain/tenancy";
import type { Agent, Contact, Conversation, InboundEmailConfig, Message, Note, Organization } from "../domain/types";

const widgetMessageSchema = z.object({
  conversationId: z.string(),
  contactId: z.string(),
  body: z.string().min(1)
});

export interface HelpkitStore {
  orgs: Organization[];
  agents: Agent[];
  contacts: Contact[];
  conversations: Conversation[];
  messages: Message[];
  notes: Note[];
  inboundEmailConfigs: InboundEmailConfig[];
  publishedRooms: Array<{ room: string; event: unknown }>;
}

export function listConversationsRoute(store: HelpkitStore, input: { orgId: string; status?: Conversation["status"]; assignee?: string }) {
  return scopeByOrg(store.conversations, input.orgId)
    .filter((conversation) => !input.status || conversation.status === input.status)
    .filter((conversation) => !input.assignee || conversation.assignedAgentId === input.assignee);
}

export function createWidgetMessageRoute(store: HelpkitStore, orgId: string, body: unknown): Message {
  const input = widgetMessageSchema.parse(body);
  const conversation = store.conversations.find((candidate) => candidate.id === input.conversationId);
  if (!conversation) throw new Error("Conversation not found");
  assertOrgMatch(conversation, orgId);
  if (conversation.contactId !== input.contactId) throw new Error("Contact cannot access this conversation");

  const message: Message = {
    id: crypto.randomUUID(),
    conversationId: conversation.id,
    authorType: "contact",
    authorId: input.contactId,
    body: input.body,
    channel: "chat",
    attachments: [],
    seenAt: null,
    createdAt: new Date().toISOString()
  };

  store.messages.push(message);
  publish(store, { type: "message.created", orgId, conversationId: conversation.id, message });
  return message;
}

export function createInternalNoteRoute(store: HelpkitStore, input: { orgId: string; conversationId: string; agentId: string; body: string }): Note {
  const conversation = store.conversations.find((candidate) => candidate.id === input.conversationId);
  if (!conversation) throw new Error("Conversation not found");
  assertOrgMatch(conversation, input.orgId);

  const note: Note = {
    id: crypto.randomUUID(),
    conversationId: input.conversationId,
    authorId: input.agentId,
    body: input.body,
    createdAt: new Date().toISOString()
  };
  store.notes.push(note);
  return note;
}

export function inboundEmailRoute(store: HelpkitStore, payload: Record<string, unknown>) {
  const parsed = normalizeInboundEmail(payload);
  const config = store.inboundEmailConfigs.find((candidate) => candidate.forwardingAddress === payload.to);
  if (!config) throw new Error("Unknown inbound address");

  let contact = store.contacts.find((candidate) => candidate.orgId === config.orgId && candidate.email === parsed.fromEmail);
  if (!contact) {
    contact = {
      id: crypto.randomUUID(),
      orgId: config.orgId,
      externalId: null,
      email: parsed.fromEmail,
      name: parsed.fromName,
      browser: null,
      os: null,
      location: null,
      lastSeenAt: new Date().toISOString(),
      customAttributes: {}
    };
    store.contacts.push(contact);
  }

  const conversation: Conversation = {
    id: crypto.randomUUID(),
    orgId: config.orgId,
    contactId: contact.id,
    channel: "email",
    status: "open",
    priority: "none",
    assignedAgentId: null,
    assignedTeamId: null,
    snoozedUntil: null,
    subject: parsed.subject,
    firstResponseAt: null,
    resolvedAt: null,
    tagIds: []
  };
  store.conversations.push(conversation);

  const message: Message = {
    id: crypto.randomUUID(),
    conversationId: conversation.id,
    authorType: "contact",
    authorId: contact.id,
    body: parsed.html ?? parsed.text,
    channel: "email",
    attachments: parsed.attachments,
    seenAt: null,
    createdAt: new Date().toISOString()
  };
  store.messages.push(message);
  publish(store, { type: "conversation.created", orgId: config.orgId, conversation });
  publish(store, { type: "message.created", orgId: config.orgId, conversationId: conversation.id, message });
  return { conversation, message };
}

function publish(store: HelpkitStore, event: Parameters<typeof roomsForEvent>[0]) {
  for (const room of roomsForEvent(event)) {
    store.publishedRooms.push({ room, event });
  }
}

