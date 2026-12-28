import { z } from "zod";

// Names are used in emails. Without web addresses or numbers in them, nobody can
// use our emails to send adverts or scam links to someone else's address.
export const personName = z
  .string()
  .trim()
  .min(1, "Please enter a name.")
  .max(60, "Please keep this under 60 characters.")
  .refine((name) => !/[/:@<>\d\r\n]|\.\p{L}{2}/u.test(name), "Please enter only a name.");

export const emailAddress = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("Please check this email address."));
