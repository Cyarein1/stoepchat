"use client";

import { useActionState } from "react";
import { FormField } from "@/components/form-field";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { sendSignInLink } from "./actions";

export function LoginForm() {
  const [state, action, isPending] = useActionState(sendSignInLink, {});

  if (state.saved) {
    return (
      <Notice>
        <p className="font-medium">Check your email</p>
        <p>
          If {state.values?.email} has an account or an invitation, a sign-in link is on its way. It can
          take a minute, and may land in your spam folder.
        </p>
      </Notice>
    );
  }

  return (
    <form action={action} className="space-y-4">
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <FormField
        name="email"
        label="Your email"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="you@example.co.za"
        required
        state={state}
      />
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? "Sending..." : "Email me a sign-in link"}
      </Button>
    </form>
  );
}
