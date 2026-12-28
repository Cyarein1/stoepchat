/**
 * Splits long text into overlapping pieces ("chunks") for search.
 *
 * Why chunks: one embedding for a whole document blurs every topic together.
 * Why overlap: a fact that sits on a boundary still appears whole in one chunk.
 */

// English averages about 4 characters per token, so this is roughly 700 tokens
// with a 100 token overlap. An estimate is fine here and avoids a tokeniser
// dependency: the embedding model accepts far more than this.
export const MAX_CHUNK_CHARS = 2800;
export const OVERLAP_CHARS = 400;

export function chunkText(
  text: string,
  maxChars = MAX_CHUNK_CHARS,
  overlapChars = OVERLAP_CHARS,
): string[] {
  const chunks: string[] = [];
  let current: string[] = [];

  for (const unit of splitIntoUnits(text, maxChars - overlapChars)) {
    if (current.length > 0 && joinedLength([...current, unit]) > maxChars) {
      chunks.push(current.join(" ").trim());
      current = takeOverlap(current, overlapChars);
    }
    current.push(unit);
  }

  if (current.length > 0) chunks.push(current.join(" ").trim());
  return chunks;
}

/** Splits on lines and sentence ends, so chunks do not cut a sentence in half. */
function splitIntoUnits(text: string, maxUnitChars: number): string[] {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .split(/(?<=\n)|(?<=[.!?]) /)
    .flatMap((unit) => splitEvery(unit, maxUnitChars))
    .filter((unit) => unit.trim() !== "");
}

/** Last resort for text with no sentence breaks, such as a long table row. */
function splitEvery(text: string, size: number): string[] {
  const parts: string[] = [];
  for (let start = 0; start < text.length; start += size) {
    parts.push(text.slice(start, start + size));
  }
  return parts;
}

/** The last few units of a finished chunk, repeated at the start of the next. */
function takeOverlap(units: string[], overlapChars: number): string[] {
  const overlap: string[] = [];
  for (const unit of units.toReversed()) {
    if (joinedLength([unit, ...overlap]) > overlapChars) break;
    overlap.unshift(unit);
  }
  return overlap;
}

function joinedLength(units: string[]): number {
  return units.join(" ").length;
}
