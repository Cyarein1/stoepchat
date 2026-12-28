/** Messages that are no question. Without this, "Hi" would be sent to the owner. */
export type SmallTalk = "greeting" | "thanks" | "nothing";

const NAME = "(?: (?:there|again|all|everyone|guys|team|sir|madam|ma'am|bro|sis))?";
const GREETING = "(?:hi+|hey+|hel+o+|hallo|haai|howzit|heita|hola|yo|sawubona|sanbonani|sanibonani|molo|molweni|dumela(?:ng)?|avuxeni|ndaa|good (?:morning|afternoon|evening|day)|morning|afternoon|evening|goeie ?(?:more|middag|naand|dag)|greetings)";
const HOW_ARE_YOU = "(?: how are you(?: doing)?(?: today)?| unjani| ninjani| kunjani)?";
const THANKS = "(?:(?:ok(?:ay)?|great|perfect|cool|sharp) )?(?:thanks?(?: you)?|thank u|thx|tx|ty|dankie|ngiyabonga|enkosi|siyabonga|ke a leboha)(?: (?:so much|a lot|very much|a million|baie|kakhulu))?";
const NOTHING = "(?:ok(?:ay)?|k|kk|cool|great|perfect|sharp|noted|awesome|alright|no problem|bye|goodbye|good night)";

const rules: [SmallTalk, RegExp][] = [
  ["greeting", new RegExp(`^${GREETING}(?: ${GREETING})?${NAME}${HOW_ARE_YOU}$`)],
  ["thanks", new RegExp(`^${THANKS}${NAME}(?: bye| goodbye)?$`)],
  ["nothing", new RegExp(`^${NOTHING}(?: ${NOTHING})?${NAME}$`)],
];

/** Null when it could be a question. The whole message must match, not a part. */
export function findSmallTalk(message: string): SmallTalk | null {
  const text = message.toLowerCase().replace(/[‘’`]/g, "'").replace(/[^\p{L}\p{N}']+/gu, " ").trim();
  // Only emoji or dots. A question mark alone means "hello, anyone there?"
  if (!text) return message.includes("?") ? "greeting" : "nothing";
  return rules.find(([, pattern]) => pattern.test(text))?.[0] ?? null;
}
