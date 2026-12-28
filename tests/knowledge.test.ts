import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { MAX_CHUNK_CHARS } from "@/lib/ai/chunking";
import { extractText } from "@/lib/knowledge/extract-text";
import { getFileType, MAX_FILE_BYTES, newFileSchema } from "@/lib/knowledge/files";
import { answerFormSchema, formatQa, MAX_ANSWER_CHARS, readAnswer } from "@/lib/knowledge/qa";
import { businessSchema, slugify } from "@/lib/validation/business";

const fixture = async (name: string) =>
  new Uint8Array(await readFile(new URL(`./fixtures/${name}`, import.meta.url)));

describe("extractText", () => {
  it.each(["pdf", "docx"] as const)("reads a %s price list", async (type) => {
    const text = await extractText(await fixture(`price-list.${type}`), type);
    expect(text).toContain("Gents cut R120.");
    expect(text).toContain("Box braids from R450");
  });

  it("reads text files, including older Windows ones", async () => {
    const text = "Café menu: coffee R35, cake R50.";
    const windows1252 = Uint8Array.from(text, (char) => char.charCodeAt(0));
    expect(await extractText(new TextEncoder().encode(text), "txt")).toBe(text);
    expect(await extractText(windows1252, "txt")).toBe(text);
  });

  it("explains scans and damaged files in plain language", async () => {
    await expect(extractText(await fixture("scan-without-text.pdf"), "pdf")).rejects.toThrow(
      /scan/,
    );
    await expect(extractText(new TextEncoder().encode("not a pdf"), "pdf")).rejects.toThrow(
      /couldn't open that file/,
    );
  });
});

describe("file checks", () => {
  it("accepts supported types whatever the case, and nothing else", () => {
    expect(getFileType("Price List.PDF")).toBe("pdf");
    for (const name of ["photo.jpg", "old.doc", "pdf", "x.constructor", "a.pdf.exe"]) {
      expect(newFileSchema.safeParse({ name, size: 10 }).success, name).toBe(false);
    }
  });

  it("refuses empty and very large files", () => {
    expect(newFileSchema.safeParse({ name: "a.pdf", size: 0 }).success).toBe(false);
    expect(newFileSchema.safeParse({ name: "a.pdf", size: MAX_FILE_BYTES + 1 }).success).toBe(false);
  });
});

describe("questions and answers", () => {
  it("gives back exactly what the owner typed, for editing", () => {
    const answer = "Gents: R120\nAnswer: not a separator\nLadies: R250";
    expect(readAnswer(formatQa("What are your prices?", answer))).toBe(answer);
  });

  it("keeps the question on one line, so it cannot break the format", () => {
    const parsed = answerFormSchema.parse({ documentId: "", question: "Do you\nsell wigs?", answer: "Yes" });
    expect(parsed.question).toBe("Do you sell wigs?");
  });

  it("always fits in a single chunk", () => {
    const longest = formatQa("q".repeat(200), "a".repeat(MAX_ANSWER_CHARS));
    expect(longest.length).toBeLessThanOrEqual(MAX_CHUNK_CHARS);
  });
});

describe("business details", () => {
  it("makes a link name the database accepts", () => {
    expect(slugify("Thandi's Hair & Beauty")).toBe("thandis-hair-beauty");
    expect(slugify("  Café  Zoë ")).toBe("cafe-zoe");
    expect(slugify("美容院")).toBe("business");
    expect(slugify(`${"a".repeat(49)} b`)).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("needs only a name, and stores blanks as nothing", () => {
    const blank = { description: "", hours: " ", phone: "", email: "", escalation_email: "", google_review_url: "", bot_greeting: "" };
    expect(businessSchema.parse({ name: "Salon", ...blank })).toEqual({
      name: "Salon", description: null, hours: null, phone: null, email: null, escalation_email: null, google_review_url: null, bot_greeting: "Hi! How can I help you today?",
    });
    expect(businessSchema.safeParse({ name: " ", ...blank }).success).toBe(false);
  });
});
