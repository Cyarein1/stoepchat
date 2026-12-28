import { z } from "zod";
import type { ChatTurn } from "@/lib/language/follow-up";

/** Enough for "that" and "the first one". More would cost more and confuse the model. */
export const MAX_TURNS = 6;
const MAX_TURN_LENGTH = 500;

const roles = { customer: "customer", bot: "business", owner: "business" } as const;

/**
 * The question itself is already saved by the time it is answered, and so may be
 * our welcome after it. Only what came before can explain what it means.
 */
export function turnsBefore(question: string, messages: { role: string; content: string }[]): ChatTurn[] {
  const asked = messages.findLastIndex(({ role, content }) => role === "customer" && content === question);
  const earlier = asked === -1 ? messages : messages.slice(0, asked);
  return earlier.slice(-MAX_TURNS).map(({ role, content }) => ({
    from: roles[role as keyof typeof roles] ?? "business",
    text: content.slice(0, MAX_TURN_LENGTH),
  }));
}

/** For the owner's test chat, which is not saved, so the browser sends it along. */
export const turnsSchema = z
  .array(z.strictObject({ from: z.enum(["customer", "business"]), text: z.string().max(4000) }))
  .max(50)
  .transform((turns): ChatTurn[] =>
    turns.slice(-MAX_TURNS).map(({ from, text }) => ({ from, text: text.slice(0, MAX_TURN_LENGTH) })));
