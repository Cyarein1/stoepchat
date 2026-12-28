import { ChatBubble } from "@/components/chat-bubble";
import { card } from "@/components/page";
import { formatTime } from "@/lib/format-time";

type Message = { id: string; role: string; content: string; created_at: string; is_undelivered?: boolean };

const senders: Record<string, string> = { customer: "Customer", bot: "Bot", owner: "You" };

/** A saved chat, as the owner sees it: customer on the left, their side on the right. */
export function ChatHistory({ messages }: { messages: Message[] }) {
  return (
    <div className={`${card} space-y-4 p-4`}>
      {messages.map(({ id, role, content, created_at, is_undelivered }) => (
    <div key={id} className="space-y-1">
      <ChatBubble from={senders[role]} className={role === "bot" ? "ml-auto rounded-br-sm rounded-bl-2xl bg-secondary" : undefined}>
        {content}
      </ChatBubble>
      <p className={`text-xs text-muted-foreground ${role !== "customer" ? "text-right" : ""}`}>
        {senders[role]}, {formatTime(created_at)}
        {is_undelivered && <span className="font-medium text-destructive"> (WhatsApp couldn&apos;t deliver this)</span>}
      </p>
    </div>
      ))}
    </div>
  );
}
