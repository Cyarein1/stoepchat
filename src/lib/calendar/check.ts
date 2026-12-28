import { findDays } from "./find-days";
import type { CalendarInformation } from "./information";

export const SAYS_CLOSED = /\bclosed\b|\bclosing (?:on|for)\b|\b(?:not|never) (?:be )?open\b|n't (?:be )?open\b|\bnot (?:be )?available\b|n't (?:be )?available\b/i;
export const SAYS_OPEN = /\b(?:re-?)?opens?\b/i;
export const SAYS_FULL = /\bfull\b|\bfully[- ]booked\b|\bbooked (?:up|out|solid)\b|\b(?:no|any) (?:more |open |free |further |available |new )*(?:bookings?|space|spaces|slots?|openings|appointments?)\b/i;

/** "Next week we are open Monday to Saturday" does not say open on Sunday. */
const PERIODS = /\bbetween (?:christmas|xmas) and new year'?s?\b|\b(?:year[- ]end|festive) and\b|\b(?:this|next) week(?:end)?\b|\b(?:year[- ]end|festive|christmas|december) (?:season|period|time|holidays?|break|shutdown)\b|\bpublic holidays?\b/gi;

/**
 * Does the answer disagree with the calendar? The model was given the right
 * status, but a prompt is a request, not a guarantee. A customer who drives to a
 * closed shop is a real cost, so ordinary code has the last word.
 */
export function contradictsCalendar(
  answer: string,
  { text, thisDay, asked, isClosedNow }: CalendarInformation,
  /** The customer's question and the other information the model was given. */
  others: string[],
): boolean {
  const has = (status: string) => asked.some((day) => day.status === status);
  // "On Thursday this week we are open until 17:00" may leave out the closed Sunday.
  const named = findDays(answer.replace(PERIODS, ""), thisDay);
  const isAboutOthers = asked.length > 1 && named.length > 0 &&
    !asked.some(({ day, status }) => status === "closed" && named.includes(day));
  if (has("closed") && !isAboutOthers && !SAYS_CLOSED.test(answer)) return true;
  if (has("full") && !SAYS_FULL.test(answer)) return true;

  // Nobody told us about this holiday. Only a rule for all public holidays may answer it.
  const isUndecided = asked.some(({ status, holiday }) => status === "unknown" && holiday);
  if (isUndecided && !/\bpublic holidays?\b/i.test(answer)) return true;

  const isAllOpen = asked.length > 0 && asked.every(({ status }) => status === "open");
  if (isAllOpen && !isClosedNow && SAYS_CLOSED.test(answer) && !SAYS_OPEN.test(answer)) return true;
  if (!isClosedNow && saysWrongAboutADay(answer, asked, thisDay)) return true;

  // "We close at 17:00" on a day we close at 13:00: true in general, wrong today.
  // Fine only as an addition, when the changed time is there too: "We close at
  // 17:00 on weekdays. Today we close at 13:00."
  const inCalendar = timesIn(text);
  const inAnswer = timesIn(answer);
  const changed = asked.flatMap(({ isChanged, hours, normal }) =>
    isChanged && hours ? [hours.opens, hours.closes].filter((time) => time !== normal?.opens && time !== normal?.closes) : []);
  const isAddition = changed.every((time) => inAnswer.includes(time));
  const outdated = asked.filter(({ isChanged }) => isChanged)
    .flatMap(({ normal }) => (normal ? [normal.opens, normal.closes] : []));
  const allowed = new Set(others.flatMap(timesIn));
  if (!isAddition) for (const time of outdated) allowed.delete(time);
  for (const time of inCalendar) allowed.add(time);
  return inAnswer.some((time) => !allowed.has(time));
}

/**
 * With several days in one answer, each part is checked: "We are open on Monday
 * 14 December, but closed on Wednesday 16 December."
 */
function saysWrongAboutADay(answer: string, asked: CalendarInformation["asked"], thisDay: string): boolean {
  const parts = answer.split(/[.;!?]\s+|,?\s+(?:but|although|while|except)\s+|,?\s+and\s+(?=(?:(?!\b(?:and|but)\b)[^.;!?])*\b(?:open|closed|full|fully)\b)/i);
  return parts.some((part) => {
    const [open, closed, full] = [SAYS_OPEN, SAYS_CLOSED, SAYS_FULL].map((words) => words.test(part));
    // "Not open" has both words. A part that still mixes them is left to the rules above.
    const says = full ? "full" : closed ? "closed" : open ? "open" : null;
    if (!says || (closed && open && !/\b(?:not|never)\b|n't\b/i.test(part))) return false;
    const days = findDays(part.replace(PERIODS, ""), thisDay);
    const statuses = days.flatMap((day) => asked.find((item) => item.day === day)?.status ?? []);
    if (says === "open") return statuses.includes("closed");
    // In "Wednesday 8 to 5, Thursday but fully booked, Friday 8 to 5" it is unclear
    // which day is full, so "full" is only wrong when no day is.
    return statuses.includes("open") && !(says === "full" && asked.some(({ status }) => status === "full"));
  });
}

/** "8am", "8:00", "08h00" and "8 a.m." all become "08:00". */
export function timesIn(text: string): string[] {
  const TIME = /\b(\d{1,2})(?:[:h.](\d{2}))?\s?([ap])\.?m\b|\b(\d{1,2})[:h](\d{2})\b/gi;
  return [...text.matchAll(TIME)].flatMap(([, hour12, minute12, half, hour24, minute24]) => {
    const hour = half ? (Number(hour12) % 12) + (half.toLowerCase() === "p" ? 12 : 0) : Number(hour24);
    return hour > 23 ? [] : [`${String(hour).padStart(2, "0")}:${minute12 ?? minute24 ?? "00"}`];
  });
}
