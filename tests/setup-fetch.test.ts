import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { gzipSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { fetchPage } from "@/lib/setup/fetch-page";

vi.mock("server-only", () => ({}));
// Any name ending in .test.co.za "resolves" to a private address, like a trick domain.
vi.mock("node:dns", () => ({
  lookup: (name: string, _: unknown, done: (error: Error | null, found: unknown) => void) =>
    done(null, name.startsWith("mixed") ? [{ address: "8.8.8.8", family: 4 }, { address: "10.0.0.5", family: 4 }]
      : [{ address: "127.0.0.1", family: 4 }]),
}));

let server: Server;
let base: string;
let wasHit = false;

beforeAll(async () => {
  vi.stubEnv("NODE_ENV", "development"); // Allows http://localhost, and nothing else private.
  const html = { "content-type": "text/html" };
  const pages: Record<string, () => [number, Record<string, string>, (string | Buffer)?]> = {
    "/": () => [200, html, "<p>hello</p>"],
    "/zipped": () => [200, { ...html, "content-encoding": "gzip" }, gzipSync("<p>small</p>")],
    "/bomb": () => [200, { ...html, "content-encoding": "gzip" }, gzipSync(Buffer.alloc(30_000_000))],
    "/old": () => [200, { "content-type": "text/html; charset=windows-1252" }, Buffer.from([0x63, 0x61, 0x66, 0xe9])],
    "/moved": () => [301, { location: "/" }],
    "/loop": () => [302, { location: "/loop" }],
    "/inside": () => [302, { location: `http://127.0.0.1:${(server.address() as AddressInfo).port}/secret` }],
    "/trick": () => [302, { location: "http://trick.test.co.za/" }],
    "/pdf": () => [200, { "content-type": "application/pdf" }, "%PDF"],
  };
  server = createServer((request, response) => {
    if (request.url === "/secret") wasHit = true;
    const [status, headers, body] = pages[request.url!]?.() ?? [404, html, "no"];
    response.writeHead(status, headers).end(body);
  });
  await new Promise<void>((resolve) => server.listen(0, "localhost", resolve));
  base = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  vi.unstubAllEnvs();
  server.close();
});

const get = (path: string) => fetchPage(new URL(path, base));

describe("fetchPage", () => {
  it("reads normal, moved, zipped and older pages", async () => {
    expect((await get("/")).html).toBe("<p>hello</p>");
    expect((await get("/moved")).url.pathname).toBe("/");
    expect((await get("/zipped")).html).toBe("<p>small</p>");
    expect((await get("/old")).html).toBe("café");
  });

  it("never follows a redirect to a private address", async () => {
    await expect(get("/inside")).rejects.toThrow("address not allowed");
    expect(wasHit).toBe(false);
  });

  it("refuses names that lead to a private address, even one of several", async () => {
    await expect(get("/trick")).rejects.toThrow("private address");
    await expect(fetchPage(new URL("http://mixed.test.co.za/"))).rejects.toThrow("private address");
  });

  it("gives up on endless redirects, huge pages, other files and missing pages", async () => {
    await expect(get("/loop")).rejects.toThrow("too many redirects");
    await expect(get("/bomb")).rejects.toThrow("page too large");
    await expect(get("/pdf")).rejects.toThrow("not a web page");
    await expect(get("/gone")).rejects.toThrow("not a web page (404)");
  });
});
