import { BlockList, isIP } from "node:net";
import { OwnerError } from "@/lib/knowledge/owner-error";

/**
 * Our server opens addresses that owners type. Without these checks someone
 * could make it open private addresses, such as a cloud provider's internal
 * pages (a "server-side request forgery" attack).
 */

/** Sites whose rules forbid reading by software. */
const SOCIAL_SITES =
  /(^|\.)(facebook|fb|instagram|tiktok|linkedin|x|twitter|threads|youtube|whatsapp|wa|pinterest)\.(com|me|net)$/;

export function parseWebAddress(input: string): URL {
  const typed = input.trim();
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`);
  } catch {
    throw new OwnerError("Please check the website address, for example www.yourbusiness.co.za.");
  }

  if (SOCIAL_SITES.test(url.hostname)) {
    throw new OwnerError("We're not allowed to read social media pages. Take a screenshot of your page and add it as a photo instead.");
  }
  if (!isAllowedUrl(url)) {
    throw new OwnerError("Please check the website address, for example www.yourbusiness.co.za.");
  }
  url.hash = "";
  return url;
}

/** Also used for every redirect and link, not only for what the owner typed. */
export function isAllowedUrl(url: URL): boolean {
  if (isLocalTestSite(url)) return true;
  return (
    (url.protocol === "https:" || url.protocol === "http:") &&
    url.port === "" && // Only the normal web ports.
    url.username === "" &&
    url.password === "" &&
    url.hostname.includes(".") &&
    // The lookup check below never runs for a plain IP address, so refuse those.
    isIP(url.hostname.replace(/^\[|\]$/g, "")) === 0
  );
}

/** Lets us test with a website on this computer. Never true once deployed. */
export function isLocalTestSite(url: URL): boolean {
  return process.env.NODE_ENV === "development" && url.hostname === "localhost";
}

const notPublic = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) {
  notPublic.addSubnet(network, prefix, "ipv4");
}
const publicIpv6 = new BlockList();
publicIpv6.addSubnet("2000::", 3, "ipv6");
// Inside 2000::/3, but these can carry a private IPv4 address or are not real.
const oddIpv6 = new BlockList();
oddIpv6.addSubnet("2001::", 23, "ipv6");
oddIpv6.addSubnet("2001:db8::", 32, "ipv6");
oddIpv6.addSubnet("2002::", 16, "ipv6");

export function isPublicAddress(address: string): boolean {
  switch (isIP(address)) {
    case 4: return !notPublic.check(address, "ipv4");
    case 6: return publicIpv6.check(address, "ipv6") && !oddIpv6.check(address, "ipv6");
    default: return false;
  }
}
