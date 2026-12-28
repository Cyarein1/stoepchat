"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logError } from "@/lib/alerts/log-error";
import { requireBusiness } from "@/lib/auth/session";
import { reviewDependencies } from "@/lib/reviews/store";
import { sendReviewEmail } from "@/lib/reviews/workflow";
import { parseForm, type FormState } from "@/lib/validation/form";
import { jobSchema, newCustomerJobSchema } from "@/lib/validation/job";

const PAGE = "/dashboard/jobs";
const GENERIC_ERROR = "We couldn't save that. Please try again.";
const UNIQUE_VIOLATION = "23505";

type Owner = Awaited<ReturnType<typeof requireBusiness>>;

/** Adds a job, for a new customer or one already on the list. */
export async function addJob(_previous: FormState, formData: FormData): Promise<FormState> {
  const owner = await requireBusiness();
  const isNewCustomer = !formData.get("customer_id");
  const state = isNewCustomer
    ? await addJobForNewCustomer(owner, formData)
    : await addJobForCustomer(owner, formData);
  if (state.saved) revalidatePath(PAGE);
  return state;
}

async function addJobForCustomer({ db, business }: Owner, formData: FormData): Promise<FormState> {
  const form = parseForm(jobSchema, formData);
  if ("state" in form) return form.state;
  // The database refuses a customer that belongs to another business.
  const { error } = await db.from("jobs").insert({ ...form.data, business_id: business.id });
  return error ? fail("add_job_failed", error.code, formData) : { saved: true };
}

async function addJobForNewCustomer({ db, business }: Owner, formData: FormData): Promise<FormState> {
  const form = parseForm(newCustomerJobSchema, formData);
  if ("state" in form) return form.state;
  const { name, email, consent, description } = form.data;

  const { data: customer, error } = await db
    .from("customers")
    .insert({ business_id: business.id, name, email, consent_review_requests: consent })
    .select("id")
    .single();
  if (error?.code === UNIQUE_VIOLATION) {
    return {
      fieldErrors: { email: ["You already have a customer with this email. Choose them from the list above."] },
      values: textValues(formData),
    };
  }
  if (error) return fail("add_customer_failed", error.code, formData);

  const { error: jobError } = await db
    .from("jobs")
    .insert({ business_id: business.id, customer_id: customer.id, description });
  if (jobError) {
    // Undo, or trying again would say the customer already exists.
    await db.from("customers").delete().eq("id", customer.id);
    return fail("add_job_failed", jobError.code, formData);
  }
  return { saved: true };
}

/**
 * Marks a job complete. The database then creates the review request by itself
 * (see 20261228000001_reviews.sql), and this sends it. If sending fails, the
 * hourly schedule tries again, so the owner has nothing to do.
 */
export async function completeJob(jobId: string): Promise<{ error?: string }> {
  const { db, business } = await requireBusiness();
  const { data, error } = await db
    .from("jobs")
    .update({ status: "complete", completed_at: new Date().toISOString() })
    .eq("id", z.uuid().parse(jobId))
    .eq("business_id", business.id)
    .eq("status", "open")
    .select("id");
  if (error) {
    logError("complete_job_failed", error.code);
    return { error: GENERIC_ERROR };
  }

  if (data.length === 1) await sendRequestFor({ db, business }, jobId);
  revalidatePath(PAGE);
  return {};
}

async function sendRequestFor({ db, business }: Owner, jobId: string) {
  // A separate query on purpose: the row the database just created is not
  // visible yet to the statement that caused it.
  const { data: request, error } = await db
    .from("review_requests")
    .select("id")
    .eq("business_id", business.id)
    .eq("job_id", jobId)
    .maybeSingle();
  if (error) return logError("find_review_request_failed", error.code);
  if (!request) return; // The customer did not agree, or opted out.
  const result = await sendReviewEmail(reviewDependencies(), request.id, "request");
  console.info("review_request", { requestId: request.id, result });
}

/** For a job added by mistake. Finished jobs stay. */
export async function deleteJob(jobId: string): Promise<{ error?: string }> {
  const { db, business } = await requireBusiness();
  const { data, error } = await db
    .from("jobs")
    .delete()
    .eq("id", z.uuid().parse(jobId))
    .eq("business_id", business.id)
    .eq("status", "open")
    .select("customer_id");
  if (error) {
    logError("delete_job_failed", error.code);
    return { error: "We couldn't delete that. Please try again." };
  }
  if (data[0]) await deleteCustomerWithoutJobs({ db, business }, data[0].customer_id);
  revalidatePath(PAGE);
  return {};
}

/** So a mistyped email can be entered again, and no details are kept for nothing. */
async function deleteCustomerWithoutJobs({ db, business }: Owner, customerId: string) {
  const { count } = await db
    .from("jobs")
    .select("id", { count: "exact", head: true })
    .eq("business_id", business.id)
    .eq("customer_id", customerId);
  if (count !== 0) return;
  // The database keeps anyone who opted out.
  await db.from("customers").delete().eq("business_id", business.id).eq("id", customerId);
}

/**
 * Removes a customer's details, jobs and requests, for example when they ask
 * (POPIA). A one-way code of the email stays, so they are never emailed again.
 */
export async function eraseCustomer(customerId: string): Promise<{ error?: string }> {
  const { db } = await requireBusiness();
  const { data: isErased, error } = await db.rpc("erase_customer", { target_id: z.uuid().parse(customerId) });
  if (error) logError("erase_customer_failed", error.code);
  if (!isErased) return { error: "We couldn't erase that customer. Please try again." };
  revalidatePath(PAGE);
  return {};
}

function fail(event: string, code: string, formData: FormData): FormState {
  logError(event, code);
  return { error: GENERIC_ERROR, values: textValues(formData) };
}

function textValues(formData: FormData) {
  return Object.fromEntries([...formData].map(([key, value]) => [key, String(value)]));
}
