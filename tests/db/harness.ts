import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { PGlite, type Transaction } from "@electric-sql/pglite";

// Database harness for schema and RLS tests. Each call to createTestDb() starts a fresh in-memory
// Postgres (PGlite), applies the test-only auth shim, then every migration in filename order.
// Call it once per test file, `beforeAll(..., DB_SETUP_TIMEOUT_MS)`, and close it in afterAll.
//
// The shim also reproduces Supabase's default grants (all on public tables, sequences and functions
// to anon, authenticated and service_role), so a privilege test fails if a migration forgets a revoke.
//
// The session user is the superuser `postgres`, which bypasses RLS and privileges: use it to set
// up data, and asUser() to act as a signed-in user.

const root = fileURLToPath(new URL("../../", import.meta.url));
const shimPath = `${root}tests/db/auth-shim.sql`;
const migrationsDir = `${root}supabase/migrations`;

export type Tx = Transaction;

// Starting PGlite (WebAssembly) and applying the migrations takes a few seconds, more on a busy
// host: well past Vitest's 10 s default hook timeout under load.
export const DB_SETUP_TIMEOUT_MS = 60_000;

export type TestDb = {
  db: PGlite;
  /** Runs fn in a transaction as role `authenticated` with JWT claims for userId. */
  asUser: <T>(userId: string, fn: (tx: Tx) => Promise<T>) => Promise<T>;
  close: () => Promise<void>;
};

export async function migrationFiles(): Promise<string[]> {
  const names = (await readdir(migrationsDir)).filter((name) => name.endsWith(".sql"));
  return names.sort().map((name) => `${migrationsDir}/${name}`);
}

export async function createTestDb(): Promise<TestDb> {
  const db = new PGlite();
  await db.waitReady;

  for (const path of [shimPath, ...(await migrationFiles())]) {
    try {
      await db.exec(await readFile(path, "utf8"));
    } catch (error) {
      await db.close();
      throw new Error(`Applying ${path.slice(root.length)} failed: ${(error as Error).message}`);
    }
  }

  return {
    db,
    asUser: (userId, fn) =>
      db.transaction(async (tx) => {
        const claims = JSON.stringify({ sub: userId, role: "authenticated" });
        await tx.query("select set_config('request.jwt.claims', $1, true)", [claims]);
        await tx.exec("set local role authenticated");
        return fn(tx);
      }),
    close: () => db.close(),
  };
}
