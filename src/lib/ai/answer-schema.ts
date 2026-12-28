import { z } from "zod";
import { contradictsCalendar } from "@/lib/calendar/check";
import type { CalendarInformation } from "@/lib/calendar/information";
import type { EscalationTrigger } from "@/lib/escalation/rules";
import { findUnsupportedAmounts } from "./amounts";
import { findUnsupportedDays } from "./days";

/** What the model must return. Anything else is treated as "needs a person". */
export const modelAnswerSchema = z.object({
  // The model writes these fields in this order. So it first says what was asked
  // and whether the information covers it, and only then answers. With "answer"
  // first, it answered last year's price with today's (found by `npm run eval`).
  // OpenAI's strict mode requires every field, so "optional" becomes "or null".
  reason: z.string().nullable(),
  needs_human: z.boolean(),
  source_chunk_ids: z.array(z.string()),
  answer: z.string(),
});

export type Source = {
  id: string;
  title: string;
  content: string;
  /** Only on the calendar, which is worked out for the question and not stored text. */
  calendar?: CalendarInformation;
};

export type HandoverReason =
  | EscalationTrigger // the question itself must go to a person
  | "no_match" // nothing the owner added is close to the question
  | "not_covered" // the model says the information does not answer it
  | "invalid_output" // the model broke the rules for its reply
  | "unsupported_amount" // the answer has a price that is not in its sources
  | "unsupported_day" // the answer has a day that is not in its sources
  | "calendar_mismatch" // the answer disagrees with the owner's calendar
  | "long_message" // too long for one safe answer (WhatsApp only)
  | "unavailable"; // OpenAI or the database could not be reached

export type CheckedAnswer =
  | { kind: "answer"; text: string; sources: Source[] }
  | { kind: "handover"; reason: HandoverReason };

/**
 * Decides in code whether the model's reply may be shown to a customer.
 * `raw` is unknown on purpose: model output is never trusted before this point.
 */
export function checkModelAnswer(raw: unknown, provided: Source[], question = ""): CheckedAnswer {
  const parsed = modelAnswerSchema.safeParse(raw);
  if (!parsed.success) return { kind: "handover", reason: "invalid_output" };

  const { answer, source_chunk_ids, needs_human } = parsed.data;
  if (needs_human) return { kind: "handover", reason: "not_covered" };

  const citedIds = [...new Set(source_chunk_ids)];
  const cited = citedIds.flatMap((id) => provided.filter((source) => source.id === id));
  const citesUnknownSource = cited.length !== citedIds.length;
  if (answer.trim() === "" || cited.length === 0 || citesUnknownSource) {
    return { kind: "handover", reason: "invalid_output" };
  }

  const calendar = provided.find((source) => source.calendar)?.calendar;
  const texts = [...new Set([...cited.map((source) => source.content), ...(calendar ? [calendar.text] : [])])];
  if (findUnsupportedAmounts(answer, texts).length > 0) return { kind: "handover", reason: "unsupported_amount" };
  if (findUnsupportedDays(answer, texts).length > 0) return { kind: "handover", reason: "unsupported_day" };
  // Also when the model did not name the calendar: that is how it would miss a closed day.
  if (calendar && contradictsCalendar(answer, calendar, [question, ...provided.filter((source) => !source.calendar).map((source) => source.content)])) {
    return { kind: "handover", reason: "calendar_mismatch" };
  }

  return { kind: "answer", text: answer.trim(), sources: cited };
}
