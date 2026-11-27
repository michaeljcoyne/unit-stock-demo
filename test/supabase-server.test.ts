import { afterEach, describe, expect, it, vi } from "vitest";

// During a build's prerender, cookies() is where Next.js finds a page is dynamic and stops it.
// Stand in for that with a sentinel error.
const cookies = vi.fn();
vi.mock("next/headers", () => ({ cookies }));

const { createClient } = await import("@/lib/supabase/server");

afterEach(() => {
  vi.unstubAllEnvs();
  cookies.mockReset();
});

describe("createClient", () => {
  it("reads the cookies before the Supabase settings, so a build without them still prerenders", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    cookies.mockRejectedValue(new Error("DYNAMIC_USAGE"));

    await expect(createClient()).rejects.toThrow("DYNAMIC_USAGE");
  });

  it("still refuses to run at request time without the Supabase settings", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    cookies.mockResolvedValue({ getAll: () => [], set: () => undefined });

    await expect(createClient()).rejects.toThrow("Invalid Supabase environment");
  });
});
