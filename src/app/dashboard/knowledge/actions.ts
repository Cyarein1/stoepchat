"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { logError } from "@/lib/alerts/log-error";
import { requireBusiness } from "@/lib/auth/session";
import { DOCUMENTS_BUCKET, processQa } from "@/lib/knowledge/documents";
import { fail } from "@/lib/knowledge/owner-error";
import { answerFormSchema, formatQa } from "@/lib/knowledge/qa";
import { addDocumentSources } from "@/lib/setup/workflow";
import { parseForm, type FormState } from "@/lib/validation/form";

const PAGE = "/dashboard/knowledge";
const documentIdSchema = z.uuid();

type Result = { error?: string };

/**
 * Nothing goes straight to customers. The document goes through set-up again,
 * which warns about drafts and asks about prices that don't match.
 */
export async function checkDocument(documentId: string): Promise<Result> {
  const { db, business } = await requireBusiness();
  if (!["collect", "done"].includes(business.setup_step)) {
    return { error: "Please finish the set-up you started first." };
  }
  const { data: document, error } = await db
    .from("documents")
    .select("id, title, chunks (content)")
    .eq("id", documentIdSchema.parse(documentId))
    .eq("business_id", business.id)
    .eq("status", "ready")
    .maybeSingle();
  if (error || !document) return fail("check_document_failed", error);

  try {
    await addDocumentSources(db, business.id, [document]);
  } catch (problem) {
    return fail("check_document_failed", problem);
  }
  redirect("/dashboard/setup");
}

/** The bot forgets it at once, but the owner keeps it. */
export async function stopUsingDocument(documentId: string): Promise<Result> {
  const { db, business } = await requireBusiness();
  const { error } = await db
    .from("documents")
    .update({ approved: false, is_set_aside: true })
    .eq("id", documentIdSchema.parse(documentId))
    .eq("business_id", business.id);
  if (error) return fail("stop_using_document_failed", error);
  revalidatePath(PAGE);
  return {};
}

export async function deleteDocument(documentId: string): Promise<Result> {
  const { db, business } = await requireBusiness();
  const { data, error } = await db
    .from("documents")
    .delete()
    .eq("id", documentIdSchema.parse(documentId))
    .eq("business_id", business.id)
    .select("storage_path")
    .maybeSingle();
  if (error) return fail("delete_document_failed", error);

  // The bot has already forgotten it (chunks are deleted with the document).
  // A leftover private file is harmless, so log it instead of alarming the owner.
  if (data?.storage_path) {
    const removed = await db.storage.from(DOCUMENTS_BUCKET).remove([data.storage_path]);
    if (removed.error) logError("delete_file_failed", { documentId });
  }
  revalidatePath(PAGE);
  return {};
}

/** Saves a typed answer. The owner wrote it, so it counts as approved. */
export async function saveAnswer(_previous: FormState, formData: FormData): Promise<FormState> {
  const { db, business } = await requireBusiness();
  const form = parseForm(answerFormSchema, formData);
  if ("state" in form) return form.state;
  const { question, answer } = form.data;

  // A new document starts as "processing", so nothing is live until it is saved.
  const saved = form.data.documentId
    ? await db
        .from("documents")
        .update({ title: question, approved: true, is_set_aside: false })
        .eq("id", form.data.documentId)
        .eq("business_id", business.id)
        .eq("source_type", "qa")
        .select("id, business_id")
        .maybeSingle()
    : await db
        .from("documents")
        .insert({ business_id: business.id, title: question, source_type: "qa", approved: true })
        .select("id, business_id")
        .single();
  if (saved.error || !saved.data) {
    return { ...fail("save_answer_failed", saved.error), values: { question, answer } };
  }

  try {
    await processQa(db, saved.data, formatQa(question, answer));
  } catch (error) {
    // Keep the id, so pressing Save again updates this document instead of
    // creating a second one.
    const values = { documentId: saved.data.id, question, answer };
    return { ...fail("save_answer_failed", error), values };
  }
  revalidatePath(PAGE);
  redirect(PAGE);
}
