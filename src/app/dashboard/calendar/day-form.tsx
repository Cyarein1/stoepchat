"use client";

import { useEffect, useRef, useState } from "react";
import { Notice } from "@/components/notice";
import { card } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAction } from "@/components/use-action";
import type { DayStatus } from "@/lib/calendar/day-status";
import type { Change } from "@/lib/calendar/edit";
import { changeDays } from "./actions";

type Choice = Change["status"];
type Props = { status: DayStatus; title: string; normal: string; lastAllowed: string; /** From "Closing early" on the home page. */ isEarly: boolean };

/** Changes one day, or every day up to another one. */
export function DayForm({ status, title, normal, lastAllowed, isEarly }: Props) {
  const { day, holiday, isChanged } = status;
  const isUndecided = status.status === "unknown" && holiday !== null;
  const [choice, setChoice] = useState<Choice | null>(isChanged ? (status.status as Choice) : isEarly ? "open" : isUndecided ? null : "normal");
  const [hours, setHours] = useState((isChanged ? status.hours : null) ?? status.normal ?? { opens: "08:00", closes: "13:00" });
  const [last, setLast] = useState(day);
  const [note, setNote] = useState(status.note ?? "");
  const [isSaved, setIsSaved] = useState(false);
  const { run, isPending, error } = useAction();
  const panel = useRef<HTMLElement>(null);
  // On a phone the form is below the month. Move only as far as needed.
  useEffect(() => {
    // With braces: newer browsers return a promise here, which React would take for a clean-up.
    panel.current?.scrollIntoView({ block: "nearest" });
  }, []);

  /** "As normal" on a day that already is. */
  const isNoChange = choice === "normal" && !isChanged;
  const change = (update: () => void) => { update(); setIsSaved(false); };
  const choices: { value: Choice; label: string }[] = [
    ...(isUndecided ? [] : [{ value: "normal" as const, label: normal }]),
    { value: "closed", label: "Closed" },
    { value: "full", label: "Fully booked" },
    { value: "open", label: isUndecided ? "Open" : "Different hours" },
  ];

  return (
    <section ref={panel} aria-labelledby="day" className={`${card} scroll-mb-28 p-4 sm:p-6 md:scroll-mb-8`}>
      <form className="space-y-5" onSubmit={(event) => {
        event.preventDefault();
        if (!choice) return;
        run(() => changeDays({ first: day, last, status: choice, ...(choice === "open" ? hours : {}), note }), () => setIsSaved(true));
      }}>
        <div>
          <h2 id="day" className="text-xl font-semibold">{title}</h2>
          {holiday && <p className="text-muted-foreground">Public holiday: {holiday}</p>}
        </div>
        <fieldset disabled={isPending} className="space-y-5 disabled:opacity-60">
          <div role="radiogroup" aria-label="What happens this day?" className="grid gap-2 sm:grid-cols-2">
            {choices.map(({ value, label }) => (
              <label key={value} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 border-input/40 px-4 py-2 font-semibold has-checked:border-primary has-checked:bg-secondary has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
                <input type="radio" name="choice" value={value} checked={choice === value} className="size-4 accent-primary outline-none"
                  onChange={() => change(() => setChoice(value))} />
                {label}
              </label>
            ))}
          </div>
          {choice === "open" && (
            <div className="flex flex-wrap items-end gap-3">
              <Time id="opens" label="Opens" value={hours.opens} onChange={(opens) => change(() => setHours({ ...hours, opens }))} />
              <Time id="closes" label="Closes" value={hours.closes} onChange={(closes) => change(() => setHours({ ...hours, closes }))} />
            </div>
          )}
          {choice && !isNoChange && (
            <div className="space-y-2">
              <Label htmlFor="last">Until and including</Label>
              <Input id="last" type="date" required className="max-w-52" min={day} max={lastAllowed} value={last}
                onChange={(event) => change(() => setLast(event.target.value))} />
              {last > day && (choice === "full" || choice === "open") && (
                <p className="text-sm text-muted-foreground">Days when you&apos;re normally closed stay closed.</p>
              )}
            </div>
          )}
          {choice && choice !== "normal" && (
            <div className="space-y-2">
              <Label htmlFor="note">Reason (optional). Customers can see this.</Label>
              <Input id="note" maxLength={200} placeholder="Year-end holiday" value={note}
                onChange={(event) => change(() => setNote(event.target.value))} />
            </div>
          )}
          <Button type="submit" disabled={!choice || isNoChange}>Save</Button>
        </fieldset>
        {error && <Notice tone="error">{error}</Notice>}
        {isSaved && !error && <Notice>Saved. Your bot tells customers this from now on.</Notice>}
      </form>
    </section>
  );
}

function Time({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type="time" required className="w-32" value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
