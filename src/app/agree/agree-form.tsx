"use client";

import { useActionState } from "react";
import { AgreeBox } from "@/components/agree-box";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { acceptTerms } from "./actions";

export function AgreeForm() {
  const [state, action, isPending] = useActionState(acceptTerms, {});
  return (
    <form action={action} className="space-y-4">
      <AgreeBox state={state} />
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <Button type="submit" className="w-full" disabled={isPending}>{isPending ? "Saving..." : "Continue"}</Button>
    </form>
  );
}
