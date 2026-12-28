"use client";

import { Camera, FileText, Globe, Keyboard, X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { Notice } from "@/components/notice";
import { card, cardList } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/components/use-action";
import { contentTypes, getFileType } from "@/lib/knowledge/files";
import { toJpeg } from "@/lib/setup/photo";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { addText, addWebsite, beginReading, removeSource, showSources, startFile } from "./actions";

type Source = { id: string; kind: string; title: string };
const icons = { website: Globe, photo: Camera, text: Keyboard, file: FileText, document: FileText };

export function Collect({ sources, isFirst }: { sources: Source[]; isFirst: boolean }) {
  const { run, isPending, error } = useAction();
  return (
    <>
      <div className="space-y-4">
        <Website />
        <Files />
        <TypedText />
      </div>

      {sources.length > 0 && (
        <section aria-labelledby="added" className="space-y-3">
          <h2 id="added" className="text-xl font-semibold">Added so far</h2>
          <ul className={cardList}>
            {sources.map((source) => <SourceRow key={source.id} source={source} />)}
          </ul>
        </section>
      )}

      <div className="space-y-3">
        {error && <Notice tone="error">{error}</Notice>}
        {sources.length > 0 ? (
          <Button className="w-full" disabled={isPending} onClick={() => run(beginReading)}>
            {isPending ? "One moment..." : "That's everything, read it"}
          </Button>
        ) : isFirst && (
          <Button variant="outline" className="w-full" disabled={isPending} onClick={() => run(beginReading)}>
            {isPending ? "One moment..." : "I have nothing yet, just ask me"}
          </Button>
        )}
        <p className="text-sm text-pretty text-muted-foreground">
          An AI service (OpenAI) reads what you add. Please leave out private information about customers. We delete
          files and photos once we&apos;ve read them.
        </p>
      </div>
    </>
  );
}

function Option({ icon: Icon, title, children }: { icon: typeof Globe; title: string; children: ReactNode }) {
  return (
    <section className={`${card} space-y-4 p-4 sm:p-6`}>
      <h2 className="flex items-center gap-3 text-lg font-semibold">
        <Icon aria-hidden className="size-6 text-primary" /> {title}
      </h2>
      {children}
    </section>
  );
}

function Website() {
  const { run, isPending, error } = useAction();
  const [address, setAddress] = useState("");
  const [isMine, setIsMine] = useState(false);

  return (
    <Option icon={Globe} title="Your website">
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          run(() => addWebsite({ address, isMine }), () => setAddress(""));
        }}
      >
        <Label htmlFor="address" className="sr-only">Website address</Label>
        <Input id="address" inputMode="url" autoCapitalize="none" autoComplete="url" placeholder="www.yourbusiness.co.za"
          required maxLength={300} value={address} onChange={(event) => setAddress(event.target.value)} />
        <label className="flex min-h-10 items-center gap-3">
          <input type="checkbox" className="size-5 shrink-0 accent-primary" required checked={isMine}
            onChange={(event) => setIsMine(event.target.checked)} />
          This is my business&apos;s website
        </label>
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" variant="secondary" disabled={isPending}>{isPending ? "Adding..." : "Add website"}</Button>
      </form>
    </Option>
  );
}

function Files() {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string>();
  const [problems, setProblems] = useState<string[]>([]);

  async function addAll(files: File[]) {
    const failed: string[] = [];
    for (const [index, file] of files.entries()) {
      setBusy(files.length > 1 ? `Adding ${index + 1} of ${files.length}...` : "Adding...");
      const problem = await upload(file).catch(() => "We lost the connection. Please try again.");
      if (problem) failed.push(`${file.name}: ${problem}`);
    }
    await showSources().catch(() => undefined);
    setProblems(failed);
    setBusy(undefined);
  }

  return (
    <Option icon={Camera} title="Photos and files">
      <p className="text-pretty text-muted-foreground">
        A price list, a menu, a flyer, or screenshots of your Facebook, Instagram or Google page. PDF, Word and text files work too.
      </p>
      <input ref={input} type="file" multiple aria-label="Choose photos or files" className="hidden"
        accept="image/*,.pdf,.docx,.txt"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = ""; // Lets the owner pick the same file again.
          if (files.length > 0) void addAll(files);
        }} />
      {problems.length > 0 && (
        <Notice tone="error">{problems.map((problem) => <p key={problem} className="break-words">{problem}</p>)}</Notice>
      )}
      <Button variant="secondary" disabled={busy !== undefined} onClick={() => input.current?.click()}>
        {busy ?? "Choose photos or files"}
      </Button>
    </Option>
  );
}

/** Straight from the browser to private storage. Returns what went wrong, if anything. */
async function upload(chosen: File): Promise<string | undefined> {
  let file = chosen;
  if (!getFileType(chosen.name)) {
    if (!chosen.type.startsWith("image/")) return "Please choose a photo, PDF, Word (.docx) or text file.";
    try {
      file = await toJpeg(chosen);
    } catch {
      return "We can't open this photo. Please take a screenshot of it and add that.";
    }
  }
  const started = await startFile({ name: file.name, size: file.size });
  if ("error" in started) return started.error;

  const type = getFileType(file.name);
  const { error } = await createSupabaseBrowserClient().storage.from("documents")
    .upload(started.path, file, { contentType: type ? contentTypes[type] : "image/jpeg" });
  if (!error) return undefined;
  await removeSource(started.sourceId);
  return "The upload didn't work. Please try again.";
}

function TypedText() {
  const { run, isPending, error } = useAction();
  const [text, setText] = useState("");
  return (
    <Option icon={Keyboard} title="Type or paste">
      <form className="space-y-3" onSubmit={(event) => {
        event.preventDefault();
        run(() => addText(text), () => setText(""));
      }}>
        <Label htmlFor="text" className="sr-only">Information about your business</Label>
        <Textarea id="text" required maxLength={20_000} value={text} onChange={(event) => setText(event.target.value)}
          placeholder="Anything about your business, in your own words. A WhatsApp message with your prices is fine." />
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" variant="secondary" disabled={isPending}>{isPending ? "Adding..." : "Add text"}</Button>
      </form>
    </Option>
  );
}

function SourceRow({ source }: { source: Source }) {
  const { run, isPending, error } = useAction();
  const Icon = icons[source.kind as keyof typeof icons] ?? FileText;
  return (
    <li className="flex min-h-14 items-center gap-3 py-1 pr-1 pl-4">
      <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1 break-words">
        {source.title}
        {error && <span role="alert" className="block text-sm text-destructive">{error}</span>}
      </span>
      <Button size="icon" variant="ghost" aria-label={`Remove ${source.title}`} disabled={isPending}
        onClick={() => run(() => removeSource(source.id))}>
        <X aria-hidden />
      </Button>
    </li>
  );
}
