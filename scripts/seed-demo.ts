/**
 * Creates the demo business, or puts it back to its original state.
 * Run with `npm run demo`. Everything goes through the app's own code: files are
 * uploaded to storage, read, split and embedded like an owner's would be.
 */
import { readFile } from "node:fs/promises";
import { demoAnswers, demoBusiness, demoDocuments, demoWeek } from "../demo/business";
import { DOCUMENTS_BUCKET, processQa, processUpload } from "@/lib/knowledge/documents";
import { contentTypes, getFileType } from "@/lib/knowledge/files";
import { formatQa } from "@/lib/knowledge/qa";
import { changeHours } from "@/lib/setup/edit-facts";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const db = createSupabaseAdminClient();
// Online, set this to an inbox you can open, so that you can sign in as the owner.
const ownerEmail = process.env.DEMO_OWNER_EMAIL?.trim() || "demo-owner@example.test";

function check<T>(what: string, { data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (error || data === null) throw new Error(`${what}: ${error?.message ?? "nothing came back"}`);
  return data as NonNullable<T>;
}

async function findOrCreateBusiness(): Promise<string> {
  const existing = await db.from("businesses").select("id, owner_id").eq("slug", demoBusiness.slug).maybeSingle();
  if (existing.error) throw new Error(`Could not look for the demo: ${existing.error.message}`);
  if (existing.data) {
    // Someone else could have picked this name. Never touch a real owner's data.
    const { data: owner, error } = await db.auth.admin.getUserById(existing.data.owner_id);
    if (error) throw new Error(`Could not check the owner: ${error.message}`);
    if (owner.user.email !== ownerEmail) throw new Error(`"${demoBusiness.slug}" belongs to another owner. Nothing was changed.`);
    check("Could not reset the business", await db.from("businesses").update(demoBusiness).eq("id", existing.data.id).select("id"));
    return existing.data.id;
  }
  const { data: owner, error } = await db.auth.admin.createUser({ email: ownerEmail, email_confirm: true });
  if (error) {
    throw new Error(`Could not create ${ownerEmail}: ${error.message}. If it already has an account, use another address.`);
  }
  const created = await db.from("businesses").insert({ ...demoBusiness, owner_id: owner.user.id }).select("id").single();
  return check("Could not create the business", created).id;
}

/** Smart set-up or the calendar may have been tried on the demo. */
async function removeSetup(businessId: string) {
  for (const table of ["setup_questions", "facts", "setup_sources"] as const) {
    check("Could not remove the old set-up", await db.from(table).delete().eq("business_id", businessId).select("id"));
  }
  check("Could not empty the calendar", await db.from("calendar_days").delete().eq("business_id", businessId).select("day"));
}

async function removeDocuments(businessId: string) {
  const removed = check(
    "Could not remove the old documents",
    await db.from("documents").delete().eq("business_id", businessId).select("storage_path"),
  );
  const paths = removed.flatMap(({ storage_path }) => storage_path ?? []);
  if (paths.length > 0) check("Could not remove the old files", await db.storage.from(DOCUMENTS_BUCKET).remove(paths));
}

async function addAnswer(businessId: string, { question, answer }: (typeof demoAnswers)[number]) {
  const document = check("Could not add an answer", await db.from("documents")
    .insert({ business_id: businessId, title: question, source_type: "qa", approved: true })
    .select("id, business_id").single());
  await processQa(db, document, formatQa(question, answer));
}

async function addFile(businessId: string, { file, approved }: (typeof demoDocuments)[number]) {
  const type = getFileType(file)!;
  const id = crypto.randomUUID();
  const storage_path = `${businessId}/${id}.${type}`;
  const bytes = await readFile(new URL(`../demo/documents/${file}`, import.meta.url));
  check("Could not upload a file", await db.storage.from(DOCUMENTS_BUCKET)
    .upload(storage_path, bytes, { contentType: contentTypes[type] }));
  const document = check("Could not add a document", await db.from("documents")
    .insert({ id, business_id: businessId, title: file, source_type: "upload", storage_path, approved })
    .select("id, business_id").single());
  await processUpload(db, { ...document, storage_path });
}

const businessId = await findOrCreateBusiness();
await removeSetup(businessId);
await removeDocuments(businessId);
await Promise.all([
  ...demoAnswers.map((item) => addAnswer(businessId, item)),
  ...demoDocuments.map((item) => addFile(businessId, item)),
  changeHours(db, businessId, demoWeek, "live"),
]);
console.log(`${demoBusiness.name} is ready with ${demoAnswers.length} answers and ${demoDocuments.length} documents.
Chat:         ${process.env.APP_URL ?? ""}/chat/${demoBusiness.slug}
Sign in with: ${ownerEmail}`);
