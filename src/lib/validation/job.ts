import { z } from "zod";
import { emailAddress, personName } from "./person";

const description = z
  .string()
  .trim()
  .min(1, "Please say what the job is.")
  .max(200, "Please keep this under 200 characters.");

/** A job for somebody already on the list. */
export const jobSchema = z.object({
  customer_id: z.uuid("Please choose a customer."),
  description,
});

export const newCustomerJobSchema = z.object({
  name: personName,
  email: emailAddress,
  // A checkbox sends "on" when ticked and nothing otherwise.
  consent: z.string().transform((value) => value === "on"),
  description,
});
