import { findEscalationTrigger } from "@/lib/escalation/rules";
import { looksIsiZulu } from "@/lib/language/detect";
import { understandInChat, type ChatTurn, type Connect } from "@/lib/language/follow-up";
import { inLanguage, type Language, type Translate } from "@/lib/language/translate";
import { checkModelAnswer, type HandoverReason, type Source } from "./answer-schema";
import { buildUserMessage, SYSTEM_PROMPT } from "./prompt";

export type BotReply =
  | { kind: "answer"; text: string; sourceTitles: string[]; sourceChunkIds: string[]; usedCalendar: boolean }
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
};

/** Question in, safe reply out. This is the grounding rule set from the guide. */
export async function answerQuestion(
  { businessName, question, earlier = [] }: { businessName: string; question: string; earlier?: ChatTurn[] },
  { retrieve, generate, translate, connect }: AnswerDependencies,
): Promise<BotReply> {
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

  const chunks = await retrieve(english);
  // Nothing relevant: never call the chat model, so it cannot make something up.
  if (chunks.length === 0) return handover("no_match", language);

  // The model sees short labels (S1, S2) instead of database ids. They are
  // easier to copy correctly, and a real id can never leak into an answer.
  const labelled = chunks.map((chunk, index) => ({ ...chunk, id: `S${index + 1}` }));
  const raw = await generate(
    SYSTEM_PROMPT,
    buildUserMessage(businessName, english, labelled),
  );

  const checked = checkModelAnswer(raw, labelled, english);
  if (checked.kind === "handover") return handover(checked.reason, language);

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
