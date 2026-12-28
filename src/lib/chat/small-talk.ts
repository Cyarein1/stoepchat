/** Messages that are no question. Without this, "Hi" would be sent to the owner. */
export type SmallTalk = "greeting" | "how_are_you" | "wishes" | "thanks" | "about_bot" | "nothing";

const NAME = "(?: (?:there|again|all|everyone|guys|team|sir|madam|ma'am|bro|sis))?";
const GREETING = "(?:hi+|hey+|hel+o+|hallo|haai|howzit|heita|hola|yo|sawubona|sanbonani|sanibonani|molo|molweni|dumela(?:ng)?|avuxeni|ndaa|good (?:morning|afternoon|evening|day)|morning|afternoon|evening|goeie ?(?:more|middag|naand|dag)|greetings)";
const HOW_ARE_YOU = "(?:(?:and )?how(?: are| r|'re) (?:you|u|ya|things)(?: all)?(?: doing| keeping| feeling)?|how(?:'s|s| is) (?:it going|it|your day(?: going)?|things|life|everything)|how do you do|what'?s up|wass?up|sup|are you (?:well|ok|okay|good)|u?njani|ninjani|kunjani|hoe gaan dit(?: met (?:jou|julle))?)(?: today| this (?:morning|afternoon|evening))?";
const FINE = "(?:(?:i'm|im|i am|we're|we are) (?:also |very |doing )?(?:good|fine|well|great|ok|okay)(?: too| also)?|(?:good|fine|ngiyaphila|siyaphila)(?: too)?)(?: thanks?(?: you)?| ngiyabonga)?";
const THANKS = "(?:(?:ok(?:ay)?|great|perfect|cool|sharp) )?(?:thanks?(?: you)?|thank u|thx|tx|ty|dankie|ngiyabonga|enkosi|siyabonga|ke a leboha)(?: (?:so much|a lot|very much|a million|baie|kakhulu))?";
const NOTHING = "(?:ok(?:ay)?|k|kk|cool|great|perfect|sharp|noted|awesome|alright|no problem|bye|goodbye|good night|lol|(?:ha){2,}|no(?:pe)?(?: thanks?(?: you)?)?|that's all|nothing(?: else)?)";
const BEING = "(?:(?:real|actual|live|human) )*(?:bot|chatbot|robot|machine|computer|ai|person|human|human being)";
const ABOUT_BOT = `(?:(?:are you|are u|r u|is this|am i (?:talking|chatting|speaking) (?:to|with)) (?:just )?(?:an? )?${BEING}(?: or (?:an? )?${BEING})?|(?:who|what) are you|who is this|what(?:'s|s| is) your name|what can you (?:do|help(?: me)? with))`;
const WISHES = "(?:(?:happy|merry|blessed) (?:new year|christmas|xmas|easter|holidays|festive season)|compliments(?: of the (?:new )?season)?|(?:have|enjoy) (?:a |your )?(?:good |nice |great |lovely |blessed )?(?:day|evening|weekend|holiday))(?: (?:to )?(?:you|u)(?: all| too)?)?";
const HELLO = `(?:${GREETING}(?: ${GREETING})?${NAME} )?`;

const rules: [SmallTalk, RegExp][] = [
  ["greeting", new RegExp(`^${GREETING}(?: ${GREETING})?${NAME}$`)],
  ["how_are_you", new RegExp(`^${HELLO}(?:${FINE} )?${HOW_ARE_YOU}${NAME}$|^${FINE} (?:and )?(?:you|u|yourself|wena)$`)],
  ["wishes", new RegExp(`^${HELLO}${WISHES}${NAME}$`)],
  ["thanks", new RegExp(`^${THANKS}${NAME}(?: bye| goodbye)?$`)],
  ["about_bot", new RegExp(`^${HELLO}${ABOUT_BOT}$`)],
  ["nothing", new RegExp(`^(?:${NOTHING}(?: ${NOTHING})?${NAME}|${FINE})$`)],
];

/** Null when it could be a question. The whole message must match, not a part. */
export function findSmallTalk(message: string): SmallTalk | null {
  const text = message.toLowerCase().replace(/[‘’`]/g, "'").replace(/[^\p{L}\p{N}']+/gu, " ").trim();
  // Only emoji or dots. A question mark alone means "hello, anyone there?"
  if (!text) return message.includes("?") ? "greeting" : "nothing";
  return rules.find(([, pattern]) => pattern.test(text))?.[0] ?? null;
}

/** A greeting alone says little, but it does say which language to greet back in. */
export const greetsInIsiZulu = (message: string) =>
  /\b(?:sawubona|sanibonani|sanbonani|unjani|ninjani|kunjani|yebo|siyabonga|ngiyabonga|ngiyaphila|siyaphila)\b/i.test(message);
