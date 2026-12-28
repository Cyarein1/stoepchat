import { after } from "next/server";
import { logError } from "@/lib/alerts/log-error";
import { getWhatsAppEnv } from "@/lib/env/server";
import { readWebhook } from "@/lib/whatsapp/payload";
import { answerCustomer, PAUSE } from "@/lib/whatsapp/receive";
import { isSame, isSignedByMeta } from "@/lib/whatsapp/signature";
import { saveEvents } from "@/lib/whatsapp/store";

export const maxDuration = 60;

/** Meta calls this once, when we enter our address in its settings. */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const isMeta = query.get("hub.mode") === "subscribe" &&
    isSame(query.get("hub.verify_token") ?? "", getWhatsAppEnv().WHATSAPP_VERIFY_TOKEN);
  if (!isMeta) return new Response("Not allowed", { status: 403 });
  return new Response(query.get("hub.challenge") ?? "", { headers: { "Content-Type": "text/plain" } });
}

/** Meta calls this for every message, and when one could not be delivered. */
export async function POST(request: Request) {
  // The signature is over the exact text, so read it before parsing.
  const rawBody = await request.text();
  if (!isSignedByMeta(rawBody, request.headers.get("x-hub-signature-256"), getWhatsAppEnv().WHATSAPP_APP_SECRET)) {
    return new Response("Not allowed", { status: 401 });
  }

  try {
    const waiting = await saveEvents(readWebhook(JSON.parse(rawBody)));
    // Meta wants a quick "got it". If this server stops before the answer is
    // out, the scheduled job finds the messages in the inbox.
    if (waiting.length > 0) {
      after(async () => {
        await new Promise((resolve) => setTimeout(resolve, PAUSE));
        await Promise.all(waiting.map(answerCustomer));
      });
    }
    return new Response("OK");
  } catch (error) {
    // Not saved, so ask Meta to send it again later.
    logError("whatsapp_webhook_failed", { message: (error as Error).message });
    return new Response("Please try again", { status: 500 });
  }
}
