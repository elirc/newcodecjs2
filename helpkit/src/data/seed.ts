import type { Agent, Contact, Conversation, InboundEmailConfig, Message, Organization, Team } from "../domain/types";

export const org: Organization = {
  id: "org_helpkit",
  name: "Acme Support",
  slug: "acme-support",
  plan: "pro",
  widgetColor: "#2563eb",
  widgetGreetingMessage: "Hi, need a hand?",
  widgetApiKey: "pk_helpkit_acme"
};

export const agents: Agent[] = [
  { id: "agt_1", userId: "usr_1", orgId: org.id, role: "admin", isOnline: true, displayName: "Nora", avatarUrl: null },
  { id: "agt_2", userId: "usr_2", orgId: org.id, role: "agent", isOnline: false, displayName: "Ira", avatarUrl: null }
];

export const team: Team = {
  id: "team_billing",
  orgId: org.id,
  name: "Billing",
  autoAssignEnabled: true,
  roundRobinIndex: 0,
  agentIds: agents.map((agent) => agent.id)
};

export const contact: Contact = {
  id: "con_1",
  orgId: org.id,
  externalId: "customer_123",
  email: "customer@example.com",
  name: "Sam Customer",
  browser: "Chrome",
  os: "Windows",
  location: "US",
  lastSeenAt: "2026-07-04T16:00:00.000Z",
  customAttributes: { plan: "starter", mrr: 49 }
};

export const conversation: Conversation = {
  id: "conv_1",
  orgId: org.id,
  contactId: contact.id,
  channel: "chat",
  status: "open",
  priority: "medium",
  assignedAgentId: "agt_1",
  assignedTeamId: team.id,
  snoozedUntil: null,
  subject: null,
  firstResponseAt: null,
  resolvedAt: null,
  tagIds: []
};

export const messages: Message[] = [
  { id: "msg_1", conversationId: conversation.id, authorType: "contact", authorId: contact.id, body: "Can I change my billing email?", channel: "chat", attachments: [], seenAt: null, createdAt: "2026-07-04T16:01:00.000Z" }
];

export const inboundEmailConfig: InboundEmailConfig = {
  id: "inbound_1",
  orgId: org.id,
  forwardingAddress: "support-acme-support@inbound.helpkit.app",
  autoReplyEnabled: true,
  autoReplyBody: "We received your message."
};

