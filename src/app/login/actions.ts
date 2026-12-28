"use server";

import { redirect } from "next/navigation";
import { logError } from "@/lib/alerts/log-error";
import { isInvited } from "@/lib/accounts/invitations";
import { signInOutcome } from "@/lib/auth/sign-in-outcome";
import { getAppEnv } from "@/lib/env/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { signInSchema } from "@/lib/validation/account";
import { parseForm, type FormState } from "@/lib/validation/form";

const TRY_AGAIN = "We couldn't send the email. Please wait a minute and try again.";

/**
 * Emails a sign-in link. A new address only gets an account with an invitation.
 * The screen says the same either way. Otherwise anybody could type in addresses
 * to find out who uses this app.
 */
export async function sendSignInLink(_previous: FormState, formData: FormData): Promise<FormState> {
  const form = parseForm(signInSchema, formData);
  if ("state" in form) return form.state;

  const shouldCreateUser = await isInvited(form.data.email);
  const db = await createSupabaseServerClient();
  const { error } = await db.auth.signInWithOtp({ email: form.data.email, options: { shouldCreateUser } });
  if (signInOutcome(error) === "failed") {
    logError("sign_in_link_failed", error?.code);
    return { error: TRY_AGAIN, values: form.data };
  }
  return { saved: true, values: form.data };
}

export async function signInWithGoogle() {
  const db = await createSupabaseServerClient();
  const { data, error } = await db.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${getAppEnv().APP_URL}/auth/callback` },
  });
  if (error || !data.url) redirect("/login?error=google");
  redirect(data.url);
}

export async function signOut() {
  const db = await createSupabaseServerClient();
  // "local" signs out this device only, not the owner's other devices.
  await db.auth.signOut({ scope: "local" });
  redirect("/login");
}
