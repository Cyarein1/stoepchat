import { isiZuluRules } from "./isizulu-rules";

/**
 * Questions that always go to a person, whatever the bot knows.
 *
 * Plain keyword rules, on purpose: they are predictable, testable and cannot be
 * talked out of it. They run before the model is called. When in doubt they
 * hand over, because an unnecessary handover costs the owner a minute, while a
 * wrong promise about money costs trust.
 */
export type EscalationTrigger = "complaint" | "money" | "person" | "lost_item";

const APPOINTMENT = "(?:booking|appointment|slot|session|reservation|time|date)s?";

// Words for something that went wrong, in any trade.
const FAULT = "(?:scratch\\w*|dent\\w*|mark|stain\\w*|crack\\w*|leak\\w*|nois[ey]\\w*|smell\\w*|pain\\w*|sore|rash|burn\\w*|broken|damag\\w*|missing|fault\\w*|problem|issue)";

// Leaving the car itself is normal. Leaving the car keys behind is not.
const NOT_THE_CAR = "(?!(?:\\w+ )?(?:car|bakkie|vehicle|truck|van|bike|motorbike|taxi)\\b(?!'s)(?! ?(?:keys?|seat|radio|papers|licen[cs]e)))";

const rules: { trigger: EscalationTrigger; patterns: RegExp[] }[] = [
  {
    trigger: "complaint",
    patterns: [
      /\bcomplain(?:t|ts|ing)?\b/,
      /\b(?:unhappy|disappoint(?:ed|ing)|unacceptable|disgust(?:ed|ing)|furious|angry|upset)\b/,
      /\b(?:terrible|awful|horrible|pathetic|useless|shocking|rude|worst)\b/,
      /\b(?:not|never|isn't|wasn't|aren't) (?:\w+ )?(?:happy|satisfied|impressed|good enough)\b/,
      /\b(?:bad|poor|terrible) (?:service|experience|job|work)\b/,
      /\b(?:scam|scammed|fraud|rip ?-?off|ripped (?:me )?off|crooks?|cheat(?:ed|ing)?|lied to (?:me|us))\b/,
      /\b(?:ruined|damaged|broke|burnt|burned|messed up|botched) (?:my|our)\b/,
      /\bwaste of (?:time|money)\b/,
      // Finished work that is not right. People often say this calmly.
      /\bstill (?:\w+ )?(?:making|leaking|broken|faulty|blocked|sore|dirty|the same|(?:not|isn't|doesn't|won't) \w+)\b/,
      /\bsame (?:problem|issue|noise|fault|leak)\b/,
      /\bworse (?:than|now|after|since)\b/,
      /\b(?:didn't|did not|haven't|have not|hasn't) (?:\w+ )?(?:fix\w*|repair\w*|work|last\w*|finish\w*)\b|\bnot (?:fixed|repaired|finished)\b/,
      new RegExp(`\\b${FAULT}\\b.{0,30}\\b(?:is|are|has come|came) back\\b`),
      new RegExp(`\\b${FAULT}\\b.{0,40}\\b(?:since|after) (?:you|your|i (?:collected|fetched|picked|got|left))\\b`),
      new RegExp(`\\b(?:since|after) (?:you|your|i (?:collected|fetched|picked|got|left))\\b.{0,50}\\b${FAULT}\\b`),
      /\b(?:hello ?peter|lawyer|attorney|legal action|consumer (?:commission|protection)|report you)\b/,
      /\b(?:still waiting|nobody (?:came|called|answered|showed)|no ?-?one (?:came|called|answered|showed)|never (?:came|arrived|showed))\b/,
      /\b(?:nobody|no ?-?one) (?:\w+ ){0,2}(?:told|tells|telling|said|says|informed)\b/,
    ],
  },
  {
    trigger: "money",
    patterns: [
      // Refunds
      /\b(?:refund\w*|reimburs\w*|money ?back|my money|deposit back)\b/,
      // Discounts and price exceptions
      /\b(?:discount\w*|cheaper|negotiab\w*|negotiate|price ?-?match|waive|haggle|voucher code|promo code)\b/,
      /\b(?:better|lower|best|special|reduced|student|pensioner) (?:price|rate|deal)\b/,
      /\b(?:lower|reduce|drop|bring down) (?:the |your |it )?(?:price|amount|cost|a (?:bit|little))\b/,
      /\b(?:do|make|get|give) (?:it|this|that|me) (?:\w+ )?for (?:less|r ?\d+)\b/,
      /\b(?:can|could|will|would) (?:you|u|we) (?:do|make)\b.{0,40}\bfor (?:only |just )?r ?\d/,
      /\b(?:knock|take|get) (?:some|something|r ?\d+|\d+ ?%|a bit) off\b/,
      // Cancelling or changing a booking
      /\bcancel\w*\b/,
      /\b(?:reschedul\w*|postpone\w*)\b/,
      new RegExp(`\\b(?:chang|mov|shift|switch|swap)(?:e|es|ed|ing)?\\b.{0,30}\\b${APPOINTMENT}\\b`),
      new RegExp(`\\b(?:push|bring)\\b.{0,30}\\b${APPOINTMENT}\\b.{0,15}\\b(?:back|forward|out)\\b`),
      // The same, without the word "booking"
      /\b(?:can't|cannot|can not|cant|won't|wont|unable to|not able to)\b.{0,20}\b(?:make (?:it|my|the)|come|attend|be there|get there)\b/,
      /\b(?:come|bring|do|make)\b.{0,40}\b(?:instead|rather than)\b/,
      /\brunning late\b/,
      // Paying later or in parts
      /\b(?:instal?ments?|lay-?bye?|pay (?:it |this |that |you )?(?:off|later|next (?:week|month)|month end|at month))\b/,
      /\bpay\w* .{0,15}\b(?:half|part|some|a bit|a portion)\b.{0,30}\b(?:later|after\w*|rest|balance|now|next)\b/,
      // Payment problems
      /\b(?:over ?-?charged|double ?-?charged|charged (?:me )?(?:twice|double|too much|wrong|more)|wrong amount)\b/,
      /\b(?:payment|card|eft|transfer|transaction)\b.{0,30}\b(?:fail\w*|declin\w*|problem|issue|error|stuck|pending|bounced|didn't|not (?:gone|going|working|reflect\w*))\b/,
      /\b(?:problem|issue|trouble)\b.{0,20}\b(?:paying|payment|invoice|bill)\b/,
      /\bpaid (?:twice|already|but)\b|\balready paid\b/,
    ],
  },
  {
    trigger: "person",
    patterns: [
      /\b(?:speak|talk|chat) (?:to|with) (?:a |an |the |some ?|your )?(?:real |actual |live )?(?:person|human|someone|somebody|one|owner|manager|boss|agent|staff|team|consultant)\b/,
      // What our WhatsApp welcome tells people to type.
      /^\W*(?:a )?(?:person|human|agent|operator)(?: please| pls)?\W*$/,
      /\b(?:real|actual|live) (?:person|human|agent)\b/,
      // "Is somebody there?", but not "is somebody there on Saturday?"
      /\b(?:is|isn't)(?: there)? (?:any|some) ?-?(?:one|body) (?:else )?(?:there|here|around|available|i can|who can)\b(?!,? (?:on|at|this|next|today|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day))/,
      /\b(?:this|that|you|it)(?:'re| are|'s| is)?(?: not|n't)(?: \w+)? help(?:ing|ful)?\b/,
      /\b(?:a|any) human\b|\bhuman (?:please|being|agent)\b/,
      /\b(?:call|phone|ring|contact|whatsapp) me\b/,
      /\b(?:get|want|need|give me|put me through to) (?:the |a |your )?(?:manager|owner|boss|supervisor)\b/,
    ],
  },
  {
    // The bot may know the rule about belongings, but only a person can go and look.
    // "Can I leave my things in the car?" is a question about the rule, so that is not in here.
    trigger: "lost_item",
    patterns: [
      new RegExp(`\\b(?:left|forgot(?:ten)?) (?:my|our|his|her|a|an|some) ${NOT_THE_CAR}(?!.{0,40}\\bat home\\b)`),
      /\b(?:left|forgot(?:ten)?) (?:it|them|something|stuff|things) (?:there|behind|(?:in|inside|on|at) (?:the|your|my))\b/,
      /\bleft (?:\w+ ){1,3}behind\b|\blost property\b|\blost (?:and|&|n) found\b/,
      /\blost (?:my|our|his|her|a|an) .{1,30}\b(?:there|(?:in|at) (?:the car|my car|your))\b/,
      new RegExp(`\\b(?:did|have|has) (?:you|u|anyone|anybody|someone|somebody|the team)(?: \\w+)? (?:find|found|see|seen|pick(?:ed)? up) (?:my|our|his|her) ${NOT_THE_CAR}`),
      new RegExp(`\\bmy ${NOT_THE_CAR}(?:\\w+ ){1,3}(?:still |maybe |probably )?(?:in|inside|at) (?:the|my|your) (?:car|bakkie|office|shop|salon|workshop|place|reception|waiting room)\\b(?=.{0,30}\\b(?:keep|check|look|find|fetch|collect)\\b)`),
      new RegExp(`\\bmy ${NOT_THE_CAR}(?:\\w+ ){1,3}(?:(?:was|were|is|are|got|has been|may have been|might have been|must have been) left|(?:is|are) still with you|fell out)\\b`),
      // "Check for my wallet in the car", but not "check my brakes"
      new RegExp(`\\b(?:look(?:ing)?|check|search|watch|keep an eye) (?:out )?(?:for|if|on) my ${NOT_THE_CAR}.{1,40}\\b(?:in|inside|under|at) (?:the|my|your)\\b`),
      /\b(?:gone|missing|disappeared) from (?:my|the|your) (?:car|bakkie|boot|cubby ?hole|bag|office|shop|salon|waiting room)\b/,
    ],
  },
];

/** Returns why a message must go to a person, or null if the bot may try. */
export function findEscalationTrigger(message: string): EscalationTrigger | null {
  const text = message.toLowerCase().replace(/[‘’`]/g, "'").replace(/\s+/g, " ");
  return [...rules, ...isiZuluRules].find(({ patterns }) => patterns.some((pattern) => pattern.test(text)))?.trigger ?? null;
}
