"use server";

import { redirect } from "next/navigation";
import { logError } from "@/lib/alerts/log-error";
import { findBusiness, requireOwner } from "@/lib/auth/session";
import { TERMS_VERSION } from "@/lib/terms";
import { agreeSchema } from "@/lib/validation/account";
import { parseForm, type FormState } from "@/lib/validation/form";

export async function acceptTerms(_previous: FormState, formData: FormData): Promise<FormState> {
  const { db } = await requireOwner();
  const business = await findBusiness();
  if (!business) redirect("/onboarding");
  const form = parseForm(agreeSchema, formData);
  if ("state" in form) return form.state;

  const { error } = await db.from("businesses").update({ terms_version: TERMS_VERSION }).eq("id", business.id);
  if (error) {
    logError("accept_terms_failed", error.code);
    return { error: "We couldn't save that. Please try again." };
  }
  redirect("/dashboard");
}
