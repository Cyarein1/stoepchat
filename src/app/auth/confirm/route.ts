import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { returnPath } from "@/lib/auth/return-to";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Where the emailed sign-in link lands. It carries a one-time token instead of
 * relying on a cookie from the browser that asked for it, because on phones the
 * link often opens in a different browser or inside the mail app.
 */
export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  if (!tokenHash) redirect("/login?error=link");

  const db = await createSupabaseServerClient();
  const { error } = await db.auth.verifyOtp({ type: "email", token_hash: tokenHash });
  redirect(error ? "/login?error=link" : returnPath(request));
}
