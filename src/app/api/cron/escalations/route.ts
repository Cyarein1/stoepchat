import { isFromSchedule } from "@/lib/cron";
import { runEscalationJob } from "@/lib/escalation/scheduled-job";
import { runWhatsAppJob } from "@/lib/whatsapp/receive";

export const maxDuration = 60;

/** Called every 15 minutes by the schedule in the database. */
export async function POST(request: Request) {
  if (!isFromSchedule(request)) return Response.json({ error: "Not allowed" }, { status: 401 });
  const results = { ...(await runEscalationJob()), ...(await runWhatsAppJob()) };
  console.info("escalation_job", results);
  return Response.json(results);
}
