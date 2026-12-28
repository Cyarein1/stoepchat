"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireBusiness } from "@/lib/auth/session";
import { getFileType, newFileSchema } from "@/lib/knowledge/files";
import { fail, OwnerError } from "@/lib/knowledge/owner-error";
import { isWithinLimit } from "@/lib/rate-limit";
import { answerSchema, answerSetupQuestion, weekSchema } from "@/lib/setup/answer-question";
import { changeFact, changeHours, removeFact, type Where } from "@/lib/setup/edit-facts";
import { publishFacts } from "@/lib/setup/publish";
import { topicIds } from "@/lib/setup/topics";
import { parseWebAddress } from "@/lib/setup/web-address";
import { check, startOver, startReading, workOnNext, type Progress } from "@/lib/setup/workflow";

const TOO_MANY = "That's a lot in one go. Please carry on with what you have, or add more later.";
const PHOTO_NAME = /\.jpg$/;

type Result = { error?: string };
type Owner = Awaited<ReturnType<typeof requireBusiness>>;

/** Every change here works the same way: check who it is, do it, show the new state. */
async function run(event: string, work: (owner: Owner) => Promise<void>): Promise<Result> {
  const owner = await requireBusiness();
  try {
    await work(owner);
    return {};
  } catch (error) {
    return fail(event, error);
  } finally {
    revalidatePath("/dashboard", "layout");
  }
}

async function addSource({ db, business }: Owner, source: { kind: string; title: string; url?: string; content?: string; storage_path?: string; status?: string }) {
  if (!(await isWithinLimit("setupSource", business.id))) throw new OwnerError(TOO_MANY);
  const row = { ...source, title: source.title.slice(0, 200), business_id: business.id };
  return check(await db.from("setup_sources").insert(row).select("id").single()).id;
}

const websiteSchema = z.object({
  address: z.string().trim().min(1, "Please type your website address.").max(300),
  isMine: z.literal(true, "Please confirm that this is your business's website."),
});

export async function addWebsite(input: unknown): Promise<Result> {
  return run("setup_add_website_failed", async (owner) => {
    const form = websiteSchema.safeParse(input);
    if (!form.success) throw new OwnerError(form.error.issues[0].message);
    const url = parseWebAddress(form.data.address);
    if (!(await isWithinLimit("setupWebsite", owner.business.id))) throw new OwnerError("Please wait an hour before adding another website.");
    await addSource(owner, { kind: "website", title: url.hostname, url: url.href });
  });
}

export async function addText(input: unknown): Promise<Result> {
  return run("setup_add_text_failed", async (owner) => {
    const text = z.string().trim().min(5).max(20_000).safeParse(input);
    if (!text.success) throw new OwnerError("Please type a little more, up to 20 000 characters.");
    await addSource(owner, { kind: "text", title: "What you typed", content: text.data.replaceAll("\u0000", ""), status: "read" });
  });
}

/** Says where the browser may put a file. The file itself never passes through here. */
export async function startFile(input: unknown): Promise<{ error: string } | { sourceId: string; path: string }> {
  const owner = await requireBusiness();
  const parsed = z.object({ size: newFileSchema.shape.size, name: z.string().trim().min(1).max(200, "That file name is too long.") }).safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name } = parsed.data;
  const isPhoto = PHOTO_NAME.test(name);
  const type = isPhoto ? "jpg" : getFileType(name);
  if (!type) return { error: "Please choose a photo, PDF, Word (.docx) or text file." };

  try {
    const path = `${owner.business.id}/${crypto.randomUUID()}.${type}`;
    return { path, sourceId: await addSource(owner, { kind: isPhoto ? "photo" : "file", title: name, storage_path: path }) };
  } catch (error) {
    return fail("setup_start_file_failed", error);
  }
}

export async function removeSource(sourceId: string): Promise<Result> {
  return run("setup_remove_source_failed", async ({ db, business }) => {
    const [removed] = check(await db.from("setup_sources").delete()
      .eq("business_id", business.id).eq("id", z.uuid().parse(sourceId)).select("storage_path"));
    if (removed?.storage_path) await db.storage.from("documents").remove([removed.storage_path]);
  });
}

/** Called when all files have arrived, so the page shows them. */
export async function showSources(): Promise<Result> {
  return run("setup_show_failed", async () => {});
}

export async function beginReading(): Promise<Result> {
  return run("setup_begin_failed", ({ db, business }) => startReading(db, business.id));
}

export async function continueReading(): Promise<Progress | { error: string }> {
  const { db, business } = await requireBusiness();
  if (business.setup_step !== "reading") return { step: business.setup_step as Progress["step"], sources: [] };
  try {
    return await workOnNext(db, business);
  } catch (error) {
    return fail("setup_reading_failed", error);
  }
}

export async function answerQuestion(questionId: string, input: unknown): Promise<Result> {
  return run("setup_answer_failed", async ({ db, business }) => {
    const answer = answerSchema.safeParse(input);
    if (!answer.success) throw new OwnerError("Please check your answer and try again.");
    await answerSetupQuestion(db, business.id, z.uuid().parse(questionId), answer.data);
  });
}

const whereSchema = z.enum(["check", "live"]);
const factSchema = z.object({
  id: z.uuid().optional(),
  topic: z.enum(topicIds).exclude(["hours"]),
  name: z.string().trim().min(1).max(200),
  value: z.string().trim().min(1).max(1000),
});

export async function saveFact(input: unknown, where: Where): Promise<Result> {
  return run("setup_save_fact_failed", async ({ db, business }) => {
    const fact = factSchema.safeParse(input);
    if (!fact.success) throw new OwnerError("Please fill in both boxes.");
    await changeFact(db, business.id, fact.data, whereSchema.parse(where));
  });
}

export async function deleteFact(input: unknown, where: Where): Promise<Result> {
  return run("setup_delete_fact_failed", async ({ db, business }) => {
    const fact = z.object({ id: z.uuid(), topic: z.enum(topicIds) }).parse(input);
    await removeFact(db, business.id, fact, whereSchema.parse(where));
  });
}

export async function saveHours(input: unknown, where: Where): Promise<Result> {
  return run("setup_save_hours_failed", async ({ db, business }) => {
    const week = weekSchema.safeParse(input);
    if (!week.success) throw new OwnerError("Please check the times.");
    await changeHours(db, business.id, week.data, whereSchema.parse(where));
  });
}

/** The owner's "Yes, this is right". Only now can customers get these answers. */
export async function approveFacts(): Promise<Result> {
  const result = await run("setup_approve_failed", async ({ db, business }) => {
    if (business.setup_step !== "check") throw new OwnerError("Please finish the questions first.");
    await publishFacts(db, business);
  });
  if (result.error) return result;
  redirect("/dashboard/test");
}

export async function restartSetup(): Promise<Result> {
  return run("setup_restart_failed", ({ db, business }) => startOver(db, business.id));
}
