import { addDays, dayRange, daysBetween, MONTHS, toDay, weekdayIndex, WEEKDAYS, type Day } from "./dates";
import { easterSunday, nextHolidays } from "./holidays";

/** Longer periods are left to the normal opening hours. */
const MAX_DAYS = 16;

type Found = { at: number; end: number; days: Day[]; isWeekday?: boolean };
type Rule = { pattern: RegExp; isWeekday?: boolean; days: (match: RegExpMatchArray, today: Day) => (Day | null)[] };

const WEEKDAY = "mon(?:day)?|tue(?:s|sday)?|wed(?:s|nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?";
const MONTH = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const ORDINAL = "(?:st|nd|rd|th)?";

const rules: Rule[] = [
  { pattern: /\b(?:the )?day after (?:tomorrow|tmrw?|tmro)\b/g, days: (_, today) => [addDays(today, 2)] },
  { pattern: /\b(?:tomorrow|tomorow|tommorr?ow|tmrw?|tmro|2moro)\b/g, days: (_, today) => [addDays(today, 1)] },
  { pattern: /\b(?:today|2day|tonight|right now|this (?:morning|afternoon|evening)|now|still open|later on)\b/g, days: (_, today) => [today] },
  { pattern: /\bnext weekend\b/g, days: (_, today) => [...weekend(today), ...weekend(addDays(today, 7))] },
  { pattern: /\bweekend\b/g, days: (_, today) => weekend(today) },
  { pattern: /\bthis week\b/g, days: (_, today) => dayRange(today, addDays(today, 6 - weekdayIndex(today))) },
  { pattern: /\bnext week\b/g, days: (_, today) => { const monday = addDays(today, 7 - weekdayIndex(today)); return dayRange(monday, addDays(monday, 6)); } },

  // 2026-12-24, 24/12/2026 and "on 24/12". South Africans write the day first.
  { pattern: /\b(20\d\d)-(\d\d)-(\d\d)\b/g, days: ([, year, month, date]) => [toDay(+year, +month, +date)] },
  { pattern: /\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d\d|\d\d)\b/g, days: ([, date, month, year]) => [toDay(year.length === 2 ? 2000 + +year : +year, +month, +date)] },
  { pattern: /(?<=\b(?:on|for|by|from|to|until|till|between|and) (?:the )?)(\d{1,2})\/(\d{1,2})\b(?!\/)/g, days: ([, date, month], today) => [nextDate(today, +month, +date)] },

  // "24-26 December", "24 to 26 Dec"
  {
    pattern: new RegExp(String.raw`\b(\d{1,2})${ORDINAL}\s*(?:-|–|to|until|till|and)\s*(\d{1,2})${ORDINAL}\s*(?:of )?(${MONTH})\b`, "g"),
    days: ([, first, last, month], today) => {
      const end = nextDate(today, monthNumber(month), +last);
      const start = end && toDay(+end.slice(0, 4), monthNumber(month), +first);
      return start && end && start <= end ? dayRange(start, end) : [];
    },
  },
  // "24 December", "24th of Dec 2026", "December 24"
  { pattern: new RegExp(String.raw`\b(\d{1,2})${ORDINAL}\s*(?:of )?(${MONTH})\b(?:,? (20\d\d))?`, "g"), days: ([, date, month, year], today) => [exactDate(today, date, month, year)] },
  { pattern: new RegExp(String.raw`\b(${MONTH}) (?:the )?(\d{1,2})${ORDINAL}\b(?!:)(?:,? (20\d\d))?`, "g"), days: ([, month, date, year], today) => [exactDate(today, date, month, year)] },
  // "the 24th", but not "the 2nd car"
  {
    pattern: /\bthe (\d{1,2})(?:st|nd|rd|th)\b(?=\s*(?:$|[?.!,;)-]|(?:at|and|or|to|until|till|from|for|if|please|in|around|before|after|between|morning|afternoon)\b))/g,
    days: ([, date], today) => [nextDateOfMonth(today, +date)],
  },

  // Holidays by name
  { pattern: /\bbetween (?:christmas|xmas) and new year'?s?(?: day)?\b|\b(?:over|during|around) (?:christmas|xmas|new year'?s?|the (?:festive|december|holiday)\w*)|\b(?:christmas|xmas) (?:time|period|holidays|season|week|break)\b|\b(?:festive|year[- ]end)(?: season| period| time| holidays?)?\b|\bdecember (?:holidays?|break|shutdown|trading|hours)\b/g, days: festive },
  { pattern: /\b(?:christmas|xmas) eve\b/g, days: (_, today) => [nextDate(today, 12, 24)] },
  { pattern: /\bnew year'?s'? eve\b/g, days: (_, today) => [nextDate(today, 12, 31)] },
  { pattern: /\b(?:christmas|xmas)\b/g, days: (_, today) => [nextDate(today, 12, 25)] },
  { pattern: /\bboxing day\b|\bday of goodwill\b/g, days: (_, today) => [nextDate(today, 12, 26)] },
  { pattern: /\bnew year'?s?\b/g, days: (_, today) => [nextDate(today, 1, 1)] },
  { pattern: /\bgood friday\b/g, days: (_, today) => named(today, /good friday/) },
  { pattern: /\beaster (?:monday)\b|\bfamily day\b/g, days: (_, today) => named(today, /family day/) },
  { pattern: /\beaster\b/g, days: easter },
  { pattern: /\bhuman rights day\b/g, days: (_, today) => named(today, /human rights/) },
  { pattern: /\bfreedom day\b/g, days: (_, today) => named(today, /freedom/) },
  { pattern: /\b(?:workers?'?s?|labou?r|may) day\b/g, days: (_, today) => named(today, /workers/) },
  { pattern: /\byouth day\b/g, days: (_, today) => named(today, /youth/) },
  { pattern: /\bwom[ae]n'?s'? day\b/g, days: (_, today) => named(today, /women/) },
  { pattern: /\b(?:heritage|braai) day\b/g, days: (_, today) => named(today, /heritage/) },
  { pattern: /\bday of reconciliation\b|\breconciliation day\b/g, days: (_, today) => named(today, /reconciliation/) },
  { pattern: /\bpublic holiday\b/g, days: (_, today) => nextHolidays(today, () => true).slice(0, 1) },

  // Weekdays last, so "Saturday 2 January" has used up its date already. "Mondays"
  // is about every week, so it is not a day. "Next Friday" can mean two days.
  {
    isWeekday: true,
    pattern: new RegExp(String.raw`(?:(?<=\b(next|this|coming|on|by|for|from|to|until|till|open|closed|and|or|between) )|)\b(${WEEKDAY})\b(?!'?s\b)`, "g"),
    days: ([, before, name], today) => {
      // "Sun damage", "it sat outside", "I wed in May"
      if (/^(?:sun|sat|wed)$/.test(name) && !before) return [];
      const index = WEEKDAYS.findIndex((day) => day.toLowerCase().startsWith(name.slice(0, 3)));
      const next = addDays(today, (index - weekdayIndex(today) + 7) % 7);
      return before === "next" ? [next, addDays(next, 7)] : [next];
    },
  },
];

/**
 * The days a customer means, from today on. Ordinary code, because a language
 * model is unreliable at "what date is next Friday?" and would sound certain.
 */
export function findDays(question: string, today: Day): Day[] {
  const original = question.toLowerCase().replace(/[‘’`]/g, "'").replace(/\s+/g, " ");
  // "Your Saturday hours normally?" is about every week.
  const isGeneral = /\b(?:normal(?:ly)?|usual(?:ly)?|regular(?:ly)?|typical(?:ly)?|every|each)\b/.test(original);
  let text = original.replace(/\b24\/7\b/g, "    ");
  const found: Found[] = [];
  for (const { pattern, isWeekday, days } of rules) {
    if (isWeekday && isGeneral) continue;
    for (const match of text.matchAll(pattern)) {
      const known = days(match, today).filter((day) => day !== null);
      if (known.length === 0) continue;
      found.push({ at: match.index, end: match.index + match[0].length, days: known, isWeekday });
    }
    // Each word counts once: "day after tomorrow" is not also "tomorrow".
    for (const { at, end } of found) text = text.slice(0, at) + " ".repeat(end - at) + text.slice(end);
  }

  found.sort((a, b) => a.at - b.at);
  const gapAfter = (index: number, list: Found[]) => original.slice(list[index].end, list[index + 1]?.at ?? 0).trim();
  // "Friday 18 December" is one day. "Friday 19 December" doesn't exist, so both
  // stay, and the customer hears about each.
  const single = found.filter(({ days, isWeekday }, index) => {
    const says = (other: Found | undefined, gap: string) =>
      other !== undefined && !other.isWeekday && /^[,(]?(?: ?the)?$/.test(gap) &&
      weekdayIndex(days[0]) === weekdayIndex(other.days[0]);
    return !isWeekday || !(says(found[index + 1], gapAfter(index, found)) || (index > 0 && says(found[index - 1], gapAfter(index - 1, found))));
  });

  const all = single.flatMap(({ days, end }, index) => {
    const next = single[index + 1];
    const gap = next ? gapAfter(index, single) : "";
    const isRange = /^(?:-|–|to|until|till|through|up to)$/.test(gap) ||
      (gap === "and" && /\bbetween\b/.test(original.slice(0, end)));
    if (!next || !isRange) return days;
    // "Friday to Monday": the Monday after that Friday.
    let last = next.days[0];
    if (last < days[0] && daysBetween(last, days[0]) < 7) last = addDays(last, 7);
    next.days = [last];
    return dayRange(days[0], last);
  });
  return [...new Set(all)].filter((day) => day >= today).toSorted().slice(0, MAX_DAYS);
}

const monthNumber = (name: string) => MONTHS.findIndex((month) => month.toLowerCase().startsWith(name.slice(0, 3))) + 1;

function exactDate(today: Day, date: string, month: string, year?: string): Day | null {
  return year ? toDay(+year, monthNumber(month), +date) : nextDate(today, monthNumber(month), +date);
}

/** Without a year, people mean the next time that date comes round. */
function nextDate(today: Day, month: number, date: number): Day | null {
  const year = Number(today.slice(0, 4));
  return [year, year + 1].map((each) => toDay(each, month, date)).find((day) => day !== null && day >= today) ?? null;
}

function nextDateOfMonth(today: Day, date: number): Day | null {
  const [year, month] = today.split("-").map(Number);
  return [0, 1, 2].map((ahead) => toDay(year + Math.floor((month - 1 + ahead) / 12), ((month - 1 + ahead) % 12) + 1, date))
    .find((day) => day !== null && day >= today) ?? null;
}

/** The coming Saturday and Sunday, or what is left of this weekend. */
function weekend(today: Day): Day[] {
  const saturday = addDays(today, 5 - weekdayIndex(today));
  return [saturday, addDays(saturday, 1)];
}

const named = (today: Day, name: RegExp) => nextHolidays(today, (holiday) => name.test(holiday.toLowerCase())).slice(0, 1);

function easter(_: RegExpMatchArray, today: Day): Day[] {
  const year = Number(today.slice(0, 4));
  const sunday = [year, year + 1].map(easterSunday).find((day) => addDays(day, 1) >= today)!;
  return dayRange(addDays(sunday, -2), addDays(sunday, 1));
}

/** 24 December to 2 January, also when asked in the middle of it. */
function festive(_: RegExpMatchArray, today: Day): Day[] {
  const year = Number(today.slice(0, 4)) - (today.slice(5) <= "01-02" ? 1 : 0);
  return dayRange(toDay(year, 12, 24)!, toDay(year + 1, 1, 2)!);
}
