"use server";

import { revalidatePath } from "next/cache";
import { addInvitation, removeInvitation } from "@/lib/accounts/invitations";
import { requireOperator } from "@/lib/auth/session";
import { fail } from "@/lib/knowledge/owner-error";
import { invitationSchema } from "@/lib/validation/account";
import { parseForm, type FormState } from "@/lib/validation/form";

const PAGE = "/dashboard/invitations";

export async function invite(_previous: FormState, formData: FormData): Promise<FormState> {
  await requireOperator();
  const form = parseForm(invitationSchema, formData);
  if ("state" in form) return form.state;
  try {
    await addInvitation(form.data.email);
  } catch (error) {
    return fail("add_invitation_failed", error);
  }
  revalidatePath(PAGE);
  return { saved: true };
}

export async function withdrawInvitation(email: string): Promise<{ error?: string }> {
  await requireOperator();
  try {
    await removeInvitation(invitationSchema.parse({ email }).email);
  } catch (error) {
    return fail("remove_invitation_failed", error);
  }
  revalidatePath(PAGE);
  return {};
}
