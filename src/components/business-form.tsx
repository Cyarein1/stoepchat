"use client";

import { useActionState } from "react";
import { FormField } from "@/components/form-field";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import type { FormState } from "@/lib/validation/form";

type Props = {
  action: (previous: FormState, formData: FormData) => Promise<FormState>;
  submitLabel: string;
  business: {
    name: string;
    description: string | null;
    hours: string | null;
    phone: string | null;
    email: string | null;
    escalation_email: string | null;
    google_review_url: string | null;
    bot_greeting: string;
  };
};

export function BusinessForm({ action, submitLabel, business }: Props) {
  const [state, formAction, isPending] = useActionState(action, {});

  return (
    <form action={formAction} className="space-y-6">
      <FormField name="name" label="Business name" placeholder="Thandi's Hair Studio" required
        maxLength={80} autoComplete="organization" state={state} defaultValue={business.name} />
      <FormField name="description" label="What do you do?" multiline maxLength={500}
        placeholder="We cut, colour and braid hair in Soweto." state={state}
        defaultValue={business.description} />
      <FormField name="hours" label="When are you open?" maxLength={300}
        placeholder="Tuesday to Saturday, 9am to 6pm" state={state} defaultValue={business.hours} />
      <FormField name="phone" label="Phone number" type="tel" inputMode="tel" maxLength={30}
        autoComplete="tel" state={state} defaultValue={business.phone} />
      <FormField name="email" label="Business email" type="email" inputMode="email"
        hint="Customers see this. Their email replies go here."
        autoComplete="email" state={state} defaultValue={business.email} />
      <FormField name="bot_greeting" label="How should your bot say hello?" maxLength={200}
        state={state} defaultValue={business.bot_greeting} />
      <FormField name="escalation_email" label="Where should we send customer questions?"
        type="email" inputMode="email" autoComplete="email" state={state}
        hint="Leave empty to use the email you sign in with."
        defaultValue={business.escalation_email} />
      <FormField name="google_review_url" label="Your Google review link" inputMode="url" maxLength={500}
        placeholder="https://g.page/r/.../review" state={state}
        hint="Search for your business on Google while signed in to its Google account, choose &quot;Ask for reviews&quot;, and copy the link."
        defaultValue={business.google_review_url} />
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.saved && !isPending && <Notice>Saved.</Notice>}
      <Button type="submit" className="w-full sm:w-auto" disabled={isPending}>
        {isPending ? "Saving..." : submitLabel}
      </Button>
    </form>
  );
}
