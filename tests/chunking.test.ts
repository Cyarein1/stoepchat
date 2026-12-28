import { describe, expect, it } from "vitest";
import { chunkText } from "@/lib/ai/chunking";

const sentences = Array.from({ length: 60 }, (_, i) => `This is fact number ${i}.`);

describe("chunkText", () => {
  it("returns nothing for empty text and one chunk for short text", () => {
    expect(chunkText(" \n\n ")).toEqual([]);
    expect(chunkText("We open at 9am.")).toEqual(["We open at 9am."]);
  });

  it("keeps every sentence whole and stays within the limit", () => {
    const chunks = chunkText(sentences.join(" "), 300, 80);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= 300)).toBe(true);
    for (const sentence of sentences) {
      expect(chunks.some((chunk) => chunk.includes(sentence))).toBe(true);
    }
  });

  it("repeats the end of a chunk at the start of the next", () => {
    const [first, second] = chunkText(sentences.join(" "), 300, 80);
    const lastSentence = first.slice(first.lastIndexOf("This is"));
    expect(second).toContain(lastSentence);
  });

  it("still splits text that has no sentence breaks", () => {
    const chunks = chunkText("x".repeat(1000), 300, 80);
    expect(chunks.every((chunk) => chunk.length <= 300)).toBe(true);
    expect(chunks.join("").replaceAll(" ", "").length).toBeGreaterThanOrEqual(1000);
  });
});
