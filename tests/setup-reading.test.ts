import { afterEach, describe, expect, it, vi } from "vitest";
import { OwnerError } from "@/lib/knowledge/owner-error";
import type { FetchPage } from "@/lib/setup/fetch-page";
import { readHtml } from "@/lib/setup/html";
import { isAllowedUrl, isPublicAddress, parseWebAddress } from "@/lib/setup/web-address";
import { chooseLinks, MAX_PAGES, readWebsite } from "@/lib/setup/website";

afterEach(() => vi.restoreAllMocks());

describe("website addresses", () => {
  it("accepts what owners type", () => {
    expect(parseWebAddress(" www.example.co.za ").href).toBe("https://www.example.co.za/");
    expect(parseWebAddress("http://example.co.za/shop#top").href).toBe("http://example.co.za/shop");
  });

  it.each([
    "localhost:3000", "http://127.0.0.1", "http://2130706433", "http://[::1]/", "http://169.254.169.254/latest",
    "https://example.co.za:8080", "https://user:pass@example.co.za", "file:///etc/passwd", "ftp://example.co.za", "salon", "",
  ])("refuses %s", (input) => expect(() => parseWebAddress(input)).toThrow(OwnerError));

  it.each(["facebook.com/mysalon", "https://www.instagram.com/x", "m.facebook.com/x", "tiktok.com/@x"])(
    "asks for a screenshot instead of reading %s",
    (input) => expect(() => parseWebAddress(input)).toThrow(/screenshot/),
  );

  it("does not mistake other sites for social media", () => {
    expect(parseWebAddress("relax.com").hostname).toBe("relax.com");
  });

  it("checks redirects and links with the same rules", () => {
    expect(isAllowedUrl(new URL("http://10.0.0.1/"))).toBe(false);
    expect(isAllowedUrl(new URL("http://localhost:4000/"))).toBe(false); // Only allowed in development.
  });
});

describe("isPublicAddress", () => {
  it.each(["8.8.8.8", "41.0.0.1", "2a00:1450:4009::1"])("%s is public", (ip) => expect(isPublicAddress(ip)).toBe(true));
  it.each([
    "0.0.0.0", "10.1.2.3", "100.64.0.1", "127.0.0.1", "169.254.169.254", "172.16.0.1", "172.31.255.255", "192.168.1.1",
    "224.0.0.1", "255.255.255.255", "::1", "::", "fc00::1", "fd12::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1",
    "64:ff9b::a00:1", "2002:7f00:1::", "2001:db8::1", "not an address",
  ])("%s is not public", (ip) => expect(isPublicAddress(ip)).toBe(false));
});

describe("readHtml", () => {
  it("keeps words, and drops code and hidden parts", () => {
    const page = readHtml(`<!doctype html><title>Prices &amp; rates | Salon</title><style>.a{}</style>
      <!-- old price R1 --><h1>Prices</h1><script>alert("<p>R2</p>")</script>
      <table><tr><td>Gents&nbsp;cut</td><td><b>R1</b>20</td></tr></table><p>5 < 6 &#8211; ok</p>`);
    expect(page.title).toBe("Prices & rates | Salon");
    expect(page.text).toBe("Prices\nGents cut R120\n5 < 6 – ok");
  });

  it("finds links, and numbers that are only in a link", () => {
    const page = readHtml(`<a class="x" href="/prices">Prices</a><a href='tel:+27125550142'>Call us</a><a href=/b>B</a>`);
    expect(page.links).toEqual(["/prices", "/b"]);
    expect(page.text).toContain("+27125550142");
    expect(readHtml(`<a href="tel:+27125550142">012 555 0142</a>`).text).toBe("012 555 0142");
  });

  it("keeps positions right after letters that change length in lower case", () => {
    expect(readHtml("İİİİ<SCRIPT>bad()</SCRIPT>good").text).toBe("İİİİ\ngood");
  });

  it("survives broken and hostile pages quickly", () => {
    const started = performance.now();
    for (const html of ["<", "<p", "<a href=\"", "<!--", "<script>", "&#0;&#99999999;", "<a ".repeat(200_000), "<".repeat(500_000), "\n ".repeat(300_000)]) {
      readHtml(html);
    }
    expect(performance.now() - started).toBeLessThan(3000);
  });
});

describe("readWebsite", () => {
  const home = new URL("https://example.co.za/");
  const words = "Some real words about this business that customers can read.";
  const site = (pages: Record<string, string>): FetchPage => async (url) => {
    const html = pages[url.pathname];
    if (html === undefined) throw new Error("404");
    return { url, html };
  };

  it("picks useful pages on the same site first, and not too many", () => {
    const links = [
      "/gallery", "/blog/post", "/price-list?x=1", "/price-list/", "https://www.example.co.za/contact", "https://other.co.za/prices",
      "/menu.pdf", "mailto:a@b.test", "javascript:alert(1)", "http://[bad", ...Array.from({ length: 30 }, (_, i) => `/page-${i}`),
    ];
    const chosen = chooseLinks(home, links);
    expect(chosen.slice(0, 2).map(String)).toEqual(["https://example.co.za/price-list", "https://www.example.co.za/contact"]);
    expect(chosen).toHaveLength(MAX_PAGES - 1);
    expect(chosen.map(String).join()).not.toMatch(/other|pdf|blog/);
  });

  it("reads the linked pages, skips broken ones and keeps a repeated footer once", async () => {
    const footer = "<p>Phone us on 012 555 0142 any day</p>";
    const pages = await readWebsite(home, site({
      "/": `<p>${words}</p><a href="/prices">P</a><a href="/gone">G</a>${footer}`,
      "/prices": `<title>Prices | Us</title><p>Cut R120, colour R450, and a wash is R80</p>${footer}`,
    }));
    expect(pages.map(({ title }) => title)).toEqual(["Home page", "Prices"]);
    expect(pages.map(({ text }) => text).join().match(/012 555/g)).toHaveLength(1);
  });

  it("ignores a page that sends us to another website", async () => {
    const pages = await readWebsite(home, async (url) =>
      url.pathname === "/" ? { url, html: `<p>${words}</p><a href="/prices">P</a>` }
        : { url: new URL("https://other.co.za/"), html: `<p>Other: ${words}</p>` });
    expect(pages).toHaveLength(1);
  });

  it("explains a closed or empty website in plain words", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(readWebsite(home, site({}))).rejects.toThrow(/couldn't open/);
    await expect(readWebsite(home, site({ "/": "<div id=root></div>" }))).rejects.toThrow(/screenshots/);
  });
});
