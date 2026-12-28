import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { RETURN_TO_COOKIE, returnToOptions } from "@/lib/auth/return-to";
import { getPublicEnv } from "@/lib/env/public";

/**
 * Keeps the owner signed in. Sessions expire hourly, and server components
 * cannot write the refreshed cookies, so it happens here before the page runs.
 */
export async function proxy(request: NextRequest) {
  const env = getPublicEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet, headers) => {
          // Pass new cookies both to this request's page and to the browser.
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          // Stops a CDN from caching a response that contains someone's session.
          for (const [name, value] of Object.entries(headers)) {
            response.headers.set(name, value);
          }
        },
      },
    },
  );
  const { data } = await supabase.auth.getClaims();

  // Customers have no account. The proxy only runs here so that an owner trying
  // their own chat before go-live stays signed in.
  if (request.nextUrl.pathname.startsWith("/chat/")) return response;

  const isLoginPage = request.nextUrl.pathname === "/login";
  if (!data && !isLoginPage) {
    const toLogin = NextResponse.redirect(new URL("/login", request.url));
    toLogin.cookies.set(RETURN_TO_COOKIE, request.nextUrl.pathname, returnToOptions);
    return toLogin;
  }
  if (data && isLoginPage) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }
  return response;
}

export const config = { matcher: ["/login", "/onboarding", "/agree", "/delete-account", "/dashboard/:path*", "/chat/:path*"] };
