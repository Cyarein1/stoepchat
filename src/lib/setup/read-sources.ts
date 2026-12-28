import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { logError } from "@/lib/alerts/log-error";
import { generateFacts, readPhoto } from "@/lib/ai/openai";
import { DOCUMENTS_BUCKET } from "@/lib/knowledge/documents";
import { extractText } from "@/lib/knowledge/extract-text";
import { getFileType } from "@/lib/knowledge/files";
import { logFailure, OwnerError } from "@/lib/knowledge/owner-error";
import type { Database, Tables } from "@/lib/supabase/database.types";
import { extractFacts, MAX_SOURCE_CHARS } from "./extract";
import { fetchPage } from "./fetch-page";
import { findConcern } from "./questions";
import { readWebsite } from "./website";

type Db = SupabaseClient<Database>;
type Source = Tables<"setup_sources">;

const MIN_CHARS = 20;
const GENERIC_PROBLEM = "We couldn't read this. Please add it again, or carry on without it.";

/** Step 1: gets the plain text out of a website, file or photo. */
export async function readSource(db: Db, source: Source): Promise<void> {
  try {
    if (source.kind === "website") await readSite(db, source);
    else await saveText(db, source, await readFile(db, source));
  } catch (error) {
    if (!(error instanceof OwnerError)) logFailure("setup_read_failed", error);
    await update(db, source, {
      status: "failed",
      problem: error instanceof OwnerError ? error.message : GENERIC_PROBLEM,
    });
  } finally {
    // We only need the words. Not keeping the file means nothing extra can leak.
    if (source.storage_path) {
      const removed = await db.storage.from(DOCUMENTS_BUCKET).remove([source.storage_path]);
      if (removed.error) logError("setup_delete_file_failed", { sourceId: source.id });
    }
  }
}

async function readFile(db: Db, source: Source): Promise<string> {
  const { data, error } = await db.storage.from(DOCUMENTS_BUCKET).download(source.storage_path ?? "");
  if (error) throw new OwnerError("The upload didn't finish. Please add it again.");
  const bytes = new Uint8Array(await data.arrayBuffer());

  if (source.kind === "photo") {
    const text = await readPhoto(bytes);
    if (text.length < MIN_CHARS) throw new OwnerError("We couldn't read any words on this photo. Try a sharper one, taken from closer.");
    return text;
  }
  const type = getFileType(source.storage_path ?? "");
  if (!type) throw new OwnerError("We can't read that type of file.");
  return extractText(bytes, type);
}

/** One source becomes one row per page, so every fact can say which page it is from. */
async function readSite(db: Db, source: Source): Promise<void> {
  const [first, ...others] = await readWebsite(new URL(source.url!), fetchPage);
  const toRow = (page: typeof first) => ({
    title: `Your website, ${page.title}`,
    url: page.url,
    content: page.text.slice(0, MAX_SOURCE_CHARS),
    concern: findConcern("", page.text, true, new Date().getFullYear()),
    status: "read",
  });
  if (others.length > 0) {
    const { error } = await db.from("setup_sources")
      .insert(others.map((page) => ({ ...toRow(page), business_id: source.business_id, kind: "website" })));
    if (error) throw error;
  }
  await update(db, source, toRow(first));
}

const saveText = (db: Db, source: Source, text: string) =>
  update(db, source, {
    content: text.slice(0, MAX_SOURCE_CHARS),
    concern: findConcern(source.title, text, false, new Date().getFullYear()),
    status: "read",
  });

/** Step 2: turns the text into facts, then forgets the text. */
export async function understandSource(db: Db, source: Source): Promise<void> {
  let facts;
  try {
    facts = await extractFacts({ title: source.title, text: source.content ?? "" }, generateFacts);
  } catch (error) {
    // If OpenAI is down, the source stays as it is, so "Try again" can work.
    if ((error as Error).message !== "extract_invalid_output") throw error;
    logFailure("setup_understand_failed", error);
    return update(db, source, { status: "failed", content: null, problem: GENERIC_PROBLEM });
  }

  // Clears what a run that stopped halfway may have left.
  const cleared = await db.from("facts").delete()
    .eq("business_id", source.business_id).eq("source_id", source.id).eq("status", "new");
  if (cleared.error) throw cleared.error;
  if (facts.length > 0) {
    const { error } = await db.from("facts").insert(
      facts.map((fact) => ({
        ...fact, business_id: source.business_id, source_id: source.id, source_label: source.title,
      })),
    );
    if (error) throw error;
  }
  await update(db, source, { status: "understood", content: null });
}

async function update(db: Db, source: Source, values: Partial<Source>): Promise<void> {
  const { error } = await db.from("setup_sources").update(values)
    .eq("id", source.id).eq("business_id", source.business_id);
  if (error) throw error;
}
