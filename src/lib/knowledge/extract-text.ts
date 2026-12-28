import mammoth from "mammoth";
import { extractText as extractPdfText } from "unpdf";
import type { FileType } from "./files";
import { OwnerError } from "./owner-error";

const MIN_CHARS = 20;
const MAX_CHARS = 200_000;

/** Reads the plain text out of an uploaded file. */
export async function extractText(bytes: Uint8Array, type: FileType): Promise<string> {
  let text: string;
  try {
    text = (await readers[type](bytes)).replaceAll("\u0000", ""); // Postgres refuses NUL.
  } catch {
    throw new OwnerError("We couldn't open that file. It may be damaged or have a password.");
  }

  if (text.trim().length < MIN_CHARS) {
    throw new OwnerError(
      "We couldn't find any text in that file. If it is a scan, take a photo or screenshot of each page and add those instead.",
    );
  }
  if (text.length > MAX_CHARS) {
    throw new OwnerError("That document is too long. Please split it into smaller files.");
  }
  return text;
}

const readers: Record<FileType, (bytes: Uint8Array) => Promise<string>> = {
  pdf: async (bytes) => (await extractPdfText(bytes, { mergePages: true })).text,
  docx: async (bytes) => (await mammoth.extractRawText({ buffer: Buffer.from(bytes) })).value,
  txt: async (bytes) => {
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      return new TextDecoder("windows-1252").decode(bytes); // Older Windows text files.
    }
  },
};
