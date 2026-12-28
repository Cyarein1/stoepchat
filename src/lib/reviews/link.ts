/**
 * Accepts only links to a business's page on Google. The link goes into emails
 * to customers, so any other address could be used for scams.
 * Returns the tidied link, or null.
 */
export function parseReviewLink(input: string | null): string | null {
  const text = input?.trim();
  if (!text) return null;
  let url: URL;
  try {
    url = new URL(/^[a-z]+:/i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  const { hostname, pathname } = url;

  // The first is what "Ask for reviews" in Google Business Profile gives you.
  const isShortLink = ["g.page", "maps.app.goo.gl", "share.google"].includes(hostname) && pathname.length > 1;
  const isWriteReview = hostname === "search.google.com" && pathname === "/local/writereview";
  // Paths are checked because google.com/url sends visitors on to any website.
  const isMaps = /^(www\.|maps\.)?google\.(com|co\.za)$/.test(hostname) && /^\/maps(\/|$)/.test(pathname);
  return isShortLink || isWriteReview || isMaps ? url.toString() : null;
}
