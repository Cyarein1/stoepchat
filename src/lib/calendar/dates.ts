/**
 * Days are plain text like "2026-12-24". A Date is a moment, and the server runs
 * in another time zone, so using one for a day can move it to the day before.
 */
export type Day = string;

/** South Africa has no summer time: always UTC+2. */
const localTime = (now: Date) => new Date(now.getTime() + 2 * 3600_000).toISOString();
export const today = (now = new Date()): Day => localTime(now).slice(0, 10);
export const timeNow = (now = new Date()): string => localTime(now).slice(11, 16);

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

const parts = (day: Day) => day.split("-").map(Number) as [number, number, number];
const fromUtc = (time: number): Day => new Date(time).toISOString().slice(0, 10);

/** null when there is no such day, such as 31 February. */
export function toDay(year: number, month: number, date: number): Day | null {
  const day = fromUtc(Date.UTC(year, month - 1, date));
  return parts(day).join() === [year, month, date].join() ? day : null;
}

export function addDays(day: Day, count: number): Day {
  const [year, month, date] = parts(day);
  return fromUtc(Date.UTC(year, month - 1, date + count));
}

export function daysBetween(first: Day, last: Day): number {
  return Math.round((Date.parse(last) - Date.parse(first)) / 86_400_000);
}

/** 0 is Monday. */
export function weekdayIndex(day: Day): number {
  const [year, month, date] = parts(day);
  return (new Date(Date.UTC(year, month - 1, date)).getUTCDay() + 6) % 7;
}
export const weekdayName = (day: Day) => WEEKDAYS[weekdayIndex(day)];

/** The first and last day, and everything in between. */
export const dayRange = (first: Day, last: Day): Day[] =>
  Array.from({ length: Math.max(0, daysBetween(first, last) + 1) }, (_, index) => addDays(first, index));

/** "Thursday 24 December", with the year only when asked. */
export function formatDate(day: Day, withYear = false): string {
  const [year, month, date] = parts(day);
  return `${weekdayName(day)} ${date} ${MONTHS[month - 1]}${withYear ? ` ${year}` : ""}`;
}
