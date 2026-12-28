/**
 * Gives a business its WhatsApp number. Owners cannot do this themselves yet:
 * that needs Meta's approval (phase 10). Run with
 *   npm run whatsapp:connect -- <business slug> <phone number id> "<number>"
 * Both values are in Meta's settings, under WhatsApp > API Setup.
 */
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const [slug, phoneNumberId, displayNumber] = process.argv.slice(2);
if (!slug || !/^\d{5,30}$/.test(phoneNumberId ?? "") || !displayNumber) {
  throw new Error('Use: npm run whatsapp:connect -- <business slug> <phone number id> "<number>"');
}

const db = createSupabaseAdminClient();
const { data: business, error } = await db.from("businesses").select("id, name").eq("slug", slug).maybeSingle();
if (error) throw new Error(`Could not look for the business: ${error.message}`);
if (!business) throw new Error(`There is no business called "${slug}".`);

const { error: saveError } = await db.from("whatsapp_accounts")
  .upsert({ business_id: business.id, phone_number_id: phoneNumberId, display_number: displayNumber });
// 23505: the number id is already in use.
if (saveError?.code === "23505") throw new Error("That number already belongs to another business.");
if (saveError) throw new Error(`Could not connect the number: ${saveError.message}`);
console.log(`${displayNumber} now answers for ${business.name}.`);
