import { describe, expect, it } from "vitest";
import { parseSupabaseEnv } from "@/lib/env";

describe("parseSupabaseEnv", () => {
  it("returns the settings when both are valid", () => {
    expect(
      parseSupabaseEnv({ url: "https://example.supabase.co", anonKey: "public-anon-key" }),
    ).toEqual({ url: "https://example.supabase.co", anonKey: "public-anon-key" });
  });

  it("names every missing setting in one error", () => {
    expect(() => parseSupabaseEnv({})).toThrow(
      /NEXT_PUBLIC_SUPABASE_URL must be a URL; NEXT_PUBLIC_SUPABASE_ANON_KEY is required/,
    );
  });

  it("rejects a URL that is not a URL", () => {
    expect(() => parseSupabaseEnv({ url: "not a url", anonKey: "k" })).toThrow(
      /NEXT_PUBLIC_SUPABASE_URL must be a URL/,
    );
  });

  it("rejects an empty anon key", () => {
    expect(() => parseSupabaseEnv({ url: "https://example.supabase.co", anonKey: "" })).toThrow(
      /NEXT_PUBLIC_SUPABASE_ANON_KEY is required/,
    );
  });
});
