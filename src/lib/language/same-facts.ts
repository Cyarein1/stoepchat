import { SAYS_CLOSED, SAYS_FULL, SAYS_OPEN } from "@/lib/calendar/check";

/**
 * Did a translation keep what matters? A model once turned "you close" into
 * "you open". This is ordinary code, so it always runs.
 */
export const DAYS: [english: RegExp, isizulu: RegExp][] = [
  [/\bmon(?:days?)?\b/i, /msombuluko/i],
  [/\btue(?:s|sdays?)?\b/i, /lwesibili/i],
  [/\bwed(?:nesdays?)?\b/i, /lwesithathu/i],
  [/\bthu(?:rs|rsdays?)?\b/i, /lwesine/i],
  [/\bfri(?:days?)?\b/i, /lwesihlanu/i],
  [/\bsat(?:urdays?)?\b/i, /mgqibelo/i],
  [/\btomorrow\b/i, /kusasa/i],
  [/\b(?:today|tonight|now)\b/i, /namhlanje|namuhla/i],
];
// "ISonto" is Sunday, but also "week", so only a missing Sunday is a mistake.
const SUNDAY = { english: /\bsun(?:days?)?\b/i, isizulu: /sonto/i };

const ZULU_CLOSED = /val(?:a|e|i|w)|asi(?:zo|zu|zuku)?vul|ngeke si\w*vul|ayivul|akuvul/i;
const ZULU_OPEN = /vul/i;
const ZULU_FULL = /gcwel|asi\w* (?:\w+ )?(?:ukubhuk|ama-?bhuk|ama-?book)/i;
const ENGLISH_NOT = /\b(?:not|no|never|cannot|without)\b|n't\b/i;
const ZULU_NOT = /\b(?:asi|aku|ayi|awu|aka|ali|azi|aba|angi|ngeke|cha|hhayi|ngaphandle|kungabi|singa)\w*/i;

/** A customer's message and its English version. The English may add digits, but not lose any. */
export function understoodCorrectly(isizulu: string, english: string): boolean {
  const known = new Set(numbersIn(english));
  return numbersIn(isizulu).every((number) => known.has(number)) &&
    DAYS.every(([inEnglish, inIsizulu]) => !inIsizulu.test(isizulu) || inEnglish.test(english)) &&
    // Only these two words, because a customer can ask about closing in many ways.
    !(/\bniva(?:la|liwe)\b/i.test(isizulu) && !SAYS_CLOSED.test(english) && !/\bclos/i.test(english));
}

/** Our own answer and its isiZulu version. Stricter: nothing added and nothing lost. */
export function saysTheSame(english: string, isizulu: string): boolean {
  const [before, after] = [numbersIn(english), numbersIn(isizulu)].map((numbers) => [...new Set(numbers)].sort().join(" "));
  if (before !== after) return false;
  if (DAYS.some(([inEnglish, inIsizulu]) => inEnglish.test(english) !== inIsizulu.test(isizulu))) return false;
  if (SUNDAY.english.test(english) && !SUNDAY.isizulu.test(isizulu)) return false;
  if (ENGLISH_NOT.test(english) && !ZULU_NOT.test(isizulu)) return false;
  if (SAYS_FULL.test(english) && !ZULU_FULL.test(isizulu)) return false;
  const closes = SAYS_CLOSED.test(english) || /\bclos/i.test(english);
  if (closes !== ZULU_CLOSED.test(isizulu)) return false;
  return !SAYS_OPEN.test(english) || closes || ZULU_OPEN.test(isizulu);
}

/** "R1 450" and "R1450" are the same number. */
export function numbersIn(text: string): string[] {
  return text.replace(/(\d)[ ,\u00a0](?=\d{3}(?!\d))/g, "$1").match(/\d+/g) ?? [];
}
