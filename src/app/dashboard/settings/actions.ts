"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logError } from "@/lib/alerts/log-error";
import { findBusiness, requireBusiness, requireOwner } from "@/lib/auth/session";
import { TERMS_VERSION } from "@/lib/terms";
import { newBusinessSchema } from "@/lib/validation/account";
import { businessSchema, slugify } from "@/lib/validation/business";
import { parseForm, type FormState } from "@/lib/validation/form";

const SAVE_ERROR = "We couldn't save that. Please try again.";
const UNIQUE_VIOLATION = "23505";
const NOT_ALLOWED = "42501";

export async function createBusiness(_previous: FormState, formData: FormData): Promise<FormState> {
  const { db, ownerId } = await requireOwner();
  if (await findBusiness()) redirect("/dashboard");

  const form = parseForm(newBusinessSchema, formData);
  if ("state" in form) return form.state;

  const slug = slugify(form.data.name);
  const business = { name: form.data.name, owner_id: ownerId, terms_version: TERMS_VERSION };
  let { error } = await db.from("businesses").insert({ ...business, slug });
  if (error?.code === UNIQUE_VIOLATION) {
    // Another business has this link name. Add a few random characters.
    const uniqueSlug = `${slug}-${crypto.randomUUID().slice(0, 6)}`;
    ({ error } = await db.from("businesses").insert({ ...business, slug: uniqueSlug }));
  }
  if (error?.code === NOT_ALLOWED) redirect("/onboarding"); // No invitation. That page explains it.
  if (error) {
    logError("create_business_failed", error.code);
    return { error: SAVE_ERROR, values: textValues(formData) };
  }
  redirect("/dashboard/setup");
}

export async function updateBusiness(_previous: FormState, formData: FormData): Promise<FormState> {
  const { db, business } = await requireBusiness();
  const form = parseForm(businessSchema, formData);
  if ("state" in form) return form.state;

  // The slug stays the same when the name changes, so shared links keep working.
  const { error } = await db.from("businesses").update(form.data).eq("id", business.id);
  if (error) {
    logError("update_business_failed", error.code);
    return { error: SAVE_ERROR, values: textValues(formData) };
  }
  revalidatePath("/dashboard", "layout");
  return { saved: true, values: textValues(formData) };
}

function textValues(formData: FormData) {
  return Object.fromEntries(
    [...formData].flatMap(([key, value]) => (typeof value === "string" ? [[key, value]] : [])),
  );
}
