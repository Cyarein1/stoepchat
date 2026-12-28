"use server";

import { redirect } from "next/navigation";
import { logError } from "@/lib/alerts/log-error";
import { deleteAccount } from "@/lib/accounts/delete-account";
import { removeInvitation } from "@/lib/accounts/invitations";
import { requireOwner } from "@/lib/auth/session";
import { DOCUMENTS_BUCKET } from "@/lib/knowledge/documents";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { deleteAccountSchema } from "@/lib/validation/account";
import { parseForm, type FormState } from "@/lib/validation/form";

/** The account always comes from the session, never from the form. */
export async function deleteMyAccount(_previous: FormState, formData: FormData): Promise<FormState> {
  const { db, ownerId, email } = await requireOwner();
  const form = parseForm(deleteAccountSchema, formData);
  if ("state" in form) return form.state;

  const admin = createSupabaseAdminClient();
  const files = admin.storage.from(DOCUMENTS_BUCKET);
  try {
    await deleteAccount({
      async findBusinessIds() {
        const { data, error } = await admin.from("businesses").select("id").eq("owner_id", ownerId);
        if (error) throw new Error(`Could not find the business: ${error.code}`);
        return data.map(({ id }) => id);
      },
      async listFiles(businessId) {
        const { data, error } = await files.list(businessId, { limit: 100 });
        if (error) throw new Error(`Could not list the files: ${error.name}`);
        return data.map(({ name }) => `${businessId}/${name}`);
      },
      async removeFiles(paths) {
        const { error } = await files.remove(paths);
        if (error) throw new Error(`Could not remove the files: ${error.name}`);
      },
      removeInvitation: async () => void (email && (await removeInvitation(email.toLowerCase()))),
      async deleteUser() {
        const { error } = await admin.auth.admin.deleteUser(ownerId);
        if (error) throw new Error(`Could not delete the account: ${error.code}`);
      },
    });
  } catch (error) {
    logError("delete_account_failed", { message: (error as Error).message });
    return { error: "We couldn't delete everything. Please try again." };
  }
  console.info("account_deleted");
  // The account is gone, so this only clears the cookies in this browser.
  await db.auth.signOut({ scope: "local" });
  redirect("/login?deleted=yes");
}
