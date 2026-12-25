import { afterEach, describe, expect, it, vi } from "vitest";

// During a build's prerender, cookies() is where Next.js finds a page is dynamic and stops it.
// Stand in for that with a sentinel error.
const cookies = vi.fn();
vi.mock("next/headers", () => ({ cookies }));
// io() is where a prefetch's prerender, which does have the cookies, stops.
const io = vi.fn();
vi.mock("next/cache", () => ({ io }));
const createServerClient = vi.fn();
vi.mock("@supabase/ssr", () => ({ createServerClient }));

const { createClient } = await import("@/lib/supabase/server");

afterEach(() => {
  vi.unstubAllEnvs();
  cookies.mockReset();
  io.mockReset();
  createServerClient.mockReset();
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

  it("stops a prerender that has cookies before creating a client, which would read the session", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    cookies.mockResolvedValue({ getAll: () => [], set: () => undefined });
    io.mockRejectedValue(new Error("PRERENDER_STOPPED"));

    await expect(createClient()).rejects.toThrow("PRERENDER_STOPPED");
    expect(createServerClient).not.toHaveBeenCalled();
  });
});
