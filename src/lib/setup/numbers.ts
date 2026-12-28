/**
 * Compares numbers the way a person would: "R1 450" equals "R1,450.00" and
 * "5pm" equals "17h00". Prices, times and phone numbers are compared here, in
 * ordinary code, because a language model can overlook one wrong digit.
 */
const NUMBER = /\d{1,3}(?:[ ,\u00a0]\d{3})+(?:[.,]\d{1,2})?(?![\d.]\d)|\d+(?:[.,]\d+)?/g;
const TWELVE_HOUR = /\b(1[0-2]|0?[1-9])(?:[:.h]([0-5]\d))?\s?([ap])\.?m\b\.?/gi;
const TWENTY_FOUR_HOUR = /\b([01]?\d|2[0-3])[:h]([0-5]\d)\b/gi;

/** Every number in a text, in one fixed form, sorted and without repeats. */
export function numbersIn(text: string): string[] {
  const found: string[] = [];
  const rest = text
    .replace(TWELVE_HOUR, (_, hour, minutes = "00", half) => {
      found.push(`${pad((Number(hour) % 12) + (half.toLowerCase() === "p" ? 12 : 0))}:${minutes}`);
      return " ; ";
    })
    .replace(TWENTY_FOUR_HOUR, (_, hour, minutes) => {
      found.push(`${pad(Number(hour))}:${minutes}`);
      return " ; ";
    });
  for (const [number] of rest.matchAll(NUMBER)) {
    const plain = number.replace(/[ ,\u00a0](?=\d{3}(?!\d))/g, "").replace(",", ".");
    found.push(String(Number(plain)));
  }
  return [...new Set(found)].sort();
}

const pad = (hour: number) => String(hour).padStart(2, "0");

/** "+27 12 555 0142" and "(012) 555-0142" both become "0125550142". */
export function phoneIn(text: string): string | null {
  const match = /(?:\+|00)?\d[\d\s().-]{7,}\d/.exec(text);
  if (!match) return null;
  const digits = match[0].replace(/\D/g, "").replace(/^(?:00)?27(?=\d{9}$)/, "0");
  return digits.length >= 9 && digits.length <= 13 ? digits : null;
}
