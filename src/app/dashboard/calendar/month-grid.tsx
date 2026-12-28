import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { LinkButton } from "@/components/link-button";
import { card } from "@/components/page";
import { addDays, dayRange, formatDate, MONTHS, WEEKDAYS, weekdayIndex, type Day } from "@/lib/calendar/dates";
import { dayStatus, type Calendar, type DayStatus } from "@/lib/calendar/day-status";
import { shortStatus } from "@/lib/calendar/labels";
import { cn } from "@/lib/utils";

type Props = {
  /** "2026-12" */
  month: string;
  /** null when there is nothing to see in that direction. */
  previous: string | null;
  next: string | null;
  today: Day;
  selected: Day | null;
  calendar: Calendar;
};

/** A month of links, so it works before any JavaScript has loaded. */
export function MonthGrid({ month, previous, next, today, selected, calendar }: Props) {
  const first = `${month}-01`;
  const last = addDays(`${nextMonth(month)}-01`, -1);
  const title = `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;
  return (
    <section aria-labelledby="month" className={`${card} space-y-3 p-2 sm:p-5`}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="month" className="pl-2 text-xl font-semibold">{title}</h2>
        <div className="flex gap-1">
          {previous && <Step month={previous} label="Previous month"><ChevronLeft aria-hidden className="size-5" /></Step>}
          {next && <Step month={next} label="Next month"><ChevronRight aria-hidden className="size-5" /></Step>}
        </div>
      </div>
      <div aria-hidden className="grid grid-cols-7 gap-0.5 sm:gap-1 text-center text-xs font-semibold text-muted-foreground">
        {WEEKDAYS.map((name) => <span key={name}>{name.slice(0, 3)}</span>)}
      </div>
      <ol className="grid grid-cols-7 gap-0.5 sm:gap-1">
        {dayRange(first, last).map((day, index) => (
          <li key={day} style={index === 0 ? { gridColumnStart: weekdayIndex(day) + 1 } : undefined}>
            {day < today
              ? <span className="flex min-h-14 flex-col items-center pt-2 text-muted-foreground/70">{Number(day.slice(8))}</span>
              : <Cell status={dayStatus(day, calendar)} isToday={day === today} isSelected={day === selected} />}
          </li>
        ))}
      </ol>
    </section>
  );
}

const Step = ({ month, label, children }: { month: string; label: string; children: React.ReactNode }) => (
  <LinkButton href={`/dashboard/calendar?month=${month}`} scroll={false} variant="ghost" className="size-11 p-0" aria-label={label}>{children}</LinkButton>
);

/** The status is written in the cell, so nobody has to know what a colour means. */
function Cell({ status, isToday, isSelected }: { status: DayStatus; isToday: boolean; isSelected: boolean }) {
  const { day, hours, holiday, isChanged, note } = status;
  const isUndecided = status.status === "unknown" && holiday !== null;
  const word = status.status === "closed" ? "Closed" : status.status === "full" ? "Full"
    : isUndecided ? "Open?" : isChanged && hours ? `to ${hours.closes}` : "";
  const label = [formatDate(day), isToday && "today", shortStatus(status), holiday, note].filter(Boolean).join(", ");
  return (
    <Link
      href={`/dashboard/calendar?month=${day.slice(0, 7)}&day=${day}`}
      scroll={false}
      aria-label={label}
      aria-current={isSelected ? "true" : undefined}
      className={cn(
        "flex min-h-14 flex-col items-center gap-0.5 rounded-xl pt-2 outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/50",
        status.status === "closed" && "bg-muted text-muted-foreground",
        status.status === "full" && "bg-primary text-primary-foreground hover:bg-primary/90",
        status.status === "open" && isChanged && "bg-secondary text-secondary-foreground",
        isUndecided && "bg-sun hover:bg-[#ffdc5e]",
        isSelected && "ring-2 ring-foreground ring-offset-2 ring-offset-card",
      )}
    >
      <span className={cn("leading-tight", isToday && "font-bold underline decoration-2 underline-offset-4")}>{Number(day.slice(8))}</span>
      <span className="text-[0.6875rem] leading-tight font-semibold">{word}</span>
    </Link>
  );
}

export function nextMonth(month: string, count = 1): string {
  const [year, number] = month.split("-").map(Number);
  const index = year * 12 + number - 1 + count;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}
