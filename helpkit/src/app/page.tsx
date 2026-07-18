"use client";

import { useState } from "react";
import { Inbox } from "../components/Inbox";
import { agents, contact, conversation, messages as seedMessages } from "../data/seed";
import type { Message, Note } from "../domain/types";

export default function HelpkitPage() {
  const [messages, setMessages] = useState<Message[]>(seedMessages);
  const [notes, setNotes] = useState<Note[]>([]);

  return (
    <Inbox
      conversations={[conversation]}
      activeConversation={conversation}
      messages={messages}
      notes={notes}
      contact={contact}
      agents={agents}
      onOpenConversation={() => undefined}
      onSendReply={(body) =>
        setMessages((current) => [
          ...current,
          { id: crypto.randomUUID(), conversationId: conversation.id, authorType: "agent", authorId: agents[0].id, body, channel: "chat", attachments: [], seenAt: null, createdAt: new Date().toISOString() }
        ])
      }
      onAddNote={(body) =>
        setNotes((current) => [
          ...current,
          { id: crypto.randomUUID(), conversationId: conversation.id, authorId: agents[0].id, body, createdAt: new Date().toISOString() }
        ])
      }
      onAssign={(agentId) => alert(`Assign to ${agentId}`)}
    />
  );
}

