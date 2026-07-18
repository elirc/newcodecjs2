type WidgetConfig = {
  apiKey: string;
  color: string;
  greeting: string;
};

const script = document.currentScript as HTMLScriptElement | null;
const config: WidgetConfig = {
  apiKey: script?.dataset.apiKey ?? "",
  color: script?.dataset.color ?? "#2563eb",
  greeting: script?.dataset.greeting ?? "How can we help?"
};

const root = document.createElement("div");
root.id = "helpkit-widget-root";
document.body.appendChild(root);

const shadow = root.attachShadow({ mode: "open" });
shadow.innerHTML = `
  <style>
    .bubble { position: fixed; right: 20px; bottom: 20px; width: 56px; height: 56px; border-radius: 999px; border: 0; color: white; font: 600 14px system-ui; cursor: pointer; }
    .panel { position: fixed; right: 20px; bottom: 88px; width: 340px; height: 460px; border: 1px solid #ddd; border-radius: 12px; background: white; box-shadow: 0 20px 60px rgba(0,0,0,.18); display: none; overflow: hidden; font-family: system-ui; }
    .panel.open { display: grid; grid-template-rows: auto 1fr auto; }
    .header { padding: 16px; color: white; font-weight: 700; }
    .messages { padding: 16px; overflow: auto; color: #222; }
    .form { display: flex; border-top: 1px solid #eee; }
    .form input { flex: 1; border: 0; padding: 12px; outline: none; }
    .form button { border: 0; padding: 0 14px; color: white; cursor: pointer; }
  </style>
  <section class="panel" aria-live="polite">
    <div class="header"></div>
    <div class="messages"></div>
    <form class="form">
      <input name="message" placeholder="Write a message" />
      <button>Send</button>
    </form>
  </section>
  <button class="bubble" aria-label="Open chat">Chat</button>
`;

const panel = shadow.querySelector<HTMLElement>(".panel")!;
const bubble = shadow.querySelector<HTMLButtonElement>(".bubble")!;
const header = shadow.querySelector<HTMLElement>(".header")!;
const messages = shadow.querySelector<HTMLElement>(".messages")!;
const form = shadow.querySelector<HTMLFormElement>(".form")!;
const sendButton = shadow.querySelector<HTMLButtonElement>(".form button")!;

bubble.style.background = config.color;
header.style.background = config.color;
sendButton.style.background = config.color;
header.textContent = config.greeting;
messages.textContent = "Start a conversation with the support team.";

bubble.addEventListener("click", () => {
  panel.classList.toggle("open");
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const input = form.elements.namedItem("message") as HTMLInputElement;
  const conversationId = localStorage.getItem("helpkit_conversation_id") ?? "anonymous";
  const row = document.createElement("div");
  row.textContent = input.value;
  messages.appendChild(row);
  queueMessage({ apiKey: config.apiKey, conversationId, body: input.value });
  input.value = "";
});

function queueMessage(message: { apiKey: string; conversationId: string; body: string }) {
  const queue = JSON.parse(localStorage.getItem("helpkit_outbox") ?? "[]") as unknown[];
  queue.push(message);
  localStorage.setItem("helpkit_outbox", JSON.stringify(queue));
}

