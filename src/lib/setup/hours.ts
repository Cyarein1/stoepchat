import { z } from "zod";

export const days = [
  "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday", "Public holidays",
] as const;
export type Day = (typeof days)[number];

export const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

/** null means closed. A missing day means we don't know. */
export type DayHours = { opens: string; closes: string } | null;
export type WeekHours = Partial<Record<Day, DayHours>>;

export const CLOSED = "Closed";
export const formatDay = (hours: DayHours) => (hours ? `${hours.opens} to ${hours.closes}` : CLOSED);

/** Reads back what formatDay wrote. undefined when it is something else. */
export function parseDay(value: string): DayHours | undefined {
  if (value === CLOSED) return null;
  const match = /^(\d\d:\d\d) to (\d\d:\d\d)$/.exec(value);
  return match ? { opens: match[1], closes: match[2] } : undefined;
}

type DayFact = { name: string; value: string };

/** [Monday 8 to 5, Tuesday 8 to 5, ...] -> "Monday to Friday: 08:00 to 17:00". */
export function summariseDays(facts: DayFact[]): { days: string; value: string }[] {
  const groups: { first: number; last: number; value: string }[] = [];
  days.forEach((day, index) => {
    const value = facts.find((fact) => fact.name === day)?.value;
    if (value === undefined) return;
    const previous = groups.at(-1);
    const follows = previous?.last === index - 1 && previous.value === value && day !== "Public holidays";
    if (follows) previous.last = index;
    else groups.push({ first: index, last: index, value });
  });
  return groups.map(({ first, last, value }) => ({ days: dayRange(first, last), value }));
}

export function nameDays(names: string[]): string {
  return summariseDays(names.map((name) => ({ name, value: "" }))).map((group) => group.days).join(", ");
}

function dayRange(first: number, last: number): string {
  if (first === last) return days[first];
  return `${days[first]} ${last - first === 1 ? "and" : "to"} ${days[last]}`;
}
