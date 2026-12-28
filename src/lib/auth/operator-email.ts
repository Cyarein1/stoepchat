type User = { email?: string; email_confirmed_at?: string | null } | null;

/** The person who runs the app. Without the setting, nobody is. */
export function isOperatorEmail(user: User, operatorEmail: string | undefined): boolean {
  if (!operatorEmail || !user?.email || !user.email_confirmed_at) return false;
  return user.email.toLowerCase() === operatorEmail.toLowerCase();
}
