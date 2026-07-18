import type { Conversation, Message } from "./types";

export interface SlaPolicy {
  firstResponseMinutes: number;
  resolutionMinutes: number;
}

export interface SlaStatus {
  firstResponseDueAt: string;
  resolutionDueAt: string;
  firstResponseBreached: boolean;
  resolutionBreached: boolean;
}

export function calculateSlaStatus(input: {
  conversation: Conversation;
  messages: Message[];
  policy: SlaPolicy;
  createdAt: string;
  now: string;
}): SlaStatus {
  const firstAgentMessage = input.messages
    .filter((message) => message.conversationId === input.conversation.id && message.authorType === "agent")
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
  const firstResponseAt = input.conversation.firstResponseAt ?? firstAgentMessage?.createdAt ?? null;
  const firstResponseDueAt = addMinutes(input.createdAt, input.policy.firstResponseMinutes);
  const resolutionDueAt = addMinutes(input.createdAt, input.policy.resolutionMinutes);

  return {
    firstResponseDueAt,
    resolutionDueAt,
    firstResponseBreached: firstResponseAt ? firstResponseAt > firstResponseDueAt : input.now > firstResponseDueAt,
    resolutionBreached: input.conversation.resolvedAt ? input.conversation.resolvedAt > resolutionDueAt : input.now > resolutionDueAt
  };
}

function addMinutes(iso: string, minutes: number): string {
  return new Date(Date.parse(iso) + minutes * 60 * 1000).toISOString();
}

