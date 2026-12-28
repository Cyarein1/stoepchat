"use client";

import { useState, useTransition, type FormEvent } from "react";
import { FormField } from "@/components/form-field";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { FormState } from "@/lib/validation/form";
import { addJob } from "./actions";

export type CustomerOption = { id: string; name: string; email: string };

export function JobForm({ customers }: { customers: CustomerOption[] }) {
  const [state, setState] = useState<FormState>({});
  const [customerId, setCustomerId] = useState("");
  const [formKey, setFormKey] = useState(0);
  const [isPending, startTransition] = useTransition();
  const isNew = customerId === "";

  // Submitted by hand, because <form action> resets the form afterwards. That
  // moves the customer list back to "New customer" without telling React, which
  // then keeps the name and email fields hidden.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await addJob({}, formData).catch(
        (): FormState => ({ error: "We lost the connection. Please try again." }),
      );
      setState(result);
      if (!result.saved) return; // Keeps what the owner typed.
      setCustomerId("");
      setFormKey((key) => key + 1); // A fresh, empty form.
    });
  }

  return (
    <form key={formKey} onSubmit={submit} noValidate className="space-y-5 rounded-2xl border bg-card p-4 sm:p-6">
      {customers.length > 0 && (
        <div className="space-y-2">
          <Label htmlFor="customer_id">Customer</Label>
          <select
            id="customer_id"
            name="customer_id"
            value={customerId}
            onChange={(event) => setCustomerId(event.target.value)}
            className="h-12 w-full rounded-xl border border-input bg-card px-4 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="">New customer</option>
            {customers.map(({ id, name, email }) => (
              <option key={id} value={id}>{name} ({email})</option>
            ))}
          </select>
        </div>
      )}
      {isNew && (
        <>
          <FormField name="name" label="Customer's name" required maxLength={60} autoComplete="off" state={state} />
          <FormField name="email" label="Customer's email" type="email" inputMode="email" required
            autoComplete="off" state={state} />
        </>
      )}
      <FormField name="description" label="What is the job?" placeholder="Box braids" required
        maxLength={200} autoComplete="off" state={state} hint="Only you see this." />
      {isNew && (
        <div className="space-y-1">
          <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
            <input type="checkbox" name="consent" aria-describedby="consent-help" className="size-5 shrink-0 accent-primary" />
            They agreed to get an email asking for a review
          </label>
          <p id="consent-help" className="text-sm text-pretty text-muted-foreground">
            Ask them first. Without a yes, no review email is sent.
          </p>
        </div>
      )}
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.saved && !isPending && <Notice>Job added.</Notice>}
      <Button type="submit" className="w-full sm:w-auto" disabled={isPending}>
        {isPending ? "Adding..." : "Add job"}
      </Button>
    </form>
  );
}
