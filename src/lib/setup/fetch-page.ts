import "server-only";
import { lookup, type LookupAddress } from "node:dns";
import http, { type IncomingMessage } from "node:http";
import https from "node:https";
import type { LookupFunction } from "node:net";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";
import { isAllowedUrl, isLocalTestSite, isPublicAddress } from "./web-address";

const MAX_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 4;

export type Page = { url: URL; html: string };
export type FetchPage = (url: URL) => Promise<Page>;

/** Downloads one web page. Throws when it is not a normal, public page. */
export const fetchPage: FetchPage = async (start) => {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isAllowedUrl(url)) throw new Error("address not allowed");
    const response = await request(url, signal);
    const status = response.statusCode ?? 0;

    if (status >= 300 && status < 400 && response.headers.location) {
      response.destroy();
      url = new URL(response.headers.location, url); // Checked at the top of the loop.
      continue;
    }
    const type = response.headers["content-type"] ?? "";
    if (status !== 200 || !/text\/html|application\/xhtml/i.test(type)) {
      response.destroy();
      throw new Error(`not a web page (${status})`);
    }
    return { url, html: decode(await readBody(response), type) };
  }
  throw new Error("too many redirects");
};

function request(url: URL, signal: AbortSignal): Promise<IncomingMessage> {
  const { get } = url.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    get(url, {
      signal,
      lookup: isLocalTestSite(url) ? undefined : publicLookup,
      headers: {
        "User-Agent": "StoepChatSetup/1.0 (reads a business's own website once, at the owner's request)",
        Accept: "text/html",
        "Accept-Encoding": "gzip, deflate, br",
      },
    }, resolve).on("error", reject);
  });
}

/**
 * Finds the server's address and refuses private ones. The connection uses
 * exactly the address checked here. Checking first and connecting later would
 * let a trick domain give a different answer the second time.
 */
const publicLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (error, found) => {
    const addresses = found as LookupAddress[] | undefined;
    if (error || !addresses?.length) return callback(error ?? new Error("not found"), "", 0);
    if (!addresses.every(({ address }) => isPublicAddress(address))) {
      return callback(new Error("private address"), "", 0);
    }
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
};

/** Counts bytes after unpacking, so a tiny file cannot unpack into a huge one. */
async function readBody(response: IncomingMessage): Promise<Buffer> {
  const unpack = {
    gzip: createGunzip, "x-gzip": createGunzip, deflate: createInflate, br: createBrotliDecompress,
  }[response.headers["content-encoding"]?.toLowerCase() ?? ""];
  const stream = unpack ? response.pipe(unpack()) : response;
  // An error on the connection does not travel through pipe() by itself.
  if (stream !== response) response.on("error", (error) => stream.destroy(error));

  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of stream) {
    size += part.length;
    if (size > MAX_BYTES) {
      response.destroy();
      throw new Error("page too large");
    }
    parts.push(part);
  }
  return Buffer.concat(parts);
}

function decode(body: Buffer, contentType: string): string {
  const label =
    /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ??
    /<meta[^>]{0,200}charset=["']?([\w-]+)/i.exec(body.toString("latin1", 0, 2048))?.[1] ??
    "utf-8";
  try {
    return new TextDecoder(label).decode(body);
  } catch {
    return new TextDecoder().decode(body); // An unknown label.
  }
}
