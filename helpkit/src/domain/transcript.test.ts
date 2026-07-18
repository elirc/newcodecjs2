import { describe, expect, it } from "vitest";
import { exportConversationTranscript } from "./transcript";
import { contact, conversation, messages } from "../data/seed";

describe("conversation transcript", () => {
  it("excludes internal notes unless explicitly requested", () => {
    const transcript = exportConversationTranscript({
      conversation,
      contact,
      messages,
      notes: [{ id: "note_1", conversationId: conversation.id, authorId: "agt_1", body: "Private", createdAt: "2026-07-04T12:00:00.000Z" }],
      includeInternalNotes: false
    });

    expect(transcript).not.toContain("Private");
  });
});

