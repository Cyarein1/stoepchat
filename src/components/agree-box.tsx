import type { FormState } from "@/lib/validation/form";

/** The tick box for the terms. It is never ticked in advance. */
export function AgreeBox({ state }: { state: FormState }) {
  const error = state.fieldErrors?.agree?.[0];
  return (
    <div className="space-y-1">
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name="agree" className="size-5 shrink-0 accent-primary"
          aria-invalid={error ? true : undefined} aria-describedby={error ? "agree-help" : undefined} />
        <span>
          I agree to the{" "}
          {/* A new tab, so what they typed stays. */}
          <a href="/terms" target="_blank" className="font-semibold text-primary underline underline-offset-4">terms</a>
          {" "}for my business.
        </span>
      </label>
      {error && <p id="agree-help" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
