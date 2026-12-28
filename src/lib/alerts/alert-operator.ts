import "server-only";
import { sendEmail } from "@/lib/email/send";
import { getOperatorEnv } from "@/lib/env/server";
import { isWithinLimit } from "@/lib/rate-limit";
import { alert } from "./alert";
import type { ErrorDetails } from "./log-error";

/** Never throws, and never uses logError itself: a failing alert must not cause the next one. */
export async function alertOperator(event: string, details: ErrorDetails): Promise<void> {
  try {
    await alert({
      claim: async (kind) => (await isWithinLimit("operatorAlert", kind)) && (await isWithinLimit("operatorAlertsADay", "all")),
      sendEmail,
      to: getOperatorEnv().OPERATOR_EMAIL,
    }, event, details);
  } catch (error) {
    console.error("alert_failed", { event, message: (error as Error).message });
  }
}
