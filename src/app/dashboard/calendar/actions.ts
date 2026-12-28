"use server";

import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/auth/session";
import { today } from "@/lib/calendar/dates";
import { changeSchema, daysToChange, findProblem } from "@/lib/calendar/edit";
import { loadCalendar } from "@/lib/calendar/store";
import { fail, OwnerError } from "@/lib/knowledge/owner-error";
import { changeHours } from "@/lib/setup/edit-facts";
import { check } from "@/lib/setup/workflow";

type Result = { error?: string };

/** Customers get the new answer at once. The owner chose it, so it needs no approval. */
export async function changeDays(input: unknown): Promise<Result> {
  const { db, business } = await requireBusiness();
  try {
    const form = changeSchema.safeParse(input);
    if (!form.success) throw new OwnerError("Please check the days and times.");
    const problem = findProblem(form.data, today());
    if (problem) throw new OwnerError(problem);

    const { status, opens, closes, note } = form.data;
    const days = daysToChange(form.data, await loadCalendar(db, business.id));
    if (days.length === 0) throw new OwnerError("You're normally closed on those days. Choose one day at a time to open.");
    if (status === "normal") {
      check(await db.from("calendar_days").delete().eq("business_id", business.id).in("day", days).select("day"));
      return {};
    }
    const times = status === "open" ? { opens, closes } : { opens: null, closes: null };
    check(await db.from("calendar_days").upsert(
      days.map((day) => ({ business_id: business.id, day, status, ...times, note: note || null })),
    ).select("day"));
    return {};
  } catch (error) {
    return fail("calendar_change_failed", error);
  } finally {
    revalidatePath("/dashboard", "layout");
  }
}

/** Most owners have one rule for all public holidays. It belongs to the normal hours. */
export async function closeOnHolidays(): Promise<Result> {
  const { db, business } = await requireBusiness();
  try {
    const { week } = await loadCalendar(db, business.id);
    await changeHours(db, business.id, { ...week, "Public holidays": null }, "live");
    return {};
  } catch (error) {
    return fail("calendar_holidays_failed", error);
  } finally {
    revalidatePath("/dashboard", "layout");
  }
}
