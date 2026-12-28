import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { getCronEnv } from "@/lib/env/server";

/** True when the call comes from the schedule in our database. */
export function isFromSchedule(request: Request): boolean {
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${getCronEnv().CRON_SECRET}`;
  // Compares in constant time, so response speed reveals nothing about the secret.
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(given), hash(expected));
}
