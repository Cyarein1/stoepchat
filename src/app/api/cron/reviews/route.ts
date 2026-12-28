import { isFromSchedule } from "@/lib/cron";
import { runReviewJob } from "@/lib/reviews/scheduled-job";

export const maxDuration = 60;

/** Called every hour of the day (not at night) by the schedule in the database. */
export async function POST(request: Request) {
  if (!isFromSchedule(request)) return Response.json({ error: "Not allowed" }, { status: 401 });
  const results = await runReviewJob();
  console.info("review_job", results);
  return Response.json(results);
}
