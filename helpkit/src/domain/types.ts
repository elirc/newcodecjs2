export type ID = string;

export interface Organization {
  id: ID;
  name: string;
  slug: string;
  plan: "free" | "starter" | "pro";
  widgetColor: string;
  widgetGreetingMessage: string;
  widgetApiKey: string;
}

export interface Agent {
  id: ID;
  userId: ID;
  orgId: ID;
  role: "admin" | "agent";
  isOnline: boolean;
  displayName: string;
  avatarUrl: string | null;
}

export interface Team {
  id: ID;
  orgId: ID;
  name: string;
  autoAssignEnabled: boolean;
  roundRobinIndex: number;
  agentIds: ID[];
}

export interface Contact {
  id: ID;
  orgId: ID;
  externalId: string | null;
  email: string | null;
  name: string | null;
  browser: string | null;
  os: string | null;
  location: string | null;
  lastSeenAt: string;
  customAttributes: Record<string, unknown>;
}

export interface Conversation {
  id: ID;
  orgId: ID;
  contactId: ID;
  channel: "chat" | "email";
  status: "open" | "snoozed" | "closed";
  priority: "none" | "low" | "medium" | "high" | "urgent";
  assignedAgentId: ID | null;
  assignedTeamId: ID | null;
  snoozedUntil: string | null;
  subject: string | null;
  firstResponseAt: string | null;
  resolvedAt: string | null;
  tagIds: ID[];
}

export interface Message {
  id: ID;
  conversationId: ID;
  authorType: "contact" | "agent" | "system" | "bot";
  authorId: ID | null;
  body: string;
  channel: "chat" | "email";
  attachments: Attachment[];
  seenAt: string | null;
  createdAt: string;
}

export interface Attachment {
  url: string;
  filename: string;
  contentType: string;
  size: number;
}

export interface Note {
  id: ID;
  conversationId: ID;
  authorId: ID;
  body: string;
  createdAt: string;
}

export interface Tag {
  id: ID;
  orgId: ID;
  name: string;
  color: string;
}

export interface CannedResponse {
  id: ID;
  orgId: ID;
  shortcut: string;
  title: string;
  body: string;
}

export interface InboundEmailConfig {
  id: ID;
  orgId: ID;
  forwardingAddress: string;
  autoReplyEnabled: boolean;
  autoReplyBody: string;
}

