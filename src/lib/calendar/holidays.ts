import { addDays, toDay, weekdayIndex, type Day } from "./dates";

const FIXED: [month: number, date: number, name: string][] = [
  [1, 1, "New Year's Day"], [3, 21, "Human Rights Day"], [4, 27, "Freedom Day"], [5, 1, "Workers' Day"],
  [6, 16, "Youth Day"], [8, 9, "National Women's Day"], [9, 24, "Heritage Day"],
  [12, 16, "Day of Reconciliation"], [12, 25, "Christmas Day"], [12, 26, "Day of Goodwill"],
];

/**
 * South Africa's public holidays, worked out from the Public Holidays Act: a
 * holiday on a Sunday also makes the Monday one. Days that the President
 * declares once, such as an election day, are not here. Owners can add those.
 */
export function holidaysIn(year: number): Map<Day, string> {
  const easter = easterSunday(year);
  const holidays = new Map<Day, string>([
    ...FIXED.map(([month, date, name]): [Day, string] => [toDay(year, month, date)!, name]),
  ]);
  // Two holidays can share a day: in 2008 Good Friday was also Human Rights Day.
  const add = (day: Day, name: string) => holidays.set(day, holidays.has(day) ? `${holidays.get(day)}, ${name}` : name);
  add(addDays(easter, -2), "Good Friday");
  add(addDays(easter, 1), "Family Day");
  for (const [day, name] of [...holidays]) {
    const monday = addDays(day, 1);
    if (weekdayIndex(day) === 6 && !holidays.has(monday)) holidays.set(monday, `${name} (observed)`);
  }
  return new Map([...holidays].toSorted(([a], [b]) => a.localeCompare(b)));
}

export const holidayOn = (day: Day): string | null => holidaysIn(Number(day.slice(0, 4))).get(day) ?? null;

/** The next days that match, this year or next. */
export function nextHolidays(from: Day, matches: (name: string) => boolean): Day[] {
  const year = Number(from.slice(0, 4));
  return [year, year + 1].flatMap((each) => [...holidaysIn(each)])
    .filter(([day, name]) => day >= from && matches(name)).map(([day]) => day);
}

/** The usual method for the Gregorian calendar (Meeus, Jones and Butcher). */
export function easterSunday(year: number): Day {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - (c % 4)) % 7;
  const f = d + e - 7 * Math.floor((a + 11 * d + 22 * e) / 451) + 114;
  return toDay(year, Math.floor(f / 31), (f % 31) + 1)!;
}
