import { z } from "zod";
import { emailAddress, personName } from "./person";

export const MAX_QUESTION_LENGTH = 500;

const slug = z.string().regex(/^[a-z0-9-]{1,80}$/);

export const chatRequestSchema = z.object({
  slug,
  /** Missing on the first message. */
  token: z.uuid().optional(),
  question: z.string().trim().min(1).max(MAX_QUESTION_LENGTH),
});

export const historyRequestSchema = z.object({ slug, token: z.uuid() });

export const contactRequestSchema = z.object({
  slug,
  token: z.uuid(),
  name: personName,
  email: emailAddress,
  // Must really be ticked. The database refuses contact details without it too.
  consent: z.literal(true, "Please tick the box so we may email you."),
});

export type ChatHistory = {
  messages: { from: "customer" | "bot" | "team"; text: string; sourceTitles: string[] }[];
  /** The team has the question, but not where to send the reply. */
  needsContact: boolean;
  /** The team still has to reply. */
  isWaiting: boolean;
};

export type ChatResponse =
  | { kind: "answer"; token: string; text: string; sourceTitles: string[] }
  | { kind: "handover"; token: string; text: string; needsContact: boolean };
