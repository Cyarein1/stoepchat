/**
 * Turns a web page into plain text, one line per block, and lists its links.
 *
 * Only text comes out, and React shows it as text, so nothing on the page can
 * run. It reads the page once from start to end: broken or hostile HTML gives
 * poor text, never a slow server.
 */
export type ReadPage = { title: string; text: string; links: string[] };

/** Everything inside these is code or decoration. */
const SKIPPED = new Set(["script", "style", "noscript", "template", "svg", "iframe", "textarea", "select"]);
const INLINE = new Set([
  "a", "abbr", "b", "big", "bdi", "code", "em", "font", "i", "img", "label", "mark", "s", "small",
  "span", "strong", "sub", "sup", "time", "u", "wbr",
]);

export function readHtml(html: string): ReadPage {
  // Only A to Z: a full toLowerCase() can change the length and shift positions.
  const lower = html.replace(/[A-Z]/g, (letter) => letter.toLowerCase());
  const links: string[] = [];
  let title = "";
  let text = "";
  let position = 0;

  while (position < html.length) {
    const open = html.indexOf("<", position);
    if (open === -1) {
      text += html.slice(position);
      break;
    }
    text += html.slice(position, open);

    if (html.startsWith("<!--", open)) {
      const end = html.indexOf("-->", open + 4);
      if (end === -1) break;
      position = end + 3;
      continue;
    }
    const name = /^<\/?([a-z][a-z0-9]*)/.exec(lower.slice(open, open + 30))?.[1];
    if (!name) {
      if (html[open + 1] === "!") { // <!doctype>
        const end = html.indexOf(">", open);
        if (end === -1) break;
        position = end + 1;
      } else {
        text += "<"; // An ordinary "less than".
        position = open + 1;
      }
      continue;
    }

    const end = findTagEnd(html, open);
    if (end === -1) break;
    const tag = html.slice(open, end + 1);
    const isOpening = html[open + 1] !== "/";
    position = end + 1;

    if (isOpening && (SKIPPED.has(name) || name === "title")) {
      const close = lower.indexOf(`</${name}`, position);
      if (close === -1) break;
      if (name === "title" && !title) title = tidy(decodeEntities(html.slice(position, close)));
      position = close; // The closing tag itself is read next.
      continue;
    }
    if (isOpening && name === "a") {
      const href = readHref(tag);
      // "Call us" often hides the number in the link.
      const contact = /^(?:tel|mailto):([^?]+)/i.exec(href)?.[1];
      if (contact) {
        const label = readLabel(html, lower, position);
        const isShown = contact.includes("@") ? label.includes(contact) : digits(label).endsWith(digits(contact).slice(-9));
        if (!isShown) text += ` ${contact} `;
      }
      else if (href) links.push(href);
    }
    if (name === "td" || name === "th") text += " ";
    else if (!INLINE.has(name)) text += "\n";
  }
  return { title, text: tidy(decodeEntities(text)), links };
}

/** The ">" that ends a tag, ignoring any inside quotes. */
function findTagEnd(html: string, start: number): number {
  let quote = "";
  for (let index = start; index < html.length; index++) {
    const character = html[index];
    if (quote) {
      if (character === quote) quote = "";
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === ">") {
      return index;
    }
  }
  return -1;
}

/** The words inside a link, to see whether they already show the number. */
function readLabel(html: string, lower: string, start: number): string {
  const end = lower.indexOf("</a", start);
  return end === -1 || end - start > 300 ? "" : html.slice(start, end);
}

const digits = (text: string) => text.replace(/\D/g, "");

function readHref(tag: string): string {
  const match = /\shref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);
  return decodeEntities(match?.[1] ?? match?.[2] ?? match?.[3] ?? "").trim();
}

const entities: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", hellip: "…", bull: "•", middot: "·",
  eacute: "é", euml: "ë", ecirc: "ê", egrave: "è", deg: "°", frac12: "½", times: "×", pound: "£",
};

function decodeEntities(text: string): string {
  return text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z\d]{2,10}));/gi, (whole, decimal, hex, name) => {
    if (name) return entities[name] ?? entities[name.toLowerCase()] ?? whole;
    const code = decimal ? Number(decimal) : parseInt(hex, 16);
    // Code 0 is refused by Postgres, and past the end String.fromCodePoint throws.
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });
}

function tidy(text: string): string {
  return text
    .replaceAll("\u0000", "")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n[ \n]*/g, "\n")
    .trim();
}
