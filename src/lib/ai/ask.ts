import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChatTurn } from "@/lib/language/follow-up";
import type { Database } from "@/lib/supabase/database.types";
import { answerQuestion, type BotReply } from "./answer";
import { findInformation } from "./information";
import { generateAnswer, generateFollowUp, generateSort, generateTranslation } from "./openai";

/** Asks a business's bot, with the real search and model. Used by every chat. */
export function askBot(
  db: SupabaseClient<Database>,
  business: { id: string; name: string },
  question: string,
  /** What was said before in this chat, oldest first. */
  earlier: ChatTurn[],
): Promise<BotReply> {
  return answerQuestion(
    { businessName: business.name, question, earlier },
    {
      retrieve: (query) => findInformation(db, business.id, query),
      generate: generateAnswer,
      translate: generateTranslation,
      connect: generateFollowUp,
      sort: generateSort,
    },
  );
}
