import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { getOperatorEnv } from "@/lib/env/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasAgreed } from "@/lib/terms";
import { isOperatorEmail } from "./operator-email";

// Every page and server action starts with one of these two functions. The proxy
// also redirects signed-out visitors, but that is a convenience, not security.
// cache() means one lookup per request however many components ask.

export const requireOwner = cache(async () => {
  const db = await createSupabaseServerClient();
  // getClaims verifies the token's signature. getSession would trust the cookie.
  const { data } = await db.auth.getClaims();
  if (!data) redirect("/login");
  return { db, ownerId: data.claims.sub, email: data.claims.email };
});

/** v1 has one business per owner, so the oldest one is "the" business. */
export const findBusiness = cache(async () => {
  const { db, ownerId } = await requireOwner();
  const { data, error } = await db
    .from("businesses")
    .select("*")
    .eq("owner_id", ownerId)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Could not load the business: ${error.code}`);
  return data;
});

/** For everything in the dashboard. Nobody uses it before agreeing to the current terms. */
export async function requireBusiness() {
  const { db } = await requireOwner();
  const business = await findBusiness();
  if (!business) redirect("/onboarding");
  if (!hasAgreed(business)) redirect("/agree");
  return { db, business };
}

/** True for the person who runs the app. Asks Supabase, so a changed address counts at once. */
export const isOperator = cache(async () => {
  const { db } = await requireOwner();
  const { data } = await db.auth.getUser();
  return isOperatorEmail(data.user, getOperatorEnv().OPERATOR_EMAIL);
});

export async function requireOperator() {
  if (!(await isOperator())) notFound();
}
