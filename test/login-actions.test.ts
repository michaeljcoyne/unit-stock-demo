import { beforeEach, describe, expect, it, vi } from "vitest";

const signInWithPassword = vi.fn();
const signOutMock = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { signInWithPassword, signOut: signOutMock } }),
}));

// next/navigation's redirect throws to stop rendering; mirror that so the action stops too.
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

const { signIn, signOut } = await import("@/app/login/actions");

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

beforeEach(() => {
  signInWithPassword.mockReset();
  signOutMock.mockReset();
});

describe("signIn with a username", () => {
  it("signs in with the mapped email and goes to the next page", async () => {
    signInWithPassword.mockResolvedValue({ error: null });
    await expect(
      signIn(null, form({ username: " Dana_Okafor", password: "pw", next: "/stock?site=1" })),
    ).rejects.toThrow("REDIRECT /stock?site=1");
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "dana_okafor@staff.millbrook.invalid",
      password: "pw",
    });
  });

  it("ignores an off-site next and goes to /stock", async () => {
    signInWithPassword.mockResolvedValue({ error: null });
    await expect(
      signIn(null, form({ username: "dana_okafor", password: "pw", next: "//evil.example" })),
    ).rejects.toThrow("REDIRECT /stock");
  });

  it("asks for both fields when one is empty", async () => {
    expect(await signIn(null, form({ username: "dana_okafor", password: "" }))).toEqual({
      source: "credentials",
      username: "dana_okafor",
      error: "Enter your username and password.",
    });
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it("refuses a malformed username without calling Auth", async () => {
    expect(await signIn(null, form({ username: "dana.okafor", password: "pw" }))).toEqual({
      source: "credentials",
      username: "dana.okafor",
      error: "Wrong username or password.",
    });
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it("reports wrong credentials on a 400", async () => {
    signInWithPassword.mockResolvedValue({ error: { status: 400, message: "Invalid login credentials" } });
    expect(await signIn(null, form({ username: "dana_okafor", password: "nope" }))).toEqual({
      source: "credentials",
      username: "dana_okafor",
      error: "Wrong username or password.",
    });
  });

  it("reports Auth as unavailable on any other failure", async () => {
    signInWithPassword.mockResolvedValue({ error: { status: 0, message: "fetch failed" } });
    expect(await signIn(null, form({ username: "dana_okafor", password: "pw" }))).toEqual({
      source: "credentials",
      username: "dana_okafor",
      error: "Sign-in is unavailable right now. Try again shortly.",
    });
  });
});

describe("signIn as a demo user", () => {
  it.each([
    ["manager", "demo_manager"],
    ["sales", "demo_sales"],
    ["warehouse", "demo_warehouse"],
  ])("signs in as the %s demo account", async (role, username) => {
    signInWithPassword.mockResolvedValue({ error: null });
    await expect(signIn(null, form({ demo: role, next: "/stock" }))).rejects.toThrow("REDIRECT /stock");
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: `${username}@staff.millbrook.invalid`,
      password: "millbrook-demo-2026",
    });
  });

  it("refuses a role that does not exist", async () => {
    expect(await signIn(null, form({ demo: "admin" }))).toEqual({
      source: "demo",
      error: "Choose one of the demo roles.",
    });
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it("says the demo accounts are missing on a 400", async () => {
    signInWithPassword.mockResolvedValue({ error: { status: 400, message: "Invalid login credentials" } });
    expect(await signIn(null, form({ demo: "sales" }))).toEqual({
      source: "demo",
      error: "The demo accounts are not set up yet. Try again later.",
    });
  });
});

describe("signOut", () => {
  it("ends only this browser's session and goes to /login", async () => {
    signOutMock.mockResolvedValue({ error: null });
    await expect(signOut()).rejects.toThrow("REDIRECT /login");
    expect(signOutMock).toHaveBeenCalledExactlyOnceWith({ scope: "local" });
  });
});
