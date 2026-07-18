import { describe, expect, it } from "vitest";
import { agentRoom, roomsForEvent, widgetRoom } from "./realtime";
import { conversation, messages, org } from "../data/seed";

describe("realtime rooms", () => {
  it("publishes contact messages to both agent and contact rooms", () => {
    const rooms = roomsForEvent({ type: "message.created", orgId: org.id, conversationId: conversation.id, message: messages[0] });

    expect(rooms).toEqual([agentRoom(org.id), widgetRoom(conversation.id)]);
  });
});

