import { z } from "zod";
import { businessSchema } from "./business";
import { emailAddress } from "./person";

/** A tick box sends "on", or nothing at all. */
export const agreeSchema = z.object({ agree: z.literal("on", "Please read the terms and tick the box.") });

/** Everything else comes from what the owner gives us in set-up. */
export const newBusinessSchema = businessSchema.pick({ name: true }).extend(agreeSchema.shape);

export const signInSchema = z.object({ email: emailAddress });
export const invitationSchema = z.object({ email: emailAddress });

/** Typing a word cannot happen by accident, like a tap can. */
export const deleteAccountSchema = z.object({
  confirm: z.string().trim().toLowerCase().pipe(z.literal("delete", "Please type the word delete.")),
});
