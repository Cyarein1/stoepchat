import { z } from "zod";
import { parseReviewLink } from "@/lib/reviews/link";

export const DEFAULT_GREETING = "Hi! How can I help you today?";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Please keep this under ${max} characters.`)
    .transform((value) => value || null);

const optionalEmail = z
  .union([z.literal(""), z.email("Please check this email address.")])
  .transform((value) => value || null);

export const businessSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Please enter your business name.")
    .max(80, "Please keep this under 80 characters."),
  description: optionalText(500),
  hours: optionalText(300),
  phone: optionalText(30),
  bot_greeting: z
    .string()
    .trim()
    .max(200, "Please keep this under 200 characters.")
    .transform((value) => value || DEFAULT_GREETING),
  email: optionalEmail,
  escalation_email: optionalEmail,
  google_review_url: z.string().trim().max(500).transform((value, context) => {
    if (!value) return null;
    const link = parseReviewLink(value);
    if (link) return link;
    context.addIssue({
      code: "custom",
      message: "Please paste the review link from your Google Business Profile.",
    });
    return z.NEVER;
  }),
});

/** "Thandi's Hair & Beauty" -> "thandis-hair-beauty", for public links. */
export function slugify(name: string): string {
  const slug = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f'’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 50)
    .replace(/^-+|-+$/g, "");
  return slug || "business";
}
