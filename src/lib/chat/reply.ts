import type { BotReply } from "@/lib/ai/answer";
import type { HandoverReason } from "@/lib/ai/answer-schema";
import { handoverMessage } from "./messages";

/** What an answer was based on, for the owner's history and the monthly count. */
export type MessageSources = Pick<Extract<BotReply, { kind: "answer" }>, "sourceTitles" | "sourceChunkIds" | "usedCalendar">;

export type ChatDependencies = {
  answer: (question: string) => Promise<BotReply>;
  saveMessage: (role: "customer" | "bot", content: string, sources?: MessageSources) => Promise<void>;
  /** Puts the question in the owner's queue and returns its id. */
  escalate: (reason: HandoverReason, question: string) => Promise<string>;
  onAnswerError: (error: unknown) => void;
};

export type ChatReply =
  | { kind: "answer"; text: string; sourceTitles: string[] }
  | { kind: "handover"; text: string; escalationId: string };

/** Saves the question, answers it, and hands it to the owner when it must. */
export async function replyToCustomer(
  question: string,
  { answer, saveMessage, escalate, onAnswerError }: ChatDependencies,
): Promise<ChatReply> {
  await saveMessage("customer", question);

  // If OpenAI is down the customer still gets a person, not an error.
  const reply = await answer(question).catch((error): BotReply => {
    onAnswerError(error);
    return { kind: "handover", reason: "unavailable" };
  });

  if (reply.kind === "answer") {
    await saveMessage("bot", reply.text, reply);
    return { kind: "answer", text: reply.text, sourceTitles: reply.sourceTitles };
  }
  // Saved for the chat history, but without a source it does not count as a question answered.
  if (reply.kind === "aside") {
    await saveMessage("bot", reply.text);
    return { kind: "answer", text: reply.text, sourceTitles: [] };
  }
  // Queue it before promising anything: if this fails, the customer sees an
  // error and can try again, instead of waiting for a reply that never comes.
  const escalationId = await escalate(reply.reason, question);
  const text = handoverMessage(reply.language);
  await saveMessage("bot", text);
  return { kind: "handover", text, escalationId };
}
