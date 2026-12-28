import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/lib/validation/form";

type Props = {
  name: string;
  label: string;
  hint?: string;
  multiline?: boolean;
  state: FormState;
  defaultValue?: string | null;
} & Pick<
  ComponentProps<"input">,
  "type" | "placeholder" | "required" | "maxLength" | "autoComplete" | "inputMode"
>;

/** A labelled input with its hint and error, linked up for screen readers. */
export function FormField({
  name, label, hint, multiline, state, defaultValue, type, inputMode, ...input
}: Props) {
  const error = state.fieldErrors?.[name]?.[0];
  const shared = {
    id: name,
    name,
    defaultValue: state.values?.[name] ?? defaultValue ?? "",
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error || hint ? `${name}-help` : undefined,
    placeholder: input.placeholder,
    required: input.required,
    maxLength: input.maxLength,
    autoComplete: input.autoComplete,
  };

  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {!input.required && <span className="font-normal text-muted-foreground"> (optional)</span>}
      </Label>
      {multiline ? <Textarea {...shared} /> : <Input {...shared} type={type} inputMode={inputMode} />}
      {(error || hint) && (
        <p
          id={`${name}-help`}
          className={error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
