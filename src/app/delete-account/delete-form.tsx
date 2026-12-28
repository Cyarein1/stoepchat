"use client";

import { useActionState } from "react";
import { FormField } from "@/components/form-field";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { deleteMyAccount } from "./actions";

export function DeleteForm() {
  const [state, action, isPending] = useActionState(deleteMyAccount, {});
  return (
    <form action={action} className="space-y-4">
      <FormField name="confirm" label="Type the word delete" required autoComplete="off" maxLength={20} state={state} />
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <Button type="submit" variant="destructive" className="w-full" disabled={isPending}>
        {isPending ? "Deleting..." : "Delete my account for good"}
      </Button>
    </form>
  );
}
