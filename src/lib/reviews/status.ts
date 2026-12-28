import { parseReviewLink } from "./link";
import { REQUEST_TOO_OLD } from "./workflow";

type CompletedJob = {
  request: { created_at: string; sent_at: string | null; reminder_sent_at: string | null } | null;
  hasOptedOut: boolean;
  googleReviewUrl: string | null;
};

/** What happened to the review request for a finished job, in the owner's words. */
export function describeReviewStatus(
  { request, hasOptedOut, googleReviewUrl }: CompletedJob,
  now = Date.now(),
): string {
  if (request?.reminder_sent_at) return "Request and reminder sent";
  if (request?.sent_at) return hasOptedOut ? "Request sent, then opted out" : "Request sent";
  if (hasOptedOut) return "Customer opted out";
  if (!request) return "No request: customer didn't agree";
  if (now - Date.parse(request.created_at) >= REQUEST_TOO_OLD) return "Not sent in time";
  return parseReviewLink(googleReviewUrl) ? "Sending soon" : "Waiting for your Google link";
}
