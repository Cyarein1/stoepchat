import { z } from "zod";

// Next.js only exposes variables starting with NEXT_PUBLIC_ to the browser.
// This file ends up in browser code. Server settings live in server-schema.ts.
export const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

/** Validates env vars. Errors name the bad variables but never print values. */
export function parseEnv<T extends z.ZodType>(
  schema: T,
  values: Record<string, string | undefined>,
): z.infer<T> {
  // An unfilled line in .env.local ("KEY=") arrives as "", so treat it as missing.
  const filled = Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== ""),
  );
  const result = schema.safeParse(filled);
  if (result.success) return result.data;

  const names = [...new Set(result.error.issues.map((issue) => issue.path.join(".")))];
  throw new Error(
    `Missing or invalid environment variables: ${names.join(", ")}. See .env.example.`,
  );
}
