import type { NextRequest } from "next/server";

/**
 * Remembers which page a signed-out owner wanted, so that tapping the link in a
 * "customer question" email still leads to that question after signing in.
 */
export const RETURN_TO_COOKIE = "return_to";
export const returnToOptions = { httpOnly: true, sameSite: "lax", maxAge: 3600, path: "/" } as const;

const HOME = "/dashboard";

/** Only our own dashboard pages, so nobody can send an owner to another site. */
export function returnPath(request: NextRequest): string {
  const path = request.cookies.get(RETURN_TO_COOKIE)?.value ?? "";
  return /^\/dashboard\/[a-z0-9/-]+$/.test(path) ? path : HOME;
}
