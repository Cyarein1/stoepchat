"use client";

import { useActionState } from "react";
import { createBusiness } from "@/app/dashboard/settings/actions";
import { AgreeBox } from "@/components/agree-box";
import { FormField } from "@/components/form-field";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";

export function NameForm() {
  const [state, action, isPending] = useActionState(createBusiness, {});
  return (
    <form action={action} className="space-y-6">
      <FormField name="name" label="Business name" placeholder="Thandi's Hair Studio" required
        maxLength={80} autoComplete="organization" state={state} />
      <AgreeBox state={state} />
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <Button type="submit" className="w-full" disabled={isPending}>{isPending ? "Saving..." : "Continue"}</Button>
    </form>
  );
}
