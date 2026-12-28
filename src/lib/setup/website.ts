import { OwnerError } from "@/lib/knowledge/owner-error";
import type { FetchPage } from "./fetch-page";
import { readHtml } from "./html";

export const MAX_PAGES = 8;
const MIN_CHARS = 40;

export type WebsitePage = { url: string; title: string; text: string };

/** The pages that usually hold the facts customers ask about, best first. */
const USEFUL = [
  /pric|rates|tariff|fees|cost|menu/, /contact|find-?us|location|directions/, /service|what-we-do|treatment/,
  /hours|times/, /faq|question/, /book|appointment/, /about/, /polic|terms|refund|return|deliver|shipping|payment/,
];
const NOT_PAGES = /\.(?:jpe?g|png|gif|webp|svg|pdf|docx?|xlsx?|zip|mp[34]|css|js|xml|ico)$/i;
const NOT_USEFUL = /\/(?:wp-|cart|checkout|login|account|tag|category|author|feed|blog|news)/i;

/** Reads the home page, then the most useful pages it links to on the same site. */
export async function readWebsite(address: URL, fetchPage: FetchPage): Promise<WebsitePage[]> {
  let home;
  try {
    home = await fetchPage(address);
  } catch (error) {
    // Says why without the address, which could be private.
    console.warn("read_website_failed", (error as { code?: string }).code ?? (error as Error).message);
    throw new OwnerError("We couldn't open that website. Please check the address, or add a file or photo instead.");
  }

  const first = readHtml(home.html);
  const others = await Promise.allSettled(
    chooseLinks(home.url, first.links).map(async (url) => {
      const page = await fetchPage(url);
      if (!isSameSite(page.url, home.url)) throw new Error("left the website");
      return { url: page.url.href, ...readHtml(page.html) };
    }),
  );
  const pages = [
    { url: home.url.href, title: "Home page", text: first.text },
    ...others.flatMap((page) =>
      page.status === "fulfilled" ? { ...page.value, title: pageName(page.value) } : [],
    ),
  ].filter(({ text }) => text.length >= MIN_CHARS);

  if (pages.length === 0) {
    throw new OwnerError("We opened that website but found no text we can read. Please add screenshots of it instead.");
  }
  return withoutRepeats(pages);
}

export function chooseLinks(home: URL, links: string[]): URL[] {
  const found = new Map<string, { url: URL; rank: number }>();
  for (const link of links) {
    const url = URL.parse(link, home);
    if (!url || !isSameSite(url, home)) continue;
    url.hash = "";
    url.search = "";
    const key = url.pathname.replace(/\/$/, "");
    if (!key || key === home.pathname.replace(/\/$/, "") || found.has(key)) continue;
    if (NOT_PAGES.test(key) || NOT_USEFUL.test(`${key}/`)) continue;
    const rank = USEFUL.findIndex((pattern) => pattern.test(key.toLowerCase()));
    found.set(key, { url, rank: rank === -1 ? USEFUL.length : rank });
  }
  return [...found.values()]
    .sort((a, b) => a.rank - b.rank)
    .slice(0, MAX_PAGES - 1)
    .map(({ url }) => url);
}

/** example.co.za and www.example.co.za count as the same site. */
function isSameSite(a: URL, b: URL): boolean {
  const name = (url: URL) => url.host.replace(/^www\./, "");
  return name(a) === name(b) && /^https?:$/.test(a.protocol);
}

/** "Contact us | Blue Crane Auto" -> "Contact us". */
function pageName({ title, url }: { title: string; url: string }): string {
  const name = title.split(/ [|–—·-] /)[0].trim();
  return (name || new URL(url).pathname).slice(0, 80);
}

/** Menus and footers are on every page. Keeping them once saves time and money. */
function withoutRepeats(pages: WebsitePage[]): WebsitePage[] {
  const seen = new Set<string>();
  return pages
    .map((page) => {
      const lines = page.text.split("\n").filter((line) => !seen.has(line));
      // Short lines, such as "R450", may repeat with a different meaning.
      for (const line of lines) if (line.length > 25) seen.add(line);
      return { ...page, text: lines.join("\n") };
    })
    .filter(({ text }) => text.length >= MIN_CHARS);
}
