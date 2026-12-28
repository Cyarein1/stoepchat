import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { returnPath } from "@/lib/auth/return-to";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Where Google sends the owner back to. Swaps the one-time code for a session. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (!code) redirect("/login?error=google");

  const db = await createSupabaseServerClient();
  const { error } = await db.auth.exchangeCodeForSession(code);
  redirect(error ? "/login?error=google" : returnPath(request));
}
