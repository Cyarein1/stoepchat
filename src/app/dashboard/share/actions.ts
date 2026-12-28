"use server";

import { revalidatePath } from "next/cache";
import { logError } from "@/lib/alerts/log-error";
import { requireBusiness } from "@/lib/auth/session";
import { countItemsInUse } from "@/lib/knowledge/count";
import { canGoLive } from "@/lib/onboarding/checklist";

/** Opens the chat to customers, or closes it again. Links keep working after. */
export async function setLive(isLive: boolean): Promise<{ error?: string }> {
  const { db, business } = await requireBusiness();
  if (isLive && !canGoLive(await countItemsInUse(db, business.id))) {
    return { error: "Add some information first, so your bot has something to answer from." };
  }
  const { error } = await db.from("businesses").update({ is_live: isLive === true }).eq("id", business.id);
  if (error) {
    logError("set_live_failed", error.code);
    return { error: "That didn't work. Please try again." };
  }
  revalidatePath("/dashboard", "layout");
  return {};
}
