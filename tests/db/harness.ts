import { randomBytes } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import pg from "pg";

// Database harness for schema and RLS tests. Each call to createTestDb() starts a fresh database,
// applies the test-only auth shim, then every migration in filename order. Call it once per test
// file, `beforeAll(..., DB_SETUP_TIMEOUT_MS)`, and close it in afterAll.
//
// By default the database is an in-memory PGlite. With TEST_DATABASE_URL set (a superuser
// connection, as in CI's postgres service) each call creates a scratch database on that server
// instead, and drops it on close. Tests see the same small interface either way.
//
// The shim also reproduces Supabase's default grants (all on public tables, sequences and functions
// to anon, authenticated and service_role), so a privilege test fails if a migration forgets a revoke.
//
// The session user is the superuser `postgres`, which bypasses RLS and privileges: use it to set
// up data, and asUser() to act as a signed-in user.

const root = fileURLToPath(new URL("../../", import.meta.url));
const shimPath = `${root}tests/db/auth-shim.sql`;
const migrationsDir = `${root}supabase/migrations`;

// Starting PGlite (WebAssembly) and applying the migrations takes a few seconds, more on a busy
// host: well past Vitest's 10 s default hook timeout under load.
export const DB_SETUP_TIMEOUT_MS = 60_000;

export type Tx = {
  query: <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<{ rows: T[] }>;
  /** Runs one or more statements without parameters. */
  exec: (sql: string) => Promise<unknown>;
};

export type Db = Tx & {
  /** Runs fn in a transaction, rolled back if fn throws. */
  transaction: <T>(fn: (tx: Tx) => Promise<T>) => Promise<T>;
};

export type TestDb = {
  db: Db;
  /** Runs fn in a transaction as role `authenticated` with JWT claims for userId. */
  asUser: <T>(userId: string, fn: (tx: Tx) => Promise<T>) => Promise<T>;
  close: () => Promise<void>;
};

export async function migrationFiles(): Promise<string[]> {
  const names = (await readdir(migrationsDir)).filter((name) => name.endsWith(".sql"));
  return names.sort().map((name) => `${migrationsDir}/${name}`);
}

async function applySchema(db: Db): Promise<void> {
  for (const path of [shimPath, ...(await migrationFiles())]) {
    try {
      await db.exec(await readFile(path, "utf8"));
    } catch (error) {
      throw new Error(`Applying ${path.slice(root.length)} failed: ${(error as Error).message}`);
    }
  }
}

async function openPglite(): Promise<{ db: Db; close: () => Promise<void> }> {
  const lite = new PGlite({ extensions: { pgcrypto } });
  await lite.waitReady;
  const db: Db = {
    query: (sql, params) => lite.query(sql, params),
    exec: (sql) => lite.exec(sql),
    transaction: (fn) => lite.transaction((tx) => fn({ query: tx.query.bind(tx), exec: tx.exec.bind(tx) })),
  };
  try {
    await applySchema(db);
  } catch (error) {
    await lite.close();
    throw error;
  }
  return { db, close: () => lite.close() };
}

// PGlite returns bigint columns as numbers; match it so tests do not depend on the backend.
const types = {
  getTypeParser: ((oid: number, format?: "text" | "binary") =>
    oid === pg.types.builtins.INT8
      ? (value: string) => Number(value)
      : pg.types.getTypeParser(oid, format)) as typeof pg.types.getTypeParser,
};

// Roles are per server, so two test files applying the shim at once would race to create them.
// Advisory locks are per database: take it on the admin connection, which all test files share.
const SETUP_LOCK_KEY = 7_026_001;

async function openPostgres(url: string): Promise<{ db: Db; close: () => Promise<void> }> {
  const name = `unit_stock_test_${randomBytes(6).toString("hex")}`;
  const admin = new pg.Client({ connectionString: url });
  await admin.connect();
  await admin.query(`create database ${name}`);

  const target = new URL(url);
  target.pathname = `/${name}`;
  const client = new pg.Client({ connectionString: target.toString(), types });
  await client.connect();

  const tx: Tx = {
    query: async <T>(sql: string, params?: unknown[]) => ({ rows: (await client.query(sql, params)).rows as T[] }),
    exec: (sql) => client.query(sql),
  };
  const db: Db = {
    ...tx,
    transaction: async (fn) => {
      await client.query("begin");
      try {
        const result = await fn(tx);
        await client.query("commit");
        return result;
      } catch (error) {
        await client.query("rollback");
        throw error;
      }
    },
  };

  const close = async () => {
    await client.end();
    await admin.query(`drop database if exists ${name} with (force)`);
    await admin.end();
  };

  await admin.query("select pg_advisory_lock($1)", [SETUP_LOCK_KEY]);
  try {
    await applySchema(db);
  } catch (error) {
    await close();
    throw error;
  } finally {
    await admin.query("select pg_advisory_unlock($1)", [SETUP_LOCK_KEY]).catch(() => undefined);
  }
  return { db, close };
}

export async function createTestDb(): Promise<TestDb> {
  const url = process.env.TEST_DATABASE_URL;
  const { db, close } = url ? await openPostgres(url) : await openPglite();

  return {
    db,
    asUser: (userId, fn) =>
      db.transaction(async (tx) => {
        const claims = JSON.stringify({ sub: userId, role: "authenticated" });
        await tx.query("select set_config('request.jwt.claims', $1, true)", [claims]);
        await tx.exec("set local role authenticated");
        return fn(tx);
      }),
    close,
  };
}
