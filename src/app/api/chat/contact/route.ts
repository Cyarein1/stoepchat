import { z } from "zod";
import { logError } from "@/lib/alerts/log-error";
import { findChatBusiness, saveContact } from "@/lib/chat/store";
import { emailKey, isWithinLimit, visitorKey } from "@/lib/rate-limit";
import { contactRequestSchema } from "@/lib/validation/chat";

/** The customer leaves a name and email so the team can reply. */
export async function POST(request: Request) {
  const body = contactRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    const { fieldErrors } = z.flattenError(body.error);
    return Response.json({ error: "Please check your details.", fieldErrors }, { status: 400 });
  }
  const { slug, token, name, email } = body.data;

  try {
    const business = await findChatBusiness(slug);
    if (!business) return fail(404, "This chat isn't available.");
    if (
      !(await isWithinLimit("visitor", visitorKey(request, business.id))) ||
      !(await isWithinLimit("contactEmail", emailKey(email)))
    ) {
      return fail(429, "Too many tries. Please try again later.");
    }
    if (!(await saveContact(business.id, token, { name, email }))) {
      return fail(404, "We couldn't find your question. Please ask it again.");
    }
    return Response.json({ saved: true });
  } catch (error) {
    logError("save_contact_failed", { message: (error as Error).message });
    return fail(500, "Something went wrong. Please try again.");
  }
}

function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}
