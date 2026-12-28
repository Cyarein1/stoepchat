/** Who runs this app, as shown to everyone on the privacy page and in the terms. */
export type Operator = { name: string; email: string };

const NAME = "Siyabonga Mthethwa";

/**
 * The address is a setting and not in the code, because programs search public code
 * for addresses to send spam to. Without it nobody could ask about their information,
 * so publishing the app stops with a clear message.
 */
export function operatorDetails(email: string | undefined, isProduction: boolean): Operator {
  if (email) return { name: NAME, email };
  if (isProduction) throw new Error("Set OPERATOR_EMAIL: the privacy page has to say who people can contact.");
  return { name: NAME, email: "operator@example.test" };
}
