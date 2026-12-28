import { z } from "zod";

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** File types we can read. The same list is enforced by the storage bucket. */
export const contentTypes = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
} as const;

export type FileType = keyof typeof contentTypes;

/** Uses the name because phones often report no type, or a wrong one. */
export function getFileType(fileName: string): FileType | null {
  const extension = /\.(\w+)$/.exec(fileName)?.[1].toLowerCase() ?? "";
  return Object.hasOwn(contentTypes, extension) ? (extension as FileType) : null;
}

export const newFileSchema = z.object({
  name: z
    .string()
    .trim()
    .max(200, "That file name is too long.")
    .refine((name) => getFileType(name), "Please choose a PDF, Word (.docx) or text file."),
  size: z
    .number()
    .min(1, "That file is empty.")
    .max(MAX_FILE_BYTES, "That file is larger than 10 MB. Please choose a smaller one."),
});
