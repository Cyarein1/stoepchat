/**
 * A pretend Meta, to try WhatsApp on this computer without an account.
 * It listens where the app sends its replies, and sends the app signed messages
 * exactly as Meta would. Start the app, then in a second terminal:
 *   npm run whatsapp:pretend
 * Type as the customer. Type /photo to send one, or /new to be someone else.
 * To see what happens when replies don't arrive: /refuse 10 refuses them with
 * that code, /accept stops that, and /fail 131026 reports the last one as lost.
 */
import { createHmac, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { createInterface } from "node:readline";

const PHONE_NUMBER_ID = "100000000000001";
const settings = process.env;
const api = new URL(settings.WHATSAPP_API_URL ?? "");
if (api.hostname !== "127.0.0.1") throw new Error("Set WHATSAPP_API_URL=http://127.0.0.1:4010 in .env.local first.");

let customer = newCustomer();
let refuseWith: number | null = null;
let lastReply = "";
function newCustomer() {
  const digits = String(Math.floor(Math.random() * 1e7)).padStart(7, "0");
  return { phone: `2782${digits}`, id: `ZA.${digits}000`, name: "Sipho" };
}

createServer((request, response) => {
  let body = "";
  request.on("data", (part) => (body += part));
  request.on("end", () => {
    const message = JSON.parse(body);
    if (message.type === "text") console.log(`\n  Bot${refuseWith === null ? "" : ` (refused with ${refuseWith})`}: ${message.text.body.replaceAll("\n", "\n       ")}\n`);
    response.setHeader("Content-Type", "application/json");
    if (refuseWith !== null) {
      response.statusCode = 400;
      return response.end(JSON.stringify({ error: { code: refuseWith, message: "Refused" } }));
    }
    if (!message.status) lastReply = `wamid.${randomUUID()}`;
    response.end(JSON.stringify(message.status ? { success: true } : { messages: [{ id: lastReply }] }));
  });
}).listen(Number(api.port), api.hostname);

const send = (content: object) => deliver({
  contacts: [{ profile: { name: customer.name }, wa_id: customer.phone, user_id: customer.id }],
  messages: [{
    from: customer.phone, from_user_id: customer.id, id: `wamid.${randomUUID()}`,
    timestamp: String(Math.floor(Date.now() / 1000)), ...content,
  }],
});

const reportLost = (code: number) => deliver({
  statuses: [{ id: lastReply, status: "failed", recipient_id: customer.phone, errors: [{ code }] }],
});

async function deliver(value: object) {
  const body = JSON.stringify({
    object: "whatsapp_business_account",
    entry: [{ id: "1", changes: [{ field: "messages", value: {
      messaging_product: "whatsapp",
      metadata: { display_phone_number: "27115550100", phone_number_id: PHONE_NUMBER_ID },
      ...value,
    } }] }],
  });
  const signature = createHmac("sha256", settings.WHATSAPP_APP_SECRET ?? "").update(body).digest("hex");
  const response = await fetch(`${settings.APP_URL}/api/whatsapp`, {
    method: "POST", body, headers: { "Content-Type": "application/json", "X-Hub-Signature-256": `sha256=${signature}` },
  });
  if (!response.ok) console.error(`The app said ${response.status}.`);
}

console.log("Type a message as the customer:");
for await (const line of createInterface({ input: process.stdin })) {
  if (line === "/new") customer = newCustomer();
  else if (line === "/photo") await send({ type: "image", image: { id: "1", mime_type: "image/jpeg" } });
  else if (line.startsWith("/refuse")) refuseWith = Number(line.split(" ")[1] ?? 10);
  else if (line === "/accept") refuseWith = null;
  else if (line.startsWith("/fail")) await reportLost(Number(line.split(" ")[1] ?? 131026));
  else if (line.trim()) await send({ type: "text", text: { body: line } });
}
