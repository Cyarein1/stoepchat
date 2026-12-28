import "server-only";
import { getOperatorEnv } from "@/lib/env/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

// Owners may not read this table, so these functions use the admin client. Call
// them only after requireOperator(), or without telling the visitor the result.

const invitations = () => createSupabaseAdminClient().from("invitations");

export async function isInvited(email: string): Promise<boolean> {
  // Whoever runs the app is always invited. Otherwise nobody could be the first.
  if (email === getOperatorEnv().OPERATOR_EMAIL?.toLowerCase()) {
    await addInvitation(email);
    return true;
  }
  const { data, error } = await invitations().select("email").eq("email", email).maybeSingle();
  if (error) throw new Error(`Could not check the invitation: ${error.code}`);
  return data !== null;
}

export async function listInvitations() {
  const { data, error } = await invitations().select("email, created_at").order("created_at", { ascending: false });
  if (error) throw new Error(`Could not load the invitations: ${error.code}`);
  return data;
}

export async function addInvitation(email: string): Promise<void> {
  const { error } = await invitations().upsert({ email }, { onConflict: "email", ignoreDuplicates: true });
  if (error) throw new Error(`Could not save the invitation: ${error.code}`);
}

export async function removeInvitation(email: string): Promise<void> {
  const { error } = await invitations().delete().eq("email", email);
  if (error) throw new Error(`Could not remove the invitation: ${error.code}`);
}
