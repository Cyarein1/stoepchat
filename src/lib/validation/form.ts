import { z } from "zod";

/** What a form's server action sends back so the form can show what happened. */
export type FormState = {
  error?: string;
  saved?: boolean;
  fieldErrors?: Record<string, string[] | undefined>;
  /** What the owner typed, so a mistake does not clear the form. */
  values?: Record<string, string>;
};

/** Validates a submitted form, or returns the state to show the owner. */
export function parseForm<T extends z.ZodObject>(
  schema: T,
  formData: FormData,
): { data: z.output<T> } | { state: FormState } {
  const values: Record<string, string> = {};
  for (const key of Object.keys(schema.shape)) {
    values[key] = String(formData.get(key) ?? "");
  }
  const result = schema.safeParse(values);
  if (result.success) return { data: result.data };
  return { state: { fieldErrors: z.flattenError(result.error).fieldErrors, values } };
}
