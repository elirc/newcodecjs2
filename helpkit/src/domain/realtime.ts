import type { Conversation, Message } from "./types";

export type RealtimeEvent =
  | { type: "conversation.created"; orgId: string; conversation: Conversation }
  | { type: "conversation.updated"; orgId: string; conversation: Conversation }
  | { type: "message.created"; orgId: string; conversationId: string; message: Message }
  | { type: "typing.changed"; orgId: string; conversationId: string; actorId: string; typing: boolean };

export function agentRoom(orgId: string): string {
  return `org:${orgId}:agents`;
}

export function widgetRoom(conversationId: string): string {
  return `conversation:${conversationId}:contact`;
}

export function roomsForEvent(event: RealtimeEvent): string[] {
  if (event.type === "message.created") {
    return [agentRoom(event.orgId), widgetRoom(event.conversationId)];
  }
  if (event.type === "typing.changed") {
    return [widgetRoom(event.conversationId)];
  }
  return [agentRoom(event.orgId)];
}

