import { logError } from "@/lib/alerts/log-error";
import { findChatBusiness, loadChat } from "@/lib/chat/store";
import { isWithinLimit, visitorKey } from "@/lib/rate-limit";
import { historyRequestSchema } from "@/lib/validation/chat";

/**
 * The customer's own chat, after a refresh or while they wait for the team. A
 * POST, because the token is the key to the chat and addresses end up in logs.
 */
export async function POST(request: Request) {
  const body = historyRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail(400, "We couldn't find this chat.");
  const { slug, token } = body.data;

  try {
    const business = await findChatBusiness(slug);
    if (!business) return fail(404, "This chat isn't available.");
    if (!(await isWithinLimit("chatRefresh", visitorKey(request, business.id)))) {
      return fail(429, "Too many tries. Please wait a minute.");
    }
    const history = await loadChat(business.id, token);
    return history ? Response.json(history) : fail(404, "We couldn't find this chat.");
  } catch (error) {
    logError("load_chat_failed", { message: (error as Error).message });
    return fail(500, "Something went wrong. Please try again.");
  }
}

function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}
