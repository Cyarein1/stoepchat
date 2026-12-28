import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { reviewDependencies } from "./store";
import {
  REMIND_AFTER, REMINDER_TOO_OLD, REQUEST_TOO_OLD, sendReviewEmail, type ReviewEmailKind,
} from "./workflow";

const BATCH = 75; // Whatever is left over is picked up an hour later.

/** Sends reminders, and requests that could not go out when the job was completed. */
export async function runReviewJob(now = Date.now()) {
  const db = createSupabaseAdminClient();
  const ago = (milliseconds: number) => new Date(now - milliseconds).toISOString();

  // Leaves out rows that cannot be sent, so they never fill up the batch.
  // sendReviewEmail still checks every rule again.
  const sendable = () =>
    db
      .from("review_requests")
      .select("id, customers!inner (opted_out, businesses!inner (google_review_url))")
      .eq("customers.opted_out", false)
      .not("customers.businesses.google_review_url", "is", null)
      .limit(BATCH);

  const [requests, reminders] = await Promise.all([
    // Five minutes' grace, so this does not race the normal email.
    sendable().is("sent_at", null).gt("created_at", ago(REQUEST_TOO_OLD)).lt("created_at", ago(5 * 60_000)),
    sendable().is("reminder_sent_at", null).gt("sent_at", ago(REMINDER_TOO_OLD)).lte("sent_at", ago(REMIND_AFTER)),
  ]);
  if (requests.error || reminders.error) {
    throw new Error(`Could not list review requests: ${(requests.error ?? reminders.error)?.code}`);
  }

  const results: Record<string, number> = {};
  async function send(rows: { id: string }[], kind: ReviewEmailKind) {
    for (const { id } of rows) {
      const name = `${kind}_${await sendReviewEmail(reviewDependencies(), id, kind, now)}`;
      results[name] = (results[name] ?? 0) + 1;
    }
  }
  await send(requests.data, "request");
  await send(reminders.data, "reminder");
  return results;
}
