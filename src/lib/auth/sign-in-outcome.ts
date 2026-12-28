type SignInError = { code?: string; message?: string } | null;

/**
 * What the screen may say after asking Supabase for a sign-in link.
 *
 * "sent" also covers two refusals, because the difference would tell a visitor
 * whether an address has an account:
 * - no account and no invitation
 * - a real account that got a link less than a minute ago, so it is on its way
 */
export function signInOutcome(error: SignInError): "sent" | "failed" {
  if (!error || error.code === "otp_disabled") return "sent";
  const isTooSoon = error.code === "over_email_send_rate_limit" && /after \d+ seconds?/.test(error.message ?? "");
  // The same code without a waiting time means the whole app sent too many emails.
  return isTooSoon ? "sent" : "failed";
}
