/** Fixed messages customers see on WhatsApp, in English and isiZulu. */
type Business = { name: string; phone: string | null; bot_greeting: string };

// Short, but it says the three things that matter: it is a machine, messages
// are kept (POPIA), and a person is one word away (also one of Meta's rules).
const NOTICE = `This is an automated assistant. Your messages are saved so the team can help you. Type "person" to reach the team.`;

const NOTICE_ISIZULU = `Lona ngumsizi ozenzakalelayo. Imilayezo yakho iyagcinwa ukuze ithimba likwazi ukukusiza. Bhala "umuntu" ukuze ukhulume nethimba.`;

export const welcome = ({ bot_greeting }: Business, isiZulu = false) => `${bot_greeting}\n\n${isiZulu ? NOTICE_ISIZULU : NOTICE}`;
/** When the first message already is a question, so nobody has to ask again. */
export const introduction = ({ name }: Business, isiZulu = false) =>
  isiZulu ? `Siyakwamukela kwa-${name}. ${NOTICE_ISIZULU}` : `Welcome to ${name}. ${NOTICE}`;

const ENGLISH = {
  helloAgain: "Hello again! How can we help?",
  youAreWelcome: "You're welcome!",
  stillWaiting: "The team has your question and will reply here.",
};
const ISIZULU: typeof ENGLISH = {
  helloAgain: "Sawubona futhi! Singakusiza ngani?",
  youAreWelcome: "Wamukelekile!",
  stillWaiting: "Ithimba liwutholile umbuzo wakho, lizophendula lapha.",
};
export const smallTalk = (isiZulu: boolean) => (isiZulu ? ISIZULU : ENGLISH);
/** Nobody can tell the language of a photo, so this one is in English. */
export const TEXT_ONLY =
  `Sorry, I can only read typed messages, not photos, voice notes or files. Please type your question, or type "person" to reach the team.`;

export const notAvailable = ({ name, phone }: Business) =>
  `${name} isn't answering messages here at the moment.${phone ? ` Please call ${phone}.` : " Please try again later."}`;

/** Sent an hour before WhatsApp stops us from replying. Any message from the customer opens it again. */
export const replyIsLate = ({ phone }: Pick<Business, "phone">, isiZulu = false) => isiZulu
  ? `Uxolo, ithimba alikakwazi ukuphendula. I-WhatsApp isivumela ukuthi siphendule amahora angu-24 kuphela ngemva komlayezo wakho wokugcina, ngakho sicela uthumele noma yimuphi umlayezo lapha ukuze umbuzo wakho uhlale uvuliwe.${phone ? ` Noma usishayele ku-${phone}.` : ""}`
  : `Sorry, the team hasn't been able to reply yet. WhatsApp only lets us answer for 24 hours after your last message, so please send any message here to keep your question open.${phone ? ` Or call us on ${phone}.` : ""}`;

/** Shown in the owner's view of the chat. */
export const NOT_READABLE = "(Sent a photo, voice note or file, which can't be shown here)";

export const withSources = (text: string, titles: string[] = []) =>
  titles.length > 0 ? `${text}\n\nSource: ${titles.join(", ")}` : text;
