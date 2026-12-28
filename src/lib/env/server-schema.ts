import { z } from "zod";
import { publicEnvSchema } from "./schema";

// Only server.ts and tests import this file.
// One schema per service, so a missing email key cannot break the chat.
export const supabaseAdminEnvSchema = publicEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
});

export const openAiEnvSchema = z.object({
  OPENAI_API_KEY: z.string().trim().min(1),
  OPENAI_CHAT_MODEL: z.string().trim().min(1),
  // How long the model may think. Leave it out for a model that cannot.
  OPENAI_CHAT_EFFORT: z.enum(["none", "low", "medium", "high"]).optional(),
  OPENAI_EMBEDDING_MODEL: z.string().trim().min(1).default("text-embedding-3-small"),
  // How close (0 to 1) information must be to a question before the bot may use
  // it. This is a coarse first filter that only stops clearly unrelated questions.
  // Scores overlap: on the demo business, covered questions scored as low as 0.17
  // and uncovered ones as high as 0.49. So the model and the checks in
  // answer-schema.ts decide the rest.
  BOT_MIN_SIMILARITY: z.coerce.number().min(0).max(1).default(0.2),
});

// Optional so the app runs locally without Resend: emails then go to the local
// test inbox. send.ts refuses to run without them in production.
export const emailEnvSchema = z.object({
  RESEND_API_KEY: z.string().trim().min(1).optional(),
  EMAIL_FROM: z.string().trim().min(1).optional(),
});

export const whatsAppEnvSchema = z.object({
  /** Lets us send. */
  WHATSAPP_ACCESS_TOKEN: z.string().trim().min(16),
  /** Proves that a message really comes from Meta. */
  WHATSAPP_APP_SECRET: z.string().trim().min(16),
  /** Our own password, typed into Meta's settings once. */
  WHATSAPP_VERIFY_TOKEN: z.string().trim().min(16),
  /** Only changed to practise with `npm run whatsapp:pretend`. */
  WHATSAPP_API_URL: z.url().default("https://graph.facebook.com/v27.0"),
});

/** Who runs the app: may invite owners, and gets an email when something breaks. */
export const operatorEnvSchema = z.object({ OPERATOR_EMAIL: z.string().trim().pipe(z.email()).optional() });

export const cronEnvSchema = z.object({ CRON_SECRET: z.string().trim().min(32) });

export const appEnvSchema = z.object({ APP_URL: z.url() });
