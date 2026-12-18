import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type CookieOptions = Record<string, unknown>;
type SetAll = (cookies: { name: string; value: string; options?: CookieOptions }[]) => void;

// The Supabase client is the only thing proxy() talks to. Each test sets what getClaims answers
// and, optionally, the cookies the client would write while refreshing the session.
const getClaims = vi.fn();
let refreshedCookies: { name: string; value: string; options?: CookieOptions }[] = [];

vi.mock("@supabase/ssr", () => ({
  createServerClient: (_url: string, _key: string, options: { cookies: { setAll: SetAll } }) => ({
    auth: {
      getClaims: async () => {
        if (refreshedCookies.length > 0) options.cookies.setAll(refreshedCookies);
        return getClaims();
      },
    },
  }),
}));

const { proxy } = await import("@/proxy");

function visit(path: string): Promise<Response> {
  return proxy(new NextRequest(new URL(path, "https://stock.example.test")));
}

function signedOut() {
  getClaims.mockResolvedValue({ data: null, error: null });
}

function signedIn() {
  getClaims.mockResolvedValue({ data: { claims: { sub: "user-1" } }, error: null });
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
  refreshedCookies = [];
});

afterEach(() => {
  vi.unstubAllEnvs();
  getClaims.mockReset();
});

describe("proxy, signed out", () => {
  it("redirects a page to /login and remembers it in next", async () => {
    signedOut();
    const response = await visit("/stock");

    expect(response.status).toBe(307);
    const location = new URL(response.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.search).toBe("?next=%2Fstock");
  });

  it("redirects / to /login with no next", async () => {
    signedOut();
    const response = await visit("/");

    const location = new URL(response.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.search).toBe("");
  });

  it("keeps the query string inside next, and drops the visitor's own query from /login", async () => {
    signedOut();
    const response = await visit("/stock?site=eastgate&q=oak");

    const location = new URL(response.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(Array.from(location.searchParams.keys())).toEqual(["next"]);
    expect(location.searchParams.get("next")).toBe("/stock?site=eastgate&q=oak");
  });

  it("redirects a nested page, not only the top level", async () => {
    signedOut();
    const response = await visit("/stock/abc-123");

    const location = new URL(response.headers.get("location")!);
    expect(location.searchParams.get("next")).toBe("/stock/abc-123");
  });

  it("does not redirect /login", async () => {
    signedOut();
    const response = await visit("/login");

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });

  it("does not treat a path that merely starts with /login as public", async () => {
    signedOut();
    const response = await visit("/login/extra");

    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location")!).pathname).toBe("/login");
  });

  it("copies refreshed or cleared session cookies onto the redirect", async () => {
    signedOut();
    refreshedCookies = [{ name: "sb-session", value: "", options: { maxAge: 0, path: "/" } }];
    const response = await visit("/stock");

    expect(response.status).toBe(307);
    const cookie = (response as import("next/server").NextResponse).cookies.get("sb-session");
    expect(cookie).toBeDefined();
    expect(cookie?.value).toBe("");
    expect(response.headers.get("set-cookie")).toContain("sb-session=;");
  });
});

describe("proxy, signed in", () => {
  it("passes a page through without redirecting", async () => {
    signedIn();
    const response = await visit("/stock");

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });

  it("passes / through", async () => {
    signedIn();
    const response = await visit("/");

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });

  it("keeps refreshed session cookies on the response", async () => {
    signedIn();
    refreshedCookies = [{ name: "sb-session", value: "fresh-token", options: { path: "/" } }];
    const response = await visit("/stock");

    expect(response.headers.get("set-cookie")).toContain("sb-session=fresh-token");
  });
});
