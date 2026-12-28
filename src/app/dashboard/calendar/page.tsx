import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LinkButton } from "@/components/link-button";
import { card, cardList, EmptyState, Page, Section } from "@/components/page";
import { requireBusiness } from "@/lib/auth/session";
import { addDays, dayRange, formatDate, today as getToday, type Day } from "@/lib/calendar/dates";
import { dayStatus, undecidedHolidays, type Calendar } from "@/lib/calendar/day-status";
import { MAX_DAYS_AHEAD } from "@/lib/calendar/edit";
import { shortStatus } from "@/lib/calendar/labels";
import { loadCalendar } from "@/lib/calendar/store";
import { days as weekDays, formatDay, summariseDays } from "@/lib/setup/hours";
import { DayForm } from "./day-form";
import { UndecidedHolidays } from "./holidays";
import { MonthGrid, nextMonth } from "./month-grid";

export const metadata: Metadata = { title: "Calendar" };

const NORMAL_HOURS = "/dashboard/knowledge/facts/hours";

export default async function CalendarPage({ searchParams }: PageProps<"/dashboard/calendar">) {
  const params = await searchParams;
  const { db, business } = await requireBusiness();
  const calendar = await loadCalendar(db, business.id);
  const today = getToday();
  const lastDay = addDays(today, MAX_DAYS_AHEAD);
  const selected = dayRange(today, lastDay).find((day) => day === params.day) ?? null;

  const [first, last] = [today.slice(0, 7), lastDay.slice(0, 7)];
  const wanted = typeof params.month === "string" && /^\d{4}-(?:0[1-9]|1[0-2])$/.test(params.month) ? params.month : first;
  const month = wanted < first || wanted > last ? first : wanted;

  const undecided = undecidedHolidays(calendar, today).map(({ day, name }) => ({ day, date: formatDate(day), name }));

  return (
    <Page title="Calendar" intro="Your bot tells customers which days you're open, closed or fully booked.">
      {undecided.length > 0 && <UndecidedHolidays holidays={undecided} />}
      <div className="space-y-4">
        <MonthGrid month={month} today={today} selected={selected} calendar={calendar}
          previous={month > first ? nextMonth(month, -1) : null} next={month < last ? nextMonth(month) : null} />
        {selected
          ? <SelectedDay day={selected} calendar={calendar} lastAllowed={lastDay} isEarly={params.early === "1"} />
          : <p className="px-1 text-muted-foreground">Tap a day to mark it closed, fully booked or open at different hours.</p>}
      </div>
      <Changes calendar={calendar} />
      <NormalHours calendar={calendar} />
    </Page>
  );
}

function SelectedDay({ day, calendar, lastAllowed, isEarly }: { day: Day; calendar: Calendar; lastAllowed: Day; isEarly: boolean }) {
  const status = dayStatus(day, calendar);
  const normal = shortStatus(dayStatus(day, { ...calendar, days: [] }));
  return (
    <DayForm
      // A new day, or a change saved elsewhere, starts the form afresh.
      key={day}
      status={status}
      title={formatDate(day)}
      normal={normal === "Normal hours" ? normal : `As normal: ${normal.toLowerCase()}`}
      lastAllowed={lastAllowed}
      isEarly={isEarly}
    />
  );
}

function Changes({ calendar }: { calendar: Calendar }) {
  if (calendar.days.length === 0) return null;
  const groups: { first: Day; last: Day; text: string }[] = [];
  for (const { day, note } of calendar.days) {
    const text = [shortStatus(dayStatus(day, calendar)), note].filter(Boolean).join(". ");
    const group = groups.at(-1);
    if (group?.text === text && addDays(group.last, 1) === day) group.last = day;
    else groups.push({ first: day, last: day, text });
  }
  return (
    <Section id="changes" title="Coming changes">
      <ul className={cardList}>
        {groups.map(({ first, last, text }) => (
          <li key={first}>
            <Link href={`/dashboard/calendar?month=${first.slice(0, 7)}&day=${first}`} scroll={false}
              className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-muted">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{formatDate(first)}{last !== first && ` to ${formatDate(last)}`}</span>
                <span className="block break-words text-muted-foreground">{text}</span>
              </span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function NormalHours({ calendar: { week } }: { calendar: Calendar }) {
  const facts = weekDays.flatMap((day) => {
    const hours = week[day];
    return hours === undefined ? [] : { name: day, value: formatDay(hours) };
  });
  return (
    <Section id="normal" title="Normal hours">
      {facts.length === 0 ? (
        <EmptyState action={<LinkButton href={NORMAL_HOURS}>Add your normal hours</LinkButton>}>
          Tell your bot when you&apos;re normally open. The calendar only holds what is different.
        </EmptyState>
      ) : (
        <div className={`${card} space-y-4 p-4 sm:p-5`}>
          <dl className="space-y-1">
            {summariseDays(facts).map(({ days, value }) => (
              <div key={days} className="flex flex-wrap justify-between gap-x-4">
                <dt className="text-muted-foreground">{days}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          <LinkButton href={NORMAL_HOURS} variant="outline" size="sm">Change normal hours</LinkButton>
        </div>
      )}
    </Section>
  );
}
