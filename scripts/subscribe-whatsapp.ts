/**
 * Tells Meta to pass on the messages of one WhatsApp account to our app. Without
 * it the webhook's own test works, but real messages never arrive. Run with
 *   npm run whatsapp:subscribe -- <messaging account id>
 * It asks for the access token, so that the token is never in a file, on the
 * screen or in the list of earlier commands.
 */
import { z } from "zod";

const accountId = process.argv[2];
if (!/^\d{5,30}$/.test(accountId ?? "")) {
  throw new Error("Use: npm run whatsapp:subscribe -- <messaging account id>");
}
const address = `${process.env.WHATSAPP_API_URL ?? "https://graph.facebook.com/v27.0"}/${accountId}/subscribed_apps`;

const answerSchema = z.object({
  data: z.array(z.object({ whatsapp_business_api_data: z.object({ name: z.string() }) })).optional(),
  error: z.object({ code: z.number(), error_subcode: z.number().optional(), message: z.string() }).optional(),
});

try {
  const token = await askForToken();
  const before = await askMeta("GET", token);
  console.log(`Connected before: ${before.join(", ") || "no app"}`);
  await askMeta("POST", token);
  const after = await askMeta("GET", token);
  if (after.length === 0) throw new Error("Meta accepted the request, but no app is connected.");
  console.log(`Connected now: ${after.join(", ")}`);
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}

/** Returns the names of the connected apps. */
async function askMeta(method: "GET" | "POST", token: string): Promise<string[]> {
  const response = await fetch(address, { method, headers: { Authorization: `Bearer ${token}` } });
  const { data = [], error } = answerSchema.parse(await response.json());
  // Meta's own text for 190 can repeat the token, so it is never shown.
  if (error?.code === 190) {
    throw new Error(error.error_subcode === 463
      ? "This token has expired. Generate a new one on Meta's page and try again."
      : "Meta doesn't recognise this token. Copy it again with the copy button, or generate a new one.");
  }
  if (error) throw new Error(`Meta said no (${error.code}): ${error.message}`);
  if (!response.ok) throw new Error(`Meta answered with status ${response.status}.`);
  return data.map((app) => app.whatsapp_business_api_data.name);
}

/** Reads one line and shows only how long it is. Ctrl+C stops. */
async function askForToken(): Promise<string> {
  const { stdin, stdout } = process;
  stdout.write("Paste the access token once, then press Enter.\nThe token stays hidden. Characters received: 0");
  stdin.setRawMode?.(true);
  stdin.setEncoding("utf8");
  let typed = "";
  for await (const text of stdin) {
    for (const key of text) {
      if (key === "\b" || key === "\u007f") typed = ""; // Backspace: start again.
      else typed += key;
    }
    stdout.write(`\r\u001b[KThe token stays hidden. Characters received: ${typed.trim().length}`);
    if (/[\r\n\u0003]/.test(typed.trimStart())) break;
  }
  stdin.setRawMode?.(false);
  console.log();
  if (typed.includes("\u0003")) throw new Error("Stopped. Nothing was changed.");
  const token = withoutRepeats(typed.trim());
  // Anything else would be a wrong copy, such as a whole line of the page.
  if (!/^[\w-]{16,}$/.test(token)) throw new Error("That doesn't look like an access token. Nothing was changed.");
  return token;
}

/** Pasting looks as if nothing happened, so people paste again: "abcabc" becomes "abc". */
function withoutRepeats(text: string): string {
  // A text that repeats itself is found again inside its own double.
  return text.slice(0, (text + text).indexOf(text, 1));
}
