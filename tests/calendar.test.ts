import { describe, expect, it } from "vitest";
import { withCalendar } from "@/lib/ai/with-calendar";
import { checkModelAnswer } from "@/lib/ai/answer-schema";
import { contradictsCalendar, timesIn } from "@/lib/calendar/check";
import { addDays, formatDate, today, toDay } from "@/lib/calendar/dates";
import { dayStatus, nextOpenDay, type Calendar, undecidedHolidays } from "@/lib/calendar/day-status";
import { changeSchema, daysToChange, findProblem, type Change } from "@/lib/calendar/edit";
import { findDays } from "@/lib/calendar/find-days";
import { easterSunday, holidayOn, holidaysIn } from "@/lib/calendar/holidays";
import { calendarInformation } from "@/lib/calendar/information";

const TUESDAY = "2026-12-08";
const NOW = new Date("2026-12-08T08:00:00Z"); // 10:00 in South Africa

const normal = { opens: "08:00", closes: "17:00" };
const calendar: Calendar = {
  week: {
    Monday: normal, Tuesday: normal, Wednesday: normal, Thursday: normal, Friday: normal,
    Saturday: { opens: "08:00", closes: "13:00" }, Sunday: null, "Public holidays": null,
  },
  days: [
    { day: "2026-12-10", status: "full", hours: null, note: null },
    { day: "2026-12-11", status: "open", hours: { opens: "08:00", closes: "12:00" }, note: "Staff function" },
    { day: "2026-12-12", status: "closed", hours: null, note: null },
    { day: "2026-12-16", status: "open", hours: { opens: "09:00", closes: "13:00" }, note: null },
  ],
};
const about = (question: string, from = calendar, now = NOW) => calendarInformation(question, from, now);

describe("dates", () => {
  it("knows the day in South Africa, not on the server", () => {
    expect(today(new Date("2026-12-31T21:59:00Z"))).toBe("2026-12-31");
    expect(today(new Date("2026-12-31T22:00:00Z"))).toBe("2027-01-01");
  });

  it("refuses days that don't exist, and crosses months and leap years", () => {
    expect(toDay(2027, 2, 29)).toBeNull();
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(formatDate("2026-12-24")).toBe("Thursday 24 December");
  });
});

describe("public holidays", () => {
  it.each([[2024, "2024-03-31"], [2026, "2026-04-05"], [2027, "2027-03-28"], [2038, "2038-04-25"]])(
    "finds Easter in %i", (year, day) => expect(easterSunday(year)).toBe(day),
  );

  it("matches the official list for 2026", () => {
    expect([...holidaysIn(2026).keys()]).toEqual([
      "2026-01-01", "2026-03-21", "2026-04-03", "2026-04-06", "2026-04-27", "2026-05-01",
      "2026-06-16", "2026-08-09", "2026-08-10", "2026-09-24", "2026-12-16", "2026-12-25", "2026-12-26",
    ]);
  });

  it("adds the Monday after a holiday on a Sunday, unless it already is one", () => {
    expect(holidayOn("2027-03-22")).toBe("Human Rights Day (observed)");
    expect(holidayOn("2022-12-26")).toBe("Day of Goodwill");
  });
});

