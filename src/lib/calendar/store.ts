import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { days as weekDays, parseDay, type DayHours, type WeekHours } from "@/lib/setup/hours";
import type { Database } from "@/lib/supabase/database.types";
import { addDays, today, type Day } from "./dates";
import type { Calendar, CalendarDay } from "./day-status";
import { MAX_DAYS_AHEAD } from "./edit";

type Db = SupabaseClient<Database>;

/** Normal hours come from the approved facts, so there is one place to change them. */
export async function loadCalendar(db: Db, businessId: string, from: Day = today()): Promise<Calendar> {
  const [facts, changes] = await Promise.all([
    // "replaced" facts are still in use until an unfinished set-up is approved.
    db.from("facts").select("name, value").eq("business_id", businessId).eq("topic", "hours").in("status", ["approved", "replaced"]),
    db.from("calendar_days").select("day, status, opens, closes, note").eq("business_id", businessId)
      .gte("day", from).lte("day", addDays(from, MAX_DAYS_AHEAD)).order("day"),
  ]);
  const error = facts.error ?? changes.error;
  if (error) throw new Error(`Could not load the calendar: ${error.code}`);

  const week: WeekHours = {};
  for (const { name, value } of facts.data!) {
    const day = weekDays.find((each) => each === name);
    const hours = parseDay(value);
    if (day && hours !== undefined) week[day] = hours;
  }
  return { week, days: changes.data!.map(toCalendarDay) };
}

type Row = Pick<Database["public"]["Tables"]["calendar_days"]["Row"], "day" | "status" | "opens" | "closes" | "note">;

function toCalendarDay({ day, status, opens, closes, note }: Row): CalendarDay {
  // Postgres writes times with seconds: "08:00:00".
  const hours: DayHours = opens && closes ? { opens: opens.slice(0, 5), closes: closes.slice(0, 5) } : null;
  return { day, status: status as CalendarDay["status"], hours, note };
}
