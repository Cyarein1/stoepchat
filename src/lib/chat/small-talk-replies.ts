import { HANDOVER_MESSAGE, HANDOVER_MESSAGE_ISIZULU } from "./messages";
import type { SmallTalk } from "./small-talk";

/** Everything the bot deals with itself, without the owner and without a source. */
export type Aside = SmallTalk | "compliment" | "chat" | "unrelated" | "waiting";

/**
 * Fixed wording, not written by the model: these replies have no source to
 * check them against, so there must be nothing in them that could be wrong.
 */
const ENGLISH: Record<Aside, (business: string) => string> = {
  greeting: () => "Hello! How can we help?",
  how_are_you: () => "We're doing well, thank you! How can we help you today?",
  wishes: () => "Thank you, the same to you!",
  thanks: () => "You're welcome!",
  about_bot: (business) => `I'm an automated assistant, not a person. I can answer questions about ${business}. To reach the team, type "person".`,
  nothing: () => "Okay! We're here if you need anything else.",
  compliment: () => "Thank you, that's kind of you! Is there anything else we can help with?",
  chat: () => "It's nice to chat! Is there anything we can help you with?",
  unrelated: (business) => `Sorry, I can only help with questions about ${business}. To reach the team, type "person".`,
  waiting: () => "Your question is with the team. Is there anything else we can help with?",
};
const ISIZULU: typeof ENGLISH = {
  greeting: () => "Sawubona! Singakusiza ngani?",
  how_are_you: () => "Siyaphila, siyabonga! Singakusiza ngani namuhla?",
  wishes: () => "Siyabonga, nakuwe futhi!",
  thanks: () => "Wamukelekile!",
  about_bot: (business) => `Ngingumsizi ozenzakalelayo, angiyena umuntu. Ngingaphendula imibuzo mayelana ne-${business}. Bhala "umuntu" ukuze ukhulume nethimba.`,
  nothing: () => "Kulungile! Silapha uma udinga okunye.",
  compliment: () => "Siyabonga kakhulu! Kukhona okunye esingakusiza ngakho?",
  chat: () => "Kumnandi ukuxoxa nawe! Kukhona esingakusiza ngakho?",
  unrelated: (business) => `Uxolo, ngingasiza kuphela ngemibuzo mayelana ne-${business}. Bhala "umuntu" ukuze ukhulume nethimba.`,
  waiting: () => "Umbuzo wakho usethimbeni. Kukhona okunye esingakusiza ngakho?",
};

export const asideReply = (about: Aside, business: string, isiZulu: boolean) => (isiZulu ? ISIZULU : ENGLISH)[about](business);

/** "Hello?" after we promised to check with the team is not the start of a new chat. */
export const isStillWaiting = (lastReply?: string) =>
  [HANDOVER_MESSAGE, HANDOVER_MESSAGE_ISIZULU, ENGLISH.waiting(""), ISIZULU.waiting("")].includes(lastReply ?? "");
