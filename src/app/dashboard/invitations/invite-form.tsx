"use client";

import { useActionState } from "react";
import { FormField } from "@/components/form-field";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { invite } from "./actions";

export function InviteForm() {
  const [state, action, isPending] = useActionState(invite, {});
  return (
    <form action={action} className="space-y-4">
      <FormField name="email" label="Email address of the owner" type="email" inputMode="email" autoComplete="off" required state={state} />
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.saved && <Notice>Invited. They can sign in now.</Notice>}
      <Button type="submit" disabled={isPending}>{isPending ? "Saving..." : "Invite"}</Button>
    </form>
  );
}