describe("findDays", () => {
  it.each([
    ["Are you open today?", ["2026-12-08"]],
    ["r u open tmrw", ["2026-12-09"]],
    ["the day after tomorrow?", ["2026-12-10"]],
    ["Are you open on Saturday?", ["2026-12-12"]],
    ["open sat?", ["2026-12-12"]],
    ["Are you open Tuesday?", ["2026-12-08"]],
    ["Can I come next Friday?", ["2026-12-11", "2026-12-18"]],
    ["Open this weekend?", ["2026-12-12", "2026-12-13"]],
    ["Are you open on 24 December?", ["2026-12-24"]],
    ["the 24th of Dec", ["2026-12-24"]],
    ["December 24th", ["2026-12-24"]],
    ["Thursday 24 December", ["2026-12-24"]],
    ["next Friday, 18 December", ["2026-12-18"]],
    ["Friday the 11th", ["2026-12-11"]],
    ["tomorrow (Wednesday)", ["2026-12-09"]],
    ["Friday 19 December", ["2026-12-11", "2026-12-19"]],
    ["Saturday or Monday", ["2026-12-12", "2026-12-14"]],
    ["are you open on 24/12?", ["2026-12-24"]],
    ["24/12/2026", ["2026-12-24"]],
    ["Can I come on the 11th?", ["2026-12-11"]],
    ["on the 5th at 10", ["2027-01-05"]],
    ["Open on 2 January?", ["2027-01-02"]],
    ["Friday to Monday", ["2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14"]],
    ["from 30 December to 2 January", ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]],
    ["24-26 December", ["2026-12-24", "2026-12-25", "2026-12-26"]],
    ["Christmas day?", ["2026-12-25"]],
    ["New Year's Eve", ["2026-12-31"]],
    ["Are you open on Heritage Day?", ["2027-09-24"]],
    ["Good Friday", ["2027-03-26"]],
    ["the public holiday", ["2026-12-16"]],
  ])("%s", (question, days) => expect(findDays(question, TUESDAY)).toEqual(days));

  it("covers the whole festive season", () => {
    for (const question of ["Are you open over Christmas?", "between Christmas and New Year", "festive season hours", "december holiday hours"]) {
      const days = findDays(question, TUESDAY);
      expect([days[0], days.at(-1)]).toEqual(["2026-12-24", "2027-01-02"]);
    }
    expect(findDays("over christmas", "2027-01-01")).toEqual(["2027-01-01", "2027-01-02"]);
  });

  it.each([
    "Are you open on Saturdays?", "Is it 10% off on Tuesdays?", "Are you open 24/7?", "What is the price of the 2nd car?",
    "Do you treat sun damage?", "The cat sat here", "Were you open yesterday?", "1/2 price?", "Monday's special?", "Your Saturday hours normally?", "Open every Friday?", "Do you mark cars?",
  ])("finds no day in: %s", (question) => expect(findDays(question, TUESDAY)).toEqual([]));
});

describe("dayStatus", () => {
  it("puts the owner's change before the holiday, and the holiday before the week", () => {
    expect(dayStatus("2026-12-16", calendar)).toMatchObject({ status: "open", hours: { closes: "13:00" }, holiday: "Day of Reconciliation" });
    expect(dayStatus("2026-12-25", calendar)).toMatchObject({ status: "closed", isChanged: false });
    expect(dayStatus("2026-12-18", calendar)).toMatchObject({ status: "open", hours: normal });
  });

  it("does not assume an ordinary Friday when nobody told us about holidays", () => {
    const week = { ...calendar.week, "Public holidays": undefined };
    expect(dayStatus("2026-12-25", { week, days: [] }).status).toBe("unknown");
  });

  it("finds the next open day, past full and closed ones", () => {
    expect(nextOpenDay("2026-12-11", calendar)?.day).toBe("2026-12-14");
    expect(nextOpenDay("2026-12-11", { week: {}, days: [] })).toBeNull();
  });
});

describe("calendarInformation", () => {
  it("leaves other questions alone", () => {
    expect(about("How much is a gents cut?")).toBeNull();
  });

  it("says what is true on the day, and not the hours that don't count", () => {
    const text = about("What time do you close on Friday?")!.text;
    expect(text).toContain("Friday 11 December 2026: open 08:00 to 12:00, only for this day. Note: Staff function.");
    expect(text).not.toContain("17:00");
  });

  it("offers the next open day after a closed or full one", () => {
    expect(about("Open Saturday?")!.text).toContain("The next day we are open is Monday 14 December 2026: open 08:00 to 17:00.");
    expect(about("Space on Thursday?")!.text).toContain("fully booked");
  });

  it("treats 'Are you open?' as right now", () => {
    expect(about("Are you open?")!.text).toContain("At this moment, 10:00, we are open.");
    const evening = about("What time do you close?", calendar, new Date("2026-12-08T17:00:00Z"))!;
    expect(evening.isClosedNow).toBe(true);
    expect(evening.text).toContain("At this moment, 19:00, we are closed.");
  });

  it("mentions coming changes in a general question about hours", () => {
    const { text, asked } = about("What are your opening hours?")!;
    expect(asked).toEqual([]);
    expect(text).toContain("Saturday 12 December 2026: closed.");
  });

  it("says days that are the same once", () => {
    const week = { ...calendar, days: [] };
    expect(about("next week", week)!.text).toContain("Thursday 17 December 2026 to Friday 18 December 2026: open 08:00 to 17:00.");
  });

  it("does not count as information when it only knows the date", () => {
    const empty = { week: {}, days: [] };
    const information = about("Do you do nails tomorrow?", empty);
    expect(information!.isUseful).toBe(false);
    expect(withCalendar([], information)).toEqual([]);
  });
});

