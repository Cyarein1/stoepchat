import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { chunkText } from "@/lib/ai/chunking";
import { embedTexts } from "@/lib/ai/openai";
import type { Database } from "@/lib/supabase/database.types";
import { extractText } from "./extract-text";
import { getFileType } from "./files";
import { OwnerError } from "./owner-error";

export const DOCUMENTS_BUCKET = "documents";

type Db = SupabaseClient<Database>;
type DocumentRef = { id: string; business_id: string };

/** Reads an uploaded file and makes it searchable. */
export async function processUpload(
  db: Db,
  document: DocumentRef & { storage_path: string },
): Promise<void> {
  await withStatus(db, document, async () => {
    const { data: file, error } = await db.storage
      .from(DOCUMENTS_BUCKET)
      .download(document.storage_path);
    if (error) throw new OwnerError("The upload didn't finish. Please delete it and try again.");

    const type = getFileType(document.storage_path);
    if (!type) throw new OwnerError("We can't read that type of file.");

    const text = await extractText(new Uint8Array(await file.arrayBuffer()), type);
    await replaceChunks(db, document, chunkText(text));
  });
}

/** Makes a typed question and answer searchable. */
export async function processQa(db: Db, document: DocumentRef, content: string): Promise<void> {
  await withStatus(db, document, () => replaceChunks(db, document, [content]));
}

/**
 * While its status is not "ready", match_chunks ignores a document. So the bot
 * never sees a half-saved document, even if this stops in the middle.
 */
async function withStatus(db: Db, document: DocumentRef, work: () => Promise<void>) {
  await setStatus(db, document, "processing");
  try {
    await work();
    await setStatus(db, document, "ready");
  } catch (error) {
    await setStatus(db, document, "failed");
    throw error;
  }
}

async function setStatus(db: Db, document: DocumentRef, status: string) {
  const { error } = await db
    .from("documents")
    .update({ status })
    .eq("id", document.id)
    .eq("business_id", document.business_id);
  if (error) throw new Error(`Could not set document status: ${error.code}`);
}

async function replaceChunks(db: Db, document: DocumentRef, contents: string[]) {
  // Embed first: if OpenAI is down, the old chunks are still in place.
  await saveChunks(db, document, contents, await embedTexts(contents));
}

/** Swaps a document's searchable text for new text that is already embedded. */
export async function saveChunks(db: Db, document: DocumentRef, contents: string[], embeddings: number[][]) {
  const removed = await db.from("chunks").delete().eq("document_id", document.id);
  if (removed.error) throw new Error(`Could not remove old chunks: ${removed.error.code}`);

  const added = await db.from("chunks").insert(
    contents.map((content, index) => ({
      business_id: document.business_id,
      document_id: document.id,
      content,
      embedding: JSON.stringify(embeddings[index]),
    })),
  );
  if (added.error) throw new Error(`Could not save chunks: ${added.error.code}`);
}
