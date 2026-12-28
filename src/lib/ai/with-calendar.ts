import { CALENDAR, type CalendarInformation } from "@/lib/calendar/information";
import type { Source } from "./answer-schema";

/** First in the list, so the model reads it before any general opening hours. */
export function withCalendar(chunks: Source[], calendar: CalendarInformation | null): Source[] {
  // Only a date and no status: that must not count as having found something.
  if (!calendar || (chunks.length === 0 && !calendar.isUseful)) return chunks;
  return [{ id: CALENDAR, title: CALENDAR, content: calendar.text, calendar }, ...chunks];
}
