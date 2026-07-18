import type { Contact, Conversation, Message, Note } from "./types";

export function exportConversationTranscript(input: {
  conversation: Conversation;
  contact: Contact;
  messages: Message[];
  notes: Note[];
  includeInternalNotes: boolean;
}): string {
  const visibleNotes = input.includeInternalNotes
    ? input.notes.filter((note) => note.conversationId === input.conversation.id)
    : [];
  const rows = [
    `Conversation: ${input.conversation.id}`,
    `Contact: ${input.contact.name ?? "Anonymous"} <${input.contact.email ?? "no-email"}>`,
    `Status: ${input.conversation.status}`,
    "",
    ...input.messages
      .filter((message) => message.conversationId === input.conversation.id)
      .map((message) => `[${message.createdAt}] ${message.authorType}: ${message.body}`),
    ...visibleNotes.map((note) => `[${note.createdAt}] internal-note: ${note.body}`)
  ];

  return rows.join("\n");
}

