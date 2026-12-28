import "server-only";
import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { getPublicEnv } from "@/lib/env/public";
import type { Database } from "./database.types";

/**
 * For server components, server actions and route handlers. Reads the owner's
 * session from cookies, so RLS applies. This is the default choice on the server.
 */
export async function createSupabaseServerClient() {
  const env = getPublicEnv();
  const cookieStore = await cookies();
  // Supabase checks the clock to see if a session has expired. This tells
  // Next.js to run what follows on every request, never ahead of time.
  await io();

  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Server components cannot set cookies. The proxy added with
            // sign-in (Phase 1) refreshes the session instead.
          }
        },
      },
    },
  );
}
