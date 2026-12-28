import type { Instrumentation } from "next";

/** Next.js calls this for errors that no code of ours caught, such as a page that crashed. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, { routePath, routeType }) => {
  // Next.js also builds this file for its small "edge" server, which we don't use
  // and which can't run our database code.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const digest = (error as { digest?: unknown } | null)?.digest;
    const { alertOperator } = await import("@/lib/alerts/alert-operator");
    // The pattern of the address, such as /opt-out/[token]. The address itself can hold a secret.
    await alertOperator("uncaught_error", { routePath: `${routePath} (${routeType})`, digest: String(digest ?? "") });
  }
};
