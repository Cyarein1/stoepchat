import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { calendarInformation } from "@/lib/calendar/information";
import { loadCalendar } from "@/lib/calendar/store";
import type { Database } from "@/lib/supabase/database.types";
import type { Source } from "./answer-schema";
import { retrieveChunks } from "./retrieval";
import { withCalendar } from "./with-calendar";

/** Everything the bot may use for one question: approved text, and the calendar. */
export async function findInformation(
  db: SupabaseClient<Database>,
  businessId: string,
  question: string,
  now = new Date(),
): Promise<Source[]> {
  const [chunks, calendar] = await Promise.all([
    retrieveChunks(db, businessId, question),
    loadCalendar(db, businessId),
  ]);
  return withCalendar(chunks, calendarInformation(question, calendar, now));
}
