"use server";

import { revalidatePath } from "next/cache";
import { optOut } from "@/lib/reviews/opt-out";

export async function stopReviewEmails(token: string) {
  await optOut(token);
  revalidatePath(`/opt-out/${token}`);
}