describe("contradictsCalendar", () => {
  const wrong = (question: string, answer: string, others: string[] = []) => contradictsCalendar(answer, about(question)!, [question, ...others]);

  it.each([
    ["Open Saturday?", "Yes, we are open on Saturday from 08:00 to 13:00."],
    ["Space on Thursday?", "We are open on Thursday 10 December. Phone us to book."],
    ["What time do you close on Friday?", "We close at 17:00 on Friday."],
    ["What time do you close on Friday?", "We close at 5pm on Friday."],
    ["Open on 16 December?", "No, we are closed on public holidays."],
    ["Are you open tomorrow?", "Yes, from 07:00."],
    ["What time do you close on Friday?", "We usually close at 17:00."],
    ["Are you open this week?", "We are open Wednesday to Saturday this week."],
    ["Are you open this week?", "Yes, we are open this week."],
    ["Open late on Thursdays this week?", "On Thursday this week we are open from 08:00 to 17:00."],
    ["Open Saturday?", "We are closed on Sundays, but on Saturday we are open."],
    ["Which days are you open next week?", "We are open Monday 14 December and Tuesday 15 December. We are closed on Wednesday 16 December and on Sunday 20 December."],
    ["Which days are you open next week?", "We are closed on Sunday 20 December, but open on Monday 14 December, and closed on Friday 18 December."],
    ["Open 11 to 14 December?", "We are closed on Saturday 12 December. We reopen on Sunday 13 December."],
    ["Open Friday and Saturday?", "We are open on Friday 11 December and Saturday 12 December. We are closed on Sunday."],
  ])("stops %s -> %s", (question, answer) => {
    expect(wrong(question, answer, ["Opening hours\nMonday to Friday: 08:00 to 17:00"])).toBe(true);
  });

  it.each([
    ["Open Saturday?", "No, we are closed on Saturday 12 December. The next open day is Monday 14 December, 08:00 to 17:00."],
    ["Open Saturday?", "Sorry, we won't be open this Saturday."],
    ["Space on Thursday?", "We are fully booked on Thursday 10 December."],
    ["What time do you close on Friday?", "We close at 12pm on Friday 11 December."],
    ["What time do you close on Friday?", "On Friday 11 December we close at 12:00. Normally we close at 17:00."],
    ["Which days are you open next week?", "We are open Monday 14 to Saturday 19 December, and closed on Sunday 20 December. On Wednesday 16 December we are open from 09:00 to 13:00."],
    ["Which days are you open next week?", "Next week, we are open Monday 14 December to Saturday 19 December, but closed on Sunday 20 December."],
    ["Are you open this week?", "We are open Wednesday 9 December from 08:00 to 17:00, Thursday 10 December but fully booked, Friday 11 December from 08:00 to 12:00, and closed Saturday 12 December and Sunday 13 December."],
    ["Open late on Fridays next week?", "On Friday 18 December we are open from 08:00 to 17:00."],
    ["Are you open 12 and 13 December?", "We are closed between Christmas and New Year, and from Saturday 12 December to Sunday 13 December for the year-end and public holidays."],
    ["Are you open 12 and 13 December?", "We are closed from Saturday 12 December to Sunday 13 December for the year-end holiday."],
    ["What time do you close on Friday?", "We close at 17:00 from Monday to Friday. On Friday 11 December we close early at 12:00."],
    ["Open late on Wednesday 9 December?", "We are open on Wednesday from 08:00 to 17:00. We are closed on public holidays, but Wednesday is not one."],
    ["Can I come at 10:30 tomorrow?", "We are open tomorrow from 08:00 to 17:00. Please phone to book."],
  ])("allows %s -> %s", (question, answer) =>
    expect(wrong(question, answer, ["Opening hours\nMonday to Friday: 08:00 to 17:00"])).toBe(false));

  it("only lets a rule for public holidays answer for a holiday nobody confirmed", () => {
    const undecided = about("Open on Christmas day?", { week: { Friday: normal }, days: [] })!;
    expect(contradictsCalendar("Yes, we are open on Fridays from 08:00.", undecided, ["Friday 08:00 to 17:00"])).toBe(true);
    expect(contradictsCalendar("We are closed on public holidays.", undecided, [])).toBe(false);
  });

  it("reads times however they are written", () => {
    expect(timesIn("8am, 8:30, 17h00, 5 p.m., 12pm, 12am and R1 450 for 2 hours")).toEqual(["08:00", "08:30", "17:00", "17:00", "12:00", "00:00"]);
  });

  it("is applied even when the model does not name the calendar", () => {
    const hours = { id: "S2", title: "Opening hours", content: "Saturday: 08:00 to 13:00" };
    const [source] = withCalendar([], about("Open Saturday?"));
    const raw = { reason: "", needs_human: false, source_chunk_ids: ["S2"], answer: "Yes, on Saturday from 08:00 to 13:00." };
    expect(checkModelAnswer(raw, [source, hours], "Open Saturday?")).toEqual({ kind: "handover", reason: "calendar_mismatch" });
  });
});

