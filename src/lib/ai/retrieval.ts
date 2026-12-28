import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getOpenAiEnv } from "@/lib/env/server";
import type { Database } from "@/lib/supabase/database.types";
import type { Source } from "./answer-schema";
import { embedTexts } from "./openai";

/** Set-up facts are stored in small groups, so an answer may need several. */
const MAX_CHUNKS = 8;

/** Finds this business's approved information closest in meaning to a question. */
export async function retrieveChunks(
  db: SupabaseClient<Database>,
  businessId: string,
  question: string,
): Promise<Source[]> {
  const [embedding] = await embedTexts([question]);
  const { data, error } = await db.rpc("match_chunks", {
    business_id: businessId,
    query_embedding: JSON.stringify(embedding),
    match_count: MAX_CHUNKS,
    min_similarity: getOpenAiEnv().BOT_MIN_SIMILARITY,
  });
  if (error) throw new Error(`match_chunks failed: ${error.code}`);

  return data.map((row) => ({
    id: row.id,
    title: row.document_title,
    content: row.content,
  }));
}
