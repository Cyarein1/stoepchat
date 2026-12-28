import { after } from "next/server";

/** What we log: a code or short message. Never a customer's words or details. */
export type ErrorDetails = Record<string, unknown> | string | undefined;

/**
 * Writes an error to the log and tells the person who runs the app. Use this
 * instead of console.error for anything that should not happen.
 */
export function logError(event: string, details?: ErrorDetails): void {
  console.error(event, details ?? "");
  try {
    // after() sends the email once the visitor has their answer. The import waits
    // until then, so that files using logError also work in tests and scripts.
    after(async () => (await import("./alert-operator")).alertOperator(event, details));
  } catch {
    // Not inside a request, for example in a script: whoever runs it sees the log.
  }
}
