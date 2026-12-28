import { parseEnv, publicEnvSchema } from "./schema";

/** Settings that are safe in the browser. */
export function getPublicEnv() {
  // Each name is written out in full because Next.js replaces these exact
  // expressions at build time; passing process.env as a whole would be empty.
  return parseEnv(publicEnvSchema, {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
}
