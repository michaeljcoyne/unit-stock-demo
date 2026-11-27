// Puts the hosted demo back to its starting state: the three demo staff accounts exist with their
// documented password (docs/demo.md), and the stock is emptied and reloaded from supabase/seed.sql.
//
//   SUPABASE_DB_URL=postgresql://... SUPABASE_SERVICE_ROLE_KEY=... node scripts/reset-demo.mjs
//
// Idempotent: running it twice leaves the same units, SKUs, prices, statuses and event sequence
// (only timestamps move, because they count back from the moment of loading).
//
// CI only (.github/workflows/reset-demo.yml, nightly). The service-role key is used here for the
// Auth admin API, to create the users, and nowhere else; the app never sees it. The stock itself is
// reset over SUPABASE_DB_URL (the same secret the migrate workflow uses), because emptying
// `unit_events` takes owner rights: that table is append-only for every API role, and the wipe
// below switches its two guard triggers off for the length of one transaction. This is for demo
// data only; real stock would never be wiped this way.

import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";
import pg from "pg";

const defaultSeed = fileURLToPath(new URL("../supabase/seed.sql", import.meta.url));

// Held for the whole transaction so two overlapping resets cannot interleave.
const LOCK_KEY = 7_033_001;

// Public by design: a portfolio demo whose accounts are reached by the "Try the demo" buttons.
// Usernames, names, roles and sites are in supabase/seed.sql; the emails must match it. The app signs
// in with the same password and maps a username to the same email (lib/auth.ts); a test checks both.
export const DEMO_PASSWORD = "millbrook-demo-2026";
export const DEMO_USERNAMES = ["demo_manager", "demo_sales", "demo_warehouse"];
export const demoEmail = (username) => `${username}@staff.millbrook.invalid`;

// Empties the stock and restarts the SKU numbering. Sites and staff profiles stay.
const WIPE_STOCK_SQL = `
  alter table public.unit_events disable trigger unit_events_no_update_or_delete;
  alter table public.unit_events disable trigger unit_events_no_truncate;
  truncate public.unit_events, public.units restart identity;
  alter table public.unit_events enable trigger unit_events_no_update_or_delete;
  alter table public.unit_events enable trigger unit_events_no_truncate;
  alter sequence public.unit_sku_seq restart;
`;

/**
 * @typedef {{ query: (sql: string, params?: unknown[]) => Promise<{ rows: any[] }> }} Client
 *   A pg client, or a wrapper in tests. Called with no params it must accept several statements.
 * @typedef {{ username: string, email: string, password: string }} DemoUser
 */

/**
 * Resets the demo: ensures the users, then in one transaction empties the stock and loads the seed.
 * A failure rolls the database back to what it was before the call.
 * @param {Client} client
 * @param {{
 *   ensureUsers: (users: DemoUser[]) => Promise<void>,
 *   seedSql?: string,
 *   log?: (line: string) => void,
 * }} options
 */
export async function resetDemo(client, { ensureUsers, seedSql, log = console.log }) {
  seedSql ??= await readFile(defaultSeed, "utf8");
  const users = DEMO_USERNAMES.map((username) => ({ username, email: demoEmail(username), password: DEMO_PASSWORD }));

  await ensureUsers(users);
  log(`Demo users ready: ${users.map((user) => user.username).join(", ")}`);

  await client.query("begin");
  try {
    await client.query("select pg_advisory_xact_lock($1)", [LOCK_KEY]);
    await client.query(WIPE_STOCK_SQL);
    await client.query(seedSql);
    const { rows } = await client.query(
      "select (select count(*) from public.units)::int as units, (select count(*) from public.unit_events)::int as events",
      [],
    );
    await client.query("commit");
    log(`Demo reset: ${rows[0].units} units, ${rows[0].events} history events.`);
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    throw new Error(`Reset failed and was rolled back: ${error.message}`, { cause: error });
  }
}

/** Reads the `ref` claim of a Supabase JWT key (the project reference), or undefined. */
function refFromKey(key) {
  try {
    const claims = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString("utf8"));
    return typeof claims.ref === "string" ? claims.ref : undefined;
  } catch {
    return undefined;
  }
}

/** Reads the project reference from a Supabase database URL (pooler user `postgres.<ref>` or host `db.<ref>.supabase.co`). */
function refFromDbUrl(dbUrl) {
  try {
    const url = new URL(dbUrl);
    return /^postgres\.([a-z0-9]+)$/.exec(decodeURIComponent(url.username))?.[1] ?? /^db\.([a-z0-9]+)\.supabase\.co$/.exec(url.hostname)?.[1];
  } catch {
    return undefined;
  }
}

/**
 * The project's API URL. SUPABASE_URL wins; otherwise the project reference is read from the
 * service-role key (a JWT) or from SUPABASE_DB_URL, so the owner needs no extra secret.
 * @param {Record<string, string | undefined>} env
 */
export function supabaseUrl(env) {
  if (env.SUPABASE_URL) return env.SUPABASE_URL;
  const ref = refFromKey(env.SUPABASE_SERVICE_ROLE_KEY ?? "") ?? refFromDbUrl(env.SUPABASE_DB_URL ?? "");
  if (!ref) {
    throw new Error("Cannot work out the Supabase project URL. Set SUPABASE_URL (https://<project-ref>.supabase.co); see docs/hosting.md.");
  }
  return `https://${ref}.supabase.co`;
}

/**
 * Creates each demo user, or resets an existing one's password and confirmation, through the Auth
 * admin API. No email is sent: the accounts are created already confirmed.
 * @param {string} url
 * @param {string} serviceRoleKey
 * @returns {(users: DemoUser[]) => Promise<void>}
 */
export function authAdminUsers(url, serviceRoleKey) {
  const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } }).auth.admin;
  return async (users) => {
    const existing = new Map();
    for (let page = 1; ; page++) {
      const { data, error } = await admin.listUsers({ page, perPage: 200 });
      if (error) throw new Error(`Auth admin API: listing users failed: ${error.message}`);
      for (const user of data.users) if (user.email) existing.set(user.email, user.id);
      if (data.users.length < 200) break;
    }
    for (const { email, password } of users) {
      const id = existing.get(email);
      const { error } = id
        ? await admin.updateUserById(id, { password, email_confirm: true })
        : await admin.createUser({ email, password, email_confirm: true });
      if (error) throw new Error(`Auth admin API: ${id ? "updating" : "creating"} ${email} failed: ${error.message}`);
    }
  };
}

async function main() {
  const dbUrl = process.env.SUPABASE_DB_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const missing = [!dbUrl && "SUPABASE_DB_URL", !serviceRoleKey && "SUPABASE_SERVICE_ROLE_KEY"].filter(Boolean);
  if (missing.length > 0) {
    throw new Error(`${missing.join(" and ")} not set. In CI they come from the repository secrets of those names (docs/hosting.md).`);
  }
  const ensureUsers = authAdminUsers(supabaseUrl(process.env), serviceRoleKey);
  const client = new pg.Client({ connectionString: dbUrl });
  // Errors from pg can quote the connection string; say only where it failed.
  await client.connect().catch((error) => {
    throw new Error(`Could not connect to SUPABASE_DB_URL (${error.code ?? error.name}). Check the secret; see docs/hosting.md.`);
  });
  try {
    await resetDemo(client, { ensureUsers });
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`Demo reset failed: ${error.message}`);
    process.exitCode = 1;
  });
}
