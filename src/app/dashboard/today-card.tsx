"use client";

import { LinkButton } from "@/components/link-button";
import { Notice } from "@/components/notice";
import { card } from "@/components/page";
import { Button } from "@/components/ui/button";
import { useAction } from "@/components/use-action";
import { changeDays } from "./calendar/actions";

type Props = { day: string; date: string; status: string; isChanged: boolean; isClosed: boolean };

/** The change owners make most, without opening the calendar. */
export function TodayCard({ day, date, status, isChanged, isClosed }: Props) {
  const { run, isPending, error } = useAction();
  const set = (choice: "normal" | "closed" | "full") => run(() => changeDays({ first: day, last: day, status: choice }));
  const editor = `/dashboard/calendar?month=${day.slice(0, 7)}&day=${day}`;
  return (
    <section aria-labelledby="today" className={`${card} space-y-3 p-4 sm:p-5`}>
      <div>
        <h2 id="today" className="text-xl font-semibold">Today: {status.toLowerCase()}</h2>
        <p className="text-muted-foreground">{date}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {isChanged && <Button size="sm" variant="outline" disabled={isPending} onClick={() => set("normal")}>Back to normal</Button>}
        {!isChanged && !isClosed && (
          <>
            <Button size="sm" variant="outline" disabled={isPending} onClick={() => set("full")}>Fully booked</Button>
            <LinkButton size="sm" variant="outline" href={`${editor}&early=1`}>Closing early</LinkButton>
            <Button size="sm" variant="outline" disabled={isPending} onClick={() => set("closed")}>Closed today</Button>
          </>
        )}
        {(isChanged || isClosed) && <LinkButton size="sm" variant="outline" href={editor}>Change today</LinkButton>}
      </div>
      {error && <Notice tone="error">{error}</Notice>}
    </section>
  );
}
