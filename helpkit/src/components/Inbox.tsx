import type { Agent, Contact, Conversation, Message, Note } from "../domain/types";

interface InboxProps {
  conversations: Conversation[];
  activeConversation: Conversation | null;
  messages: Message[];
  notes: Note[];
  contact: Contact | null;
  agents: Agent[];
  onOpenConversation: (conversationId: string) => void;
  onSendReply: (body: string) => void;
  onAddNote: (body: string) => void;
  onAssign: (agentId: string) => void;
}

export function Inbox(props: InboxProps) {
  return (
    <main className="grid h-screen grid-cols-[320px_1fr_320px]">
      <aside className="border-r">
        <header className="border-b p-4 font-semibold">Inbox</header>
        {props.conversations.map((conversation) => (
          <button key={conversation.id} className="block w-full border-b p-4 text-left hover:bg-neutral-50" onClick={() => props.onOpenConversation(conversation.id)}>
            <div className="text-sm font-medium">{conversation.subject ?? "Chat conversation"}</div>
            <div className="mt-1 text-xs capitalize text-neutral-500">{conversation.status} · {conversation.priority}</div>
          </button>
        ))}
      </aside>
      <section className="flex min-w-0 flex-col">
        {props.activeConversation ? (
          <>
            <header className="flex items-center justify-between border-b p-4">
              <h1 className="font-semibold">{props.activeConversation.subject ?? "Live chat"}</h1>
              <select onChange={(event) => props.onAssign(event.target.value)} defaultValue={props.activeConversation.assignedAgentId ?? ""}>
                <option value="">Unassigned</option>
                {props.agents.map((agent) => <option key={agent.id} value={agent.id}>{agent.displayName}</option>)}
              </select>
            </header>
            <div className="flex-1 space-y-3 overflow-auto p-4">
              {props.messages.map((message) => (
                <div key={message.id} className={message.authorType === "agent" ? "ml-auto max-w-xl rounded bg-blue-600 p-3 text-white" : "max-w-xl rounded bg-neutral-100 p-3"}>
                  {message.body}
                </div>
              ))}
              {props.notes.map((note) => (
                <div key={note.id} className="rounded border border-yellow-300 bg-yellow-50 p-3 text-sm">{note.body}</div>
              ))}
            </div>
            <ReplyBox onSendReply={props.onSendReply} onAddNote={props.onAddNote} />
          </>
        ) : (
          <div className="grid flex-1 place-items-center text-neutral-500">Select a conversation</div>
        )}
      </section>
      <aside className="border-l p-4">
        <h2 className="text-sm font-semibold uppercase text-neutral-500">Contact</h2>
        {props.contact ? (
          <div className="mt-4 space-y-3 text-sm">
            <div className="font-medium">{props.contact.name ?? "Anonymous"}</div>
            <div>{props.contact.email ?? "No email"}</div>
            {Object.entries(props.contact.customAttributes).map(([key, value]) => (
              <div key={key} className="flex justify-between border-t pt-2">
                <span className="text-neutral-500">{key}</span>
                <span>{String(value)}</span>
              </div>
            ))}
          </div>
        ) : null}
      </aside>
    </main>
  );
}

function ReplyBox({ onSendReply, onAddNote }: { onSendReply: (body: string) => void; onAddNote: (body: string) => void }) {
  return (
    <form
      className="border-t p-4"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        onSendReply(String(data.get("body")));
        event.currentTarget.reset();
      }}
    >
      <textarea name="body" className="h-24 w-full rounded border p-2" placeholder="Reply or type / for canned responses" />
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" className="rounded border px-3 py-2" onClick={() => onAddNote("Internal note draft")}>Add note</button>
        <button className="rounded bg-blue-600 px-3 py-2 text-white">Send</button>
      </div>
    </form>
  );
}

