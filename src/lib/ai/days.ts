/**
 * Finds days in an answer that its sources say nothing about.
 *
 * An owner had filled in Monday to Friday and Sunday. The bot told a customer
 * "Monday to Saturday". A customer who then drives there on Saturday finds a
 * closed door, so days are checked in code, like prices.
 */

const WEEK = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const DAY = "(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:days?)?";
const RANGE = new RegExp(String.raw`\b(${DAY})\s*(?:-|–|—|to|until|till|through)\s*(${DAY})\b`, "gi");
const SINGLE = new RegExp(String.raw`\b${DAY}\b`, "gi");

const GROUPS: [RegExp, string[]][] = [
  [/\bweekdays?\b/i, WEEK.slice(0, 5)],
  [/\bweekends?\b/i, WEEK.slice(5)],
  [/\b(?:every ?day|daily|(?:7|seven) days a week)\b/i, WEEK],
  [/\bpublic holidays?\b/i, ["public holidays"]],
];

export function findUnsupportedDays(answer: string, sources: string[]): string[] {
  const known = new Set(sources.flatMap((source) => [...daysIn(source)]));
  // "Your chair sat in the sun" is not about days. Owners do write "sun closed",
  // so in their own text these small words count.
  const plain = answer.replace(/\b(?:sat|sun|wed)\b(?!\s*(?:-|–|—))/g, "");
  return [...daysIn(plain)].filter((day) => !known.has(day));
}

function daysIn(text: string): Set<string> {
  const ranges = [...text.matchAll(RANGE)].flatMap(([, from, to]) => between(from, to));
  const singles = [...text.matchAll(SINGLE)].map(([word]) => short(word));
  const groups = GROUPS.flatMap(([pattern, days]) => (pattern.test(text) ? days : []));
  return new Set([...ranges, ...singles, ...groups]);
}

const short = (day: string) => day.slice(0, 3).toLowerCase();

/** "Saturday to Monday" goes past the end of the week. */
function between(from: string, to: string): string[] {
  const first = WEEK.indexOf(short(from));
  const length = ((WEEK.indexOf(short(to)) - first + 7) % 7) + 1;
  return Array.from({ length }, (_, step) => WEEK[(first + step) % 7]);
}
