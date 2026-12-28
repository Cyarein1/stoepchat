import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * True when Meta signed exactly this text. Our address is public, so without
 * this anyone could pretend to be a customer.
 */
export function isSignedByMeta(rawBody: string, header: string | null, appSecret: string): boolean {
  const expected = `sha256=${createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex")}`;
  return isSame(header ?? "", expected);
}

/** Compares in constant time, so response speed reveals nothing about the secret. */
export function isSame(given: string, expected: string): boolean {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(given), hash(expected));
}
