import type { Language } from "@/lib/language/translate";

/** Fixed wording customers see. Kept in one place so chat and email agree. */
export const HANDOVER_MESSAGE = "Let me check with the team and get back to you.";
export const HANDOVER_MESSAGE_ISIZULU = "Ake ngibuze ithimba, bese sibuyela kuwe.";
export const EXPIRED_MESSAGE = "The team will contact you during business hours.";

export const handoverMessage = (language?: Language) =>
  language === "isizulu" ? HANDOVER_MESSAGE_ISIZULU : HANDOVER_MESSAGE;
