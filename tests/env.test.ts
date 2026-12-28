import { describe, expect, it } from "vitest";
import { parseEnv, publicEnvSchema } from "@/lib/env/schema";
import { openAiEnvSchema, supabaseAdminEnvSchema } from "@/lib/env/server-schema";

const openAi = { OPENAI_API_KEY: "key", OPENAI_CHAT_MODEL: "some-model" };
const supabase = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
  SUPABASE_SERVICE_ROLE_KEY: "service",
};

describe("parseEnv", () => {
  it("applies defaults, also when a line in .env.local is left blank", () => {
    const expected = {
      OPENAI_EMBEDDING_MODEL: "text-embedding-3-small",
      BOT_MIN_SIMILARITY: 0.2,
    };
    expect(parseEnv(openAiEnvSchema, openAi)).toMatchObject(expected);
    expect(
      parseEnv(openAiEnvSchema, {
        ...openAi,
        OPENAI_EMBEDDING_MODEL: "",
        BOT_MIN_SIMILARITY: "",
      }),
    ).toMatchObject(expected);
  });

  it("rejects a blank secret", () => {
    expect(() => parseEnv(openAiEnvSchema, { ...openAi, OPENAI_API_KEY: "" })).toThrow(
      /OPENAI_API_KEY/,
    );
  });

  it("names the bad variable without leaking its value", () => {
    const parse = () =>
      parseEnv(supabaseAdminEnvSchema, {
        ...supabase,
        NEXT_PUBLIC_SUPABASE_URL: "secret-value",
      });
    expect(parse).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
    expect(parse).not.toThrow(/secret-value/);
  });

  it("never lets a server secret into the public settings", () => {
    expect(Object.keys(parseEnv(publicEnvSchema, supabase)).sort()).toEqual([
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      "NEXT_PUBLIC_SUPABASE_URL",
    ]);
  });
});
