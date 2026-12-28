"use client";

import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Notice } from "@/components/notice";
import { cardList } from "@/components/page";
import { Button } from "@/components/ui/button";
import type { Progress } from "@/lib/setup/workflow";
import { continueReading } from "./actions";

const isRead = ({ status }: { status: string }) => status === "understood" || status === "failed";

/** Asks the server to do one bit of the work after another, and shows how far it is. */
export function Reading({ initial }: { initial: Progress["sources"] }) {
  const router = useRouter();
  const [sources, setSources] = useState(initial);
  const [error, setError] = useState<string>();
  const isWorking = useRef(false);
  const isOpen = useRef(true);

  const work = useCallback(async () => {
    if (isWorking.current) return; // React may start effects twice.
    isWorking.current = true;
    setError(undefined);
    try {
      while (isOpen.current) {
        const progress = await continueReading();
        if ("error" in progress) {
          setError(progress.error);
          break;
        }
        if (progress.step !== "reading") {
          router.refresh();
          return; // Stays "working" until the next screen replaces this one.
        }
        setSources(progress.sources);
      }
    } catch {
      setError("We lost the connection. Please check your internet and try again.");
    }
    isWorking.current = false;
  }, [router]);

  useEffect(() => {
    isOpen.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Clears an earlier error before starting work.
    void work();
    return () => { isOpen.current = false; };
  }, [work]);

  const done = sources.filter(isRead).length;
  const message = sources.length === 0 ? "Getting your questions ready..."
    : done === sources.length ? "Looking for anything that doesn't match..." : `${done} of ${sources.length} read`;

  return (
    <div className="space-y-4">
      {error ? (
        <div className="space-y-3">
          <Notice tone="error">{error}</Notice>
          <Button onClick={() => void work()}>Try again</Button>
        </div>
      ) : (
        <p role="status" className="flex items-center gap-3 font-semibold">
          <LoaderCircle aria-hidden className="size-6 text-primary motion-safe:animate-spin" /> {message}
        </p>
      )}
      {sources.length > 0 && (
        <ul className={cardList}>
          {sources.map((source) => (
            <li key={source.id} className="flex min-h-14 items-center gap-3 px-4 py-3">
              {source.status === "understood" ? <CircleCheck aria-hidden className="size-5 shrink-0 text-primary" />
                : source.status === "failed" ? <CircleAlert aria-hidden className="size-5 shrink-0 text-destructive" />
                : <span aria-hidden className="size-5 shrink-0 rounded-full border-2 border-input/40" />}
              <span className="min-w-0 break-words">
                {source.title}
                {source.problem && <span className="block text-sm text-destructive">{source.problem}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
