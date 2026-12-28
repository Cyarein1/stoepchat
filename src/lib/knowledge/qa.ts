import { z } from "zod";

// Together with the question this always fits in one chunk (MAX_CHUNK_CHARS),
// so the chunk is also where the answer is read back from for editing.
export const MAX_ANSWER_CHARS = 2000;

export const answerFormSchema = z.object({
  documentId: z.union([z.literal(""), z.uuid()]),
  question: z
    .string()
    // One line only: the first line break separates question from answer.
    .transform((value) => value.replace(/\s+/g, " ").trim())
    .pipe(
      z
        .string()
        .min(1, "Please enter the question.")
        .max(200, "Please keep the question under 200 characters."),
    ),
  answer: z
    .string()
    .trim()
    .min(1, "Please enter an answer.")
    .max(
      MAX_ANSWER_CHARS,
      `Please keep the answer under ${MAX_ANSWER_CHARS} characters, or upload it as a document.`,
    ),
});

/**
 * The question is stored with its answer so both are searchable: "Where are
 * you?" is much closer in meaning to a customer's question than an address is.
 */
export function formatQa(question: string, answer: string): string {
  return `Question: ${question}\nAnswer: ${answer}`;
}

export function readAnswer(content: string): string {
  return content.slice(content.indexOf("\n") + 1).replace(/^Answer: /, "");
}
