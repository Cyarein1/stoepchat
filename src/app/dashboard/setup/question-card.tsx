"use client";

import { useState } from "react";
import { DayEditor, WeekEditor } from "@/components/setup/week-editor";
import { Notice } from "@/components/notice";
import { card } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/components/use-action";
import type { Answer } from "@/lib/setup/answer-question";
import type { DayHours } from "@/lib/setup/hours";
import { answerQuestion } from "./actions";

type Props = {
  id: string; number: number; total: number; question: string; hint: string | null;
  kind: "source" | "conflict" | "gap"; isHours: boolean; canSplit: boolean; canKeepAll: boolean; placeholder?: string;
  options: { label: string; detail: string }[];
};

/** One question on the screen at a time, answered with one tap where possible. */
export function QuestionCard(props: Props) {
  const { run, isPending, error } = useAction();
  const [isTyping, setIsTyping] = useState(false);
  const send = (answer: Answer) => run(() => answerQuestion(props.id, answer));

  return (
    <section aria-labelledby="question" className={`${card} space-y-5 p-4 sm:p-6`}>
      <div className="space-y-2">
        <p className="text-sm font-semibold text-muted-foreground">
          {/* The other questions are only known once this one is answered. */}
          {props.kind === "source" ? "First" : `Question ${props.number} of ${props.total}`}
        </p>
        <div aria-hidden className="h-2 overflow-hidden rounded-full bg-secondary">
          <div className="h-full rounded-full bg-primary" style={{ width: `${((props.number - 1) / props.total) * 100}%` }} />
        </div>
      </div>
      <div className="space-y-1">
        <h2 id="question" className="text-2xl font-bold text-balance break-words">{props.question}</h2>
        {props.hint && <p className="text-pretty text-muted-foreground">{props.hint}</p>}
      </div>
      <fieldset disabled={isPending} className="space-y-4 disabled:opacity-60">
        <legend className="sr-only">Your answer</legend>
        {props.kind === "source" && <SourceAnswer send={send} />}
        {props.kind === "gap" && <GapAnswer {...props} send={send} />}
        {props.kind === "conflict" && (isTyping
          ? <OwnAnswer isHours={props.isHours} send={send} onCancel={() => setIsTyping(false)} />
          : <Options {...props} send={send} onOther={() => setIsTyping(true)} />)}
      </fieldset>
      {error && <Notice tone="error">{error}</Notice>}
    </section>
  );
}

type Send = { send: (answer: Answer) => void };

function SourceAnswer({ send }: Send) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <Button variant="outline" onClick={() => send({ type: "no" })}>No, leave it out</Button>
      <Button variant="outline" onClick={() => send({ type: "yes" })}>Yes, use it</Button>
    </div>
  );
}

function Options({ options, canSplit, canKeepAll, send, onOther }: Props & Send & { onOther: () => void }) {
  return (
    <>
      <ul className="space-y-2">
        {options.map(({ label, detail }, index) => (
          <li key={index}>
            <button type="button" onClick={() => send({ type: "option", index })}
              className="w-full space-y-0.5 rounded-xl border-2 border-input/40 px-4 py-3 text-left outline-none hover:border-primary hover:bg-secondary/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50">
              <span className="block text-lg font-semibold break-words">{label}</span>
              <span className="block text-sm break-words text-muted-foreground">{canSplit ? detail : `From: ${detail}`}</span>
            </button>
          </li>
        ))}
      </ul>
      {/* Pulled left, so the words line up with the text above. */}
      <div className="-ml-5 flex flex-col items-start">
        {canKeepAll && (
          <Button variant="ghost" onClick={() => send({ type: "all" })}>
            {options.length === 2 ? "Both are right" : "All of these are right"}
          </Button>
        )}
        {canSplit
          ? <Button variant="ghost" onClick={() => send({ type: "split" })}>Neither, ask me one by one</Button>
          : <Button variant="ghost" onClick={onOther}>Something else</Button>}
        <Button variant="ghost" onClick={() => send({ type: "none" })}>I&apos;m not sure, leave it out</Button>
      </div>
    </>
  );
}

function OwnAnswer({ isHours, send, onCancel }: Send & { isHours: boolean; onCancel: () => void }) {
  const [hours, setHours] = useState<DayHours>({ opens: "08:00", closes: "17:00" });
  return (
    <>
      {isHours ? (
        <>
          <DayEditor label="The right hours" value={hours} onChange={(value) => setHours(value ?? null)} />
          <Button onClick={() => send({ type: "hours", hours })}>Save</Button>
        </>
      ) : <TextAnswer send={send} />}
      <Button variant="ghost" onClick={onCancel}>Back</Button>
    </>
  );
}

function GapAnswer({ isHours, placeholder, send }: Props & Send) {
  return (
    <>
      {isHours
        ? <WeekEditor initial={{}} submitLabel="Save" onSave={(week) => send({ type: "week", week })} />
        : <TextAnswer placeholder={placeholder} send={send} />}
      <div>
        <Button variant="ghost" className="-ml-5" onClick={() => send({ type: "skip" })}>Skip this</Button>
        <p className="text-sm text-muted-foreground">If you skip it, your bot passes these questions on to you.</p>
      </div>
    </>
  );
}

function TextAnswer({ placeholder, send }: Send & { placeholder?: string }) {
  const [value, setValue] = useState("");
  return (
    <form className="space-y-3" onSubmit={(event) => {
      event.preventDefault();
      send({ type: "own", value });
    }}>
      <Label htmlFor="answer" className="sr-only">Your answer</Label>
      <Textarea id="answer" required maxLength={1000} placeholder={placeholder} value={value}
        onChange={(event) => setValue(event.target.value)} />
      <Button type="submit">Save</Button>
    </form>
  );
}
