import { logError } from "@/lib/alerts/log-error";
/** An error whose message is written for the owner and safe to show. */
export class OwnerError extends Error {}

const GENERIC_ERROR = "Something went wrong on our side. Please try again.";

/** Logs what failed without any customer or document text, and explains it simply. */
export function fail(event: string, error: unknown): { error: string } {
  if (error instanceof OwnerError) return { error: error.message };
  logFailure(event, error);
  return { error: GENERIC_ERROR };
}

export function logFailure(event: string, error: unknown) {
  const { code, status, message } = (error ?? {}) as Record<string, unknown>;
  logError(event, { code, status, message: code || status ? undefined : message });
}
