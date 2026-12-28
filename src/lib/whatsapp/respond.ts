import type { BotReply } from "@/lib/ai/answer";
import { replyToCustomer, type ChatDependencies, type MessageSources } from "@/lib/chat/reply";
import { findEscalationTrigger } from "@/lib/escalation/rules";
import { looksIsiZulu } from "@/lib/language/detect";
import { findSmallTalk } from "./small-talk";
import * as wording from "./wording";

/** Longer messages are usually a story, and a person should read those. */
export const MAX_LENGTH = 1000;

type Message = { isText: boolean; body: string };

export type Chat = {
  business: { name: string; phone: string | null; bot_greeting: string };
  /** The customer has never written to this number before. */
  isNew: boolean;
  /**
   * waiting: the owner has not answered an earlier question yet.
   * late: and we asked the customer to write again, to reopen the 24 hours.
   */
  state: "open" | "waiting" | "late";
};

export type RespondDependencies = Omit<ChatDependencies, "saveMessage"> & {
  /** Saves what the customer wrote. */
  hear: (text: string) => Promise<void>;
  /** Puts late questions back in the owner's queue, now that they can reply. */
  reopen: () => Promise<void>;
  /** Sends a message to the customer and saves it. */
  say: (text: string, sources?: MessageSources) => Promise<void>;
};

/** What people send when asked to "send any message". Only means that when late. */
const KEEP_OPEN = /^\W*(?:yes|yebo|ja|ya|yep|please|hello|still (?:waiting|here|need (?:it|help)))(?: please)?\W*$/i;

/** A greeting alone says little, but it does say which language to greet back in. */
const IN_ISIZULU = /\b(?:sawubona|sanibonani|sanbonani|unjani|ninjani|yebo|siyabonga)\b/i;

/**
 * Decides what to do with everything a customer sent in the last few seconds.
 * Returns the id of a new question for the owner, if there is one.
 */
export async function respond(messages: Message[], chat: Chat, deps: RespondDependencies): Promise<string | null> {
  const text = messages.map(({ body }) => body).filter(Boolean).join("\n");
  const hasUnreadable = messages.some(({ isText }) => !isText);
  const { business, isNew, state } = chat;
  const isiZulu = looksIsiZulu(text) || IN_ISIZULU.test(text);
  const phrases = wording.smallTalk(isiZulu);
  const heard = [text, hasUnreadable && wording.NOT_READABLE].filter(Boolean).join("\n");

  if (state === "late") {
    await deps.reopen();
    if (!hasUnreadable && (KEEP_OPEN.test(text) || findSmallTalk(text))) {
      await deps.hear(heard);
      await deps.say(phrases.stillWaiting);
      return null;
    }
  }

  // A complaint with a photo still goes to the owner. Any other photo might
  // change what the question means, so the bot must not answer around it.
  if (hasUnreadable && !findEscalationTrigger(text)) {
    await deps.hear(heard);
    if (isNew) await deps.say(wording.introduction(business, isiZulu));
    await deps.say(wording.TEXT_ONLY);
    return null;
  }

  const smallTalk = hasUnreadable ? null : findSmallTalk(text);
  if (smallTalk) {
    await deps.hear(heard);
    if (isNew) await deps.say(wording.welcome(business, isiZulu));
    else if (smallTalk === "greeting") await deps.say(state === "waiting" ? phrases.stillWaiting : phrases.helloAgain);
    else if (smallTalk === "thanks") await deps.say(phrases.youAreWelcome);
    return null;
  }

  const reply = await replyToCustomer(heard, {
    ...deps,
    async saveMessage(role, content, sources) {
      if (role === "bot") return deps.say(content, sources);
      await deps.hear(content);
      if (isNew) await deps.say(wording.introduction(business, isiZulu));
    },
    async answer(question): Promise<BotReply> {
      // A long complaint is still a complaint: deps.answer() checks that first.
      const isTooLong = question.length > MAX_LENGTH && !findEscalationTrigger(question);
      return isTooLong ? { kind: "handover", reason: "long_message" } : deps.answer(question);
    },
  });
  return reply.kind === "handover" ? reply.escalationId : null;
}
