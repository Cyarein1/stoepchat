import type { DayHours, WeekHours } from "@/lib/setup/hours";
import { addDays, dayRange, weekdayName, type Day } from "./dates";
import { holidayOn } from "./holidays";

/** A day the owner changed. A full day keeps its normal hours, so it has none here. */
export type CalendarDay = {
  day: Day;
  status: "open" | "closed" | "full";
  hours: DayHours;
  note: string | null;
};
export type Calendar = { week: WeekHours; days: CalendarDay[] };

export type DayStatus = {
  day: Day;
  /** unknown: the owner has not told us, so the bot must not guess. */
  status: "open" | "closed" | "full" | "unknown";
  hours: DayHours;
  /** What this day would have been without the owner's change. */
  normal: DayHours | undefined;
  holiday: string | null;
  isChanged: boolean;
  note: string | null;
};

/** The owner's change comes first, then the public holiday, then the normal week. */
export function dayStatus(day: Day, { week, days }: Calendar): DayStatus {
  const holiday = holidayOn(day);
  const normal = holiday ? week["Public holidays"] : week[weekdayName(day)];
  const change = days.find((item) => item.day === day);
  if (change) {
    const hours = change.status === "full" ? (normal ?? null) : change.hours;
    return { day, status: change.status, hours, normal, holiday, isChanged: true, note: change.note };
  }
  const status = normal === undefined ? "unknown" : normal === null ? "closed" : "open";
  return { day, status, hours: normal ?? null, normal, holiday, isChanged: false, note: null };
}

/** How far ahead to look for a day when the business is open. */
const LOOK_AHEAD = 30;

export function nextOpenDay(after: Day, calendar: Calendar): DayStatus | null {
  for (let count = 1; count <= LOOK_AHEAD; count++) {
    const status = dayStatus(addDays(after, count), calendar);
    if (status.status === "open") return status;
    if (status.status === "unknown") return null; // It might be this one.
  }
  return null;
}

/** Far enough to plan for, without asking about next year's holidays. */
const HOLIDAYS_AHEAD = 60;

/** Public holidays the bot can't answer about until the owner decides. */
export function undecidedHolidays(calendar: Calendar, from: Day): { day: Day; name: string }[] {
  return dayRange(from, addDays(from, HOLIDAYS_AHEAD)).map((day) => dayStatus(day, calendar))
    .flatMap(({ day, status, holiday }) => (status === "unknown" && holiday ? { day, name: holiday } : []));
}