describe("public holidays the owner must decide on", () => {
  it("asks about each one until there is a rule or an answer for that day", () => {
    const week = { ...calendar.week, "Public holidays": undefined };
    const undecided = undecidedHolidays({ week, days: [] }, "2026-12-08").map(({ day }) => day);
    expect(undecided).toEqual(["2026-12-16", "2026-12-25", "2026-12-26", "2027-01-01"]);
    const day = { day: "2026-12-16", status: "open" as const, hours: { opens: "09:00", closes: "13:00" }, note: null };
    expect(undecidedHolidays({ week, days: [day] }, "2026-12-08")).toHaveLength(3);
    expect(undecidedHolidays({ week: { ...week, "Public holidays": null }, days: [] }, "2026-12-08")).toEqual([]);
  });
});

describe("changing days", () => {
  const change = (input: Partial<Change>) => changeSchema.parse({ first: "2026-12-10", last: "2026-12-10", status: "closed", ...input });

  it("refuses days that have passed, are mixed up or too many, and missing times", () => {
    expect(findProblem(change({}), TUESDAY)).toBeNull();
    expect(findProblem(change({ first: "2026-12-07" }), TUESDAY)).toMatch(/has passed/);
    expect(findProblem(change({ last: "2026-12-09" }), TUESDAY)).toMatch(/before the first/);
    expect(findProblem(change({ last: "2027-12-10" }), TUESDAY)).toMatch(/three months/);
    expect(findProblem(change({ status: "open" }), TUESDAY)).toMatch(/open and close/);
    expect(findProblem(change({ status: "open", opens: "08:00", closes: "08:00" }), TUESDAY)).toMatch(/open and close/);
  });

  it("refuses days that don't exist", () => {
    expect(changeSchema.safeParse({ first: "2027-02-30", last: "2027-02-30", status: "closed" }).success).toBe(false);
  });

  it("keeps a closed Sunday closed inside 'fully booked until Monday', but obeys a single day", () => {
    const range = { first: "2026-12-18", last: "2026-12-21" };
    expect(daysToChange({ ...range, status: "full" }, calendar)).toEqual(["2026-12-18", "2026-12-19", "2026-12-21"]);
    expect(daysToChange({ ...range, status: "closed" }, calendar)).toHaveLength(4);
    expect(daysToChange({ first: "2026-12-20", last: "2026-12-20", status: "open" }, calendar)).toEqual(["2026-12-20"]);
  });
});
