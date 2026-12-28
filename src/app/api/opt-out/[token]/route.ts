import { optOut } from "@/lib/reviews/opt-out";

/**
 * For the "Unsubscribe" button in Gmail and other mail apps, which sends a POST
 * without opening a page. There is no GET here: mail scanners open every link in
 * an email, and that must not opt anybody out.
 */
export async function POST(_request: Request, { params }: RouteContext<"/api/opt-out/[token]">) {
  const { token } = await params;
  return new Response(null, { status: (await optOut(token)) ? 200 : 404 });
}
