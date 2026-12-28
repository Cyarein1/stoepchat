import type { ChatHistory } from "@/lib/validation/chat";

/** One saved message, with the titles of the documents its answer came from. */
export type SavedMessage = { role: string; content: string; used_calendar: boolean; titles: string[] };
type Saved = { status: string; hasContact: boolean; messages: SavedMessage[] };

const senders = { customer: "customer", bot: "bot", owner: "team" } as const;

/**
 * What a customer gets back after a refresh. Built field by field, so ids, the
 * reason for a handover and contact details can never slip out: whoever has
 * this tab open sees the chat, but not whose name and email are on it.
 */
export function toHistory({ status, hasContact, messages }: Saved): ChatHistory {
  const isWithTeam = status === "escalated";
  return {
    messages: messages.flatMap(({ role, content, used_calendar, titles }) => {
      const from = senders[role as keyof typeof senders];
      if (!from) return [];
      const sourceTitles = from === "bot" ? [...new Set([...titles, ...(used_calendar ? ["Calendar"] : [])])] : [];
      return [{ from, text: content, sourceTitles }];
    }),
    needsContact: isWithTeam && !hasContact,
    // Without an email address the owner cannot reply, so there is nothing to wait for.
    isWaiting: isWithTeam && hasContact,
  };
}
