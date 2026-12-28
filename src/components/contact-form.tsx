"use client";

import { useState, type FormEvent } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import type { FormState } from "@/lib/validation/form";

type Props = {
  slug: string;
  token: string;
  businessName: string;
  onSaved: (email: string) => void;
};

/** Asks where to send the reply. Nothing is saved unless the box is ticked. */
export function ContactForm({ slug, token, businessName, onSaved }: Props) {
  const [state, setState] = useState<FormState>({});
  const [isPending, setIsPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const contact = {
      name: String(form.get("name")),
      email: String(form.get("email")),
      consent: form.get("consent") === "on",
    };
    setIsPending(true);
    try {
      const response = await fetch("/api/chat/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, token, ...contact }),
      });
      if (response.ok) return onSaved(contact.email.trim());
      const { error, fieldErrors } = await response.json();
      setState({ error, fieldErrors });
    } catch {
      setState({ error: "We lost the connection. Please try again." });
    } finally {
      setIsPending(false);
    }
  }

  const consentError = state.fieldErrors?.consent?.[0];
  return (
    <form noValidate onSubmit={submit} aria-label="Your contact details" className="space-y-4 rounded-2xl border bg-card p-4">
      <p className="font-medium">Where should we send the reply?</p>
      <FormField name="name" label="Your name" required maxLength={60} autoComplete="name" state={state} />
      <FormField name="email" label="Your email" type="email" inputMode="email" required
        autoComplete="email" state={state} />
      <div className="space-y-1">
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" name="consent" className="size-5 shrink-0 accent-primary"
            aria-invalid={consentError ? true : undefined}
            aria-describedby={consentError ? "consent-help" : undefined} />
          {businessName} may email me about this question.
        </label>
        {consentError && <p id="consent-help" className="text-sm text-destructive">{consentError}</p>}
      </div>
      {state.error && !state.fieldErrors && (
        <p role="alert" className="text-sm text-destructive">{state.error}</p>
      )}
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? "Saving..." : "Send my details"}
      </Button>
    </form>
  );
}
