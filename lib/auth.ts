import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Staff sign in with a username. Supabase Auth needs an email, so each username maps to an
 * address on a reserved domain (`.invalid` can never receive mail).
 */
export const STAFF_EMAIL_DOMAIN = "staff.millbrook.invalid";

/** Same rule as the `staff_profiles_username_format` check in the core schema. */
const USERNAME_PATTERN = /^[a-z0-9_]{3,32}$/;

export type StaffRole = "manager" | "sales" | "warehouse";

export const STAFF_ROLES: readonly StaffRole[] = ["manager", "sales", "warehouse"];

/**
 * The public demo accounts, one per role. Public by design: the sign-in page offers them as
 * one-click buttons. `scripts/reset-demo.mjs` creates them with this password and these
 * usernames; `test/demo-accounts.test.ts` keeps the two in step.
 */
export const DEMO_PASSWORD = "millbrook-demo-2026";

export const DEMO_USERNAMES: Readonly<Record<StaffRole, string>> = {
  manager: "demo_manager",
  sales: "demo_sales",
  warehouse: "demo_warehouse",
};

/** Trims and lower-cases what was typed; null when it cannot be a staff username. */
export function normaliseUsername(input: string): string | null {
  const username = input.trim().toLowerCase();
  return USERNAME_PATTERN.test(username) ? username : null;
}

/** The Supabase Auth email for a username, or null when the username is not valid. */
export function usernameToEmail(input: string): string | null {
  const username = normaliseUsername(input);
  return username ? `${username}@${STAFF_EMAIL_DOMAIN}` : null;
}

export function isStaffRole(value: unknown): value is StaffRole {
  return typeof value === "string" && (STAFF_ROLES as readonly string[]).includes(value);
}

const NEXT_PATH_BASE = "http://next-path.invalid";

/**
 * Where to go after signing in. Only same-site paths are allowed, so a crafted `?next=` link
 * cannot send someone to another site. Browsers drop tab, LF and CR while parsing (`/\t/x` is
 * `//x`), so control characters are refused outright, and the path is resolved the way a browser
 * would resolve it, then checked again: dot segments can collapse `/.//x` into `//x`.
 */
export function safeNextPath(next: unknown, fallback = "/stock"): string {
  if (typeof next !== "string" || !next.startsWith("/") || /[\u0000-\u001f\u007f\\]/.test(next)) {
    return fallback;
  }
  let url: URL;
  try {
    url = new URL(next, NEXT_PATH_BASE);
  } catch {
    return fallback;
  }
  const path = url.pathname + url.search + url.hash;
  if (url.origin !== NEXT_PATH_BASE || !path.startsWith("/") || path.startsWith("//")) {
    return fallback;
  }
  return path;
}

export type StaffProfile = {
  userId: string;
  username: string;
  displayName: string;
  role: StaffRole;
  site: { id: number; name: string } | null;
};

/** "Dana Okafor" → "DO"; one word gives one letter. */
export function initials(displayName: string): string {
  const words = displayName.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

/** The header's scope line: managers work across all sites, everyone else at their own. */
export function scopeLabel(profile: Pick<StaffProfile, "role" | "site">): string {
  return profile.role === "manager" || !profile.site ? "All sites" : profile.site.name;
}

export const ROLE_LABELS: Readonly<Record<StaffRole, string>> = {
  manager: "Manager",
  sales: "Sales",
  warehouse: "Warehouse",
};

/**
 * The signed-in member of staff, for server components and server actions. Redirects to
 * `/login` when signed out, or when the account has no staff profile. Cached per request, so
 * a layout and its page share one lookup.
 */
export const requireStaff = cache(async (): Promise<StaffProfile> => {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims.sub;
  if (!userId) redirect("/login");

  const { data: row } = await supabase
    .from("staff_profiles")
    .select("user_id, username, display_name, role, site:sites(id, name)")
    .eq("user_id", userId)
    .maybeSingle();
  if (!row || !isStaffRole(row.role)) redirect("/login?reason=no-profile");

  const site = Array.isArray(row.site) ? row.site[0] : row.site;
  return {
    userId: row.user_id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    site: site ? { id: site.id, name: site.name } : null,
  };
});
