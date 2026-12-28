import { z } from "zod";
import { time } from "@/lib/setup/hours";
import { addDays, dayRange, daysBetween, toDay, type Day } from "./dates";
import { dayStatus, type Calendar } from "./day-status";

/** The furthest day an owner can change, and the furthest the bot looks. */
export const MAX_DAYS_AHEAD = 400;
/** A long holiday still fits. A typing mistake in the year does not. */
const MAX_DAYS_AT_ONCE = 92;

const day = z.string().regex(/^\d{4}-\d\d-\d\d$/).refine((value) => {
  const [year, month, date] = value.split("-").map(Number);
  return toDay(year, month, date) === value;
});

export const changeSchema = z.object({
  first: day,
  last: day,
  /** normal: take the owner's change away again. */
  status: z.enum(["normal", "open", "closed", "full"]),
  opens: time.optional(),
  closes: time.optional(),
  note: z.string().trim().max(200).default(""),
});
export type Change = z.input<typeof changeSchema>;

/** What is wrong with a change, in words for the owner. */
export function findProblem({ first, last, status, opens, closes }: z.output<typeof changeSchema>, today: Day): string | null {
  if (first < today) return "That day has passed. Please choose today or later.";
  if (last < first) return "The last day is before the first day.";
  if (last > addDays(today, MAX_DAYS_AHEAD)) return "Please choose days within the next year.";
  if (daysBetween(first, last) >= MAX_DAYS_AT_ONCE) return "Please change at most three months at a time.";
  if (status === "open" && (!opens || !closes || opens === closes)) return "Please fill in when you open and close.";
  return null;
}

/**
 * The days a change applies to. "Fully booked until Friday" should not turn the
 * Sunday in between into a working day. A single day is always what the owner chose.
 */
export function daysToChange({ first, last, status }: Pick<z.output<typeof changeSchema>, "first" | "last" | "status">, calendar: Calendar): Day[] {
  const days = dayRange(first, last);
  if (days.length === 1 || status === "closed" || status === "normal") return days;
  const normal: Calendar = { week: calendar.week, days: [] };
  return days.filter((each) => dayStatus(each, normal).status !== "closed");
}
