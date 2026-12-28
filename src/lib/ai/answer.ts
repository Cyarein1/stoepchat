import { findSmallTalk, greetsInIsiZulu } from "@/lib/chat/small-talk";
import { asideReply, isStillWaiting, type Aside } from "@/lib/chat/small-talk-replies";
import { findEscalationTrigger } from "@/lib/escalation/rules";
import { looksIsiZulu } from "@/lib/language/detect";
import { understandInChat, type ChatTurn, type Connect } from "@/lib/language/follow-up";
import { inLanguage, type Language, type Translate } from "@/lib/language/translate";
import { checkModelAnswer, type HandoverReason, type Source } from "./answer-schema";
import { buildUserMessage, SYSTEM_PROMPT } from "./prompt";
import { sortMessage, type Sort } from "./sort";

export type BotReply =
  | { kind: "answer"; text: string; sourceTitles: string[]; sourceChunkIds: string[]; usedCalendar: boolean }
  // Small talk and the like. A fixed reply, so there is no source, and the owner never sees it.
  | { kind: "aside"; about: Aside; text: string }
  // The language is only there when the customer should not be answered in English.
  | { kind: "handover"; reason: HandoverReason; language?: Language };

/** The outside world, passed in so tests can run without a database or OpenAI. */
export type AnswerDependencies = {
  /** Finds approved chunks above the similarity threshold, and the calendar for days. */
  retrieve: (question: string) => Promise<Source[]>;
  /** Asks the chat model and returns its parsed JSON, not yet validated. */
  generate: (systemPrompt: string, userMessage: string) => Promise<unknown>;
  /** Asks the model to translate. Never called for an English question. */
  translate: Translate;
  /** Asks the model what a message means in its chat. Never called for a first message. */
  connect: Connect;
  /** Asks the model if a message is worth the owner's time. Only called when the bot has no answer. */
  sort: Sort;
};

/** Question in, safe reply out. This is the grounding rule set from the guide. */
export async function answerQuestion(
  { businessName, question, earlier = [] }: { businessName: string; question: string; earlier?: ChatTurn[] },
  { retrieve, generate, translate, connect, sort }: AnswerDependencies,
): Promise<BotReply> {
  const aside = (about: Aside, isiZulu: boolean): BotReply =>
    ({ kind: "aside", about, text: asideReply(about, businessName, isiZulu) });

  // "How are you?" needs no search, no model and no owner. Only when that is the whole message.
  const smallTalk = findSmallTalk(question);
  if (smallTalk) {
    const isWaiting = smallTalk === "greeting" && isStillWaiting(earlier.findLast(({ from }) => from === "business")?.text);
    return aside(isWaiting ? "waiting" : smallTalk, looksIsiZulu(question) || greetsInIsiZulu(question));
  }

  // Money, complaints and "let me speak to someone" go to a person even when the
  // information covers them. Decided before the model is involved at all.
  const trigger = findEscalationTrigger(question);
  if (trigger) return handover(trigger, looksIsiZulu(question) ? "isizulu" : "english");

  // From here on it is one complete question in English, so that the rules, the
  // search, the calendar and the checks are the same for every message.
  const understood = await understandInChat(question, earlier, { translate, connect });
  if (!understood) return handover("invalid_output", looksIsiZulu(question) ? "isizulu" : "english");
  const { language, english } = understood;
  const hidden = english === question ? null : findEscalationTrigger(english);
  if (hidden) return handover(hidden, language);

  /** The bot has no answer. The owner gets it, unless it is clearly nothing for them. */
  const noAnswer = async (reason: HandoverReason): Promise<BotReply> => {
    const about = await sortMessage(businessName, english, sort);
    return about ? aside(about, language === "isizulu") : handover(reason, language);
  };

  const chunks = await retrieve(english);
  // Nothing relevant: never ask the model for an answer, so it cannot make something up.
  if (chunks.length === 0) return noAnswer("no_match");

  // The model sees short labels (S1, S2) instead of database ids. They are
  // easier to copy correctly, and a real id can never leak into an answer.
  const labelled = chunks.map((chunk, index) => ({ ...chunk, id: `S${index + 1}` }));
  const raw = await generate(
    SYSTEM_PROMPT,
    buildUserMessage(businessName, english, labelled),
  );

  const checked = checkModelAnswer(raw, labelled, english);
  if (checked.kind === "handover") {
    // A wrong price or day means it was a real question, so that always goes to the owner.
    const mayBeNothing = checked.reason === "not_covered" || checked.reason === "invalid_output";
    return mayBeNothing ? noAnswer(checked.reason) : handover(checked.reason, language);
  }

  return {
    kind: "answer",
    text: await inLanguage(language, checked.text, translate),
    sourceTitles: [...new Set(checked.sources.map((source) => source.title))],
    // The calendar is worked out for each question, so it has no stored chunk.
    sourceChunkIds: checked.sources.filter((source) => !source.calendar).map((source) => chunks[labelled.indexOf(source)].id),
    usedCalendar: checked.sources.some((source) => source.calendar),
  };
}

const handover = (reason: HandoverReason, language: Language): BotReply =>
  ({ kind: "handover", reason, ...(language === "isizulu" && { language }) });
