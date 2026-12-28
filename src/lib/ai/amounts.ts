/**
 * Finds prices and percentages in an answer that do not appear in its sources.
 *
 * The prompt tells the model not to invent prices, but a prompt is a request,
 * not a guarantee. This check is ordinary code, so it always runs.
 */

const NUMBER = String.raw`\d{1,3}(?:[ ,\u00a0]\d{3})+(?:[.,]\d{1,2})?(?!\d)|\d+(?:[.,]\d{1,2})?`;

// "R250", "R 1 200", "ZAR 99.50", "250 rand", "10%", "10 percent"
const AMOUNT = new RegExp(
  String.raw`(?:\bR|\bZAR)\s?(${NUMBER})|(${NUMBER})\s?(?:rands?\b|%|percent\b)`,
  "gi",
);

export function findUnsupportedAmounts(answer: string, sources: string[]): string[] {
  const known = new Set(
    sources.flatMap((source) =>
      [...source.matchAll(new RegExp(NUMBER, "g"))].map((match) => normalise(match[0])),
    ),
  );

  return [...answer.matchAll(AMOUNT)]
    .filter((match) => !known.has(normalise(match[1] ?? match[2])))
    .map((match) => match[0]);
}

/** "1 200", "1,200" and "1200.00" all become "1200". */
function normalise(number: string): string {
  const withoutThousands = number.replace(/[ ,\u00a0](?=\d{3}(?!\d))/g, "");
  return String(Number(withoutThousands.replace(",", ".")));
}
