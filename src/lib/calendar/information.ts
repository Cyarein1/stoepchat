import { addDays, dayRange, formatDate, timeNow, today, type Day } from "./dates";
import { dayStatus, nextOpenDay, type Calendar, type DayStatus } from "./day-status";
import { findDays } from "./find-days";

export const CALENDAR = "Calendar";
/** Changes this soon are worth mentioning to anyone who asks about opening hours. */
const SOON_DAYS = 14;

/** What the model is told about the days in a question, and what its answer is checked against. */
export type CalendarInformation = {
  text: string;
  thisDay: Day;
  /** The days the customer asked about. Empty for a general question about hours. */
  asked: DayStatus[];
  /** Open today, but not at this moment. */
  isClosedNow: boolean;
  /** False when it only gives dates. That alone can never answer a question. */
  isUseful: boolean;
};

const ABOUT_OPENING = /\b(?:open|opens|opening|close[sd]?|closing|hours|trading|availab\w+|book(?:ed|ing|ings)?|busy|slots?|space|appointments?|visit|walk[- ]?ins?|holidays?|come (?:in|by|past|through|over|see))\b/i;
/** "Are you open?" and "What time do you close?" are about today. */
const ABOUT_NOW = /\b(?:are|r) (?:you|u|they|you guys) (?:still |currently |guys )?(?:open|closed)\s*(?:please\s*)?[?!.]*$|\b(?:what time|when) (?:do|does|are|will|is) \w+(?: \w+)? (?:open|opening|close|closing)\s*[?!.]*$/i;

/** null when the question has nothing to do with days or opening hours. */
export function calendarInformation(question: string, calendar: Calendar, now: Date): CalendarInformation | null {
  const thisDay = today(now);
  const time = timeNow(now);
  const found = findDays(question, thisDay);
  const days = found.length === 0 && ABOUT_NOW.test(question.trim()) ? [thisDay] : found;
  if (days.length === 0 && !ABOUT_OPENING.test(question)) return null;

  const asked = days.map((day) => dayStatus(day, calendar));
  const soon = dayRange(thisDay, addDays(thisDay, SOON_DAYS))
    .map((day) => dayStatus(day, calendar))
    .filter(({ day, isChanged }) => isChanged && !days.includes(day));
  const showSoon = days.length === 0 ? soon : [];

  const current = asked.find(({ day }) => day === thisDay);
  const isClosedNow = current?.status === "open" && !isWithin(time, current);
  const lines = [
    `It is now ${time} on ${formatDate(thisDay, true)}.`,
    ...listDays(asked, thisDay),
    ...(current?.status === "open" ? [isClosedNow ? `At this moment, ${time}, we are closed.` : `At this moment, ${time}, we are open.`] : []),
    ...nextOpen(asked, isClosedNow, calendar),
    ...(showSoon.length > 0 ? ["Days that differ from our normal hours:"] : []),
    ...listDays(showSoon, thisDay),
  ];
  const isUseful = [...asked, ...showSoon].some(({ status }) => status !== "unknown");
  return { text: lines.join("\n"), thisDay, asked, isClosedNow, isUseful };
}

/** "Monday 28 December to Thursday 31 December: closed", because long lists get mixed up. */
function listDays(statuses: DayStatus[], thisDay: Day): string[] {
  const groups: { first: Day; last: Day; text: string }[] = [];
  for (const status of statuses) {
    const text = describe(status);
    const group = groups.at(-1);
    if (group?.text === text && addDays(group.last, 1) === status.day) group.last = status.day;
    else groups.push({ first: status.day, last: status.day, text });
  }
  return groups.map(({ first, last, text }) =>
    `${label(first, thisDay)}${first === last ? "" : ` to ${label(last, thisDay)}`}: ${text}`);
}

function label(day: Day, thisDay: Day): string {
  const name = formatDate(day, true);
  if (day === thisDay) return `Today, ${name}`;
  return day === addDays(thisDay, 1) ? `Tomorrow, ${name}` : name;
}

function describe({ status, hours, holiday, isChanged, note }: DayStatus): string {
  // "Open. This is a public holiday" was once read as closed.
  const about = holiday && (status === "open" ? `, although it is a public holiday (${holiday})` : `. This is a public holiday, ${holiday}`);
  const times = hours ? `${hours.opens} to ${hours.closes}` : "";
  const what = {
    open: `open ${times}${isChanged ? ", only for this day" : ""}`,
    closed: "closed",
    full: `fully booked, we take no more bookings for this day${times ? `. Open ${times} for customers who already have a booking` : ""}`,
    unknown: holiday ? "we have not decided yet whether we open" : "a normal day, so our normal opening hours apply",
  }[status];
  return [what + (about ?? ""), note && `Note: ${note.replace(/[.\s]+$/, "")}`]
    .filter(Boolean).join(". ") + ".";
}

/** Someone who hears "closed" asks "when, then?" */
function nextOpen(asked: DayStatus[], isClosedNow: boolean, calendar: Calendar): string[] {
  const isShut = asked.length > 0 && (isClosedNow || asked.every(({ status }) => status === "closed" || status === "full"));
  const next = isShut ? nextOpenDay(asked.at(-1)!.day, calendar) : null;
  return next ? [`The next day we are open is ${formatDate(next.day, true)}: ${describe(next)}`] : [];
}

/** A bar that opens 18:00 to 02:00 closes on the next day. */
function isWithin(time: string, { hours }: DayStatus): boolean {
  if (!hours) return false;
  const { opens, closes } = hours;
  return opens < closes ? time >= opens && time < closes : time >= opens || time < closes;
}
