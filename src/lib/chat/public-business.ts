/** The only facts about a business that customers' browsers receive. */
export type PublicBusiness = {
  name: string;
  phone: string | null;
  email: string | null;
  bot_greeting: string;
};

/**
 * Next.js sends everything a browser component is given, even fields it never
 * uses. So the full record, with its internal ids, must pass through here first.
 */
export function publicDetails({ name, phone, email, bot_greeting }: PublicBusiness): PublicBusiness {
  return { name, phone, email, bot_greeting };
}
