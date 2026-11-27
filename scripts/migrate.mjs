// Applies supabase/migrations/*.sql, in filename order, to the database at SUPABASE_DB_URL.
//
//   SUPABASE_DB_URL=postgresql://... node scripts/migrate.mjs
//
// Applied files are recorded in migrations.schema_migrations (name, checksum, applied time), so a
// second run applies nothing. Each file runs in its own transaction together with its record: a
// file either applies completely or not at all, and the run stops at the first failure.
// A recorded file whose contents have since changed is an error, not a re-run: an applied
// migration is never edited (AGENTS.md); write a new one.
//
// The `migrations` schema is not one of the API's exposed schemas on Supabase, so the tracking
// table is not reachable through the Data API.

import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import pg from "pg";

const defaultDir = fileURLToPath(new URL("../supabase/migrations/", import.meta.url));

// Held for the whole run so two overlapping runs (two quick pushes) never apply the same file twice.
const LOCK_KEY = 7_028_001;

/**
 * @typedef {{ query: (sql: string, params?: unknown[]) => Promise<{ rows: any[] }> }} Client
 *   Anything that can run a statement; a pg client, or a PGlite wrapper in tests. Called with no
 *   params it must accept several statements in one string.
 */

const checksum = (sql) => createHash("sha256").update(sql).digest("hex");

/**
 * Applies every migration in `dir` that `client` has not recorded yet.
 * @param {Client} client
 * @param {{ dir?: string, log?: (line: string) => void }} [options]
 * @returns {Promise<string[]>} the names applied by this run
 */
export async function applyMigrations(client, { dir = defaultDir, log = console.log } = {}) {
  const names = (await readdir(dir)).filter((name) => name.endsWith(".sql")).sort();
  if (names.length === 0) throw new Error(`No .sql files in ${dir}`);

  await client.query("select pg_advisory_lock($1)", [LOCK_KEY]);
  try {
    await client.query(`
      create schema if not exists migrations;
      create table if not exists migrations.schema_migrations (
        name text primary key,
        checksum text not null,
        applied_at timestamptz not null default now()
      );
    `);
    const { rows } = await client.query("select name, checksum from migrations.schema_migrations");
    const recorded = new Map(rows.map((row) => [row.name, row.checksum]));

    const applied = [];
    for (const name of names) {
      const sql = await readFile(`${dir}/${name}`, "utf8");
      const sum = checksum(sql);
      if (recorded.has(name)) {
        if (recorded.get(name) !== sum) {
          throw new Error(`${name} was applied earlier and has been edited since. Leave it as it was and add a new migration.`);
        }
        continue;
      }
      log(`Applying ${name}`);
      await client.query("begin");
      try {
        await client.query(sql);
        await client.query("insert into migrations.schema_migrations (name, checksum) values ($1, $2)", [name, sum]);
        await client.query("commit");
      } catch (error) {
        await client.query("rollback").catch(() => undefined);
        throw new Error(`${name} failed and was rolled back: ${error.message}`, { cause: error });
      }
      applied.push(name);
    }
    log(applied.length === 0 ? `Up to date: ${names.length} migrations already applied.` : `Applied ${applied.length} of ${names.length} migrations.`);
    return applied;
  } finally {
    await client.query("select pg_advisory_unlock($1)", [LOCK_KEY]).catch(() => undefined);
  }
}

async function main() {
  const url = process.env.SUPABASE_DB_URL;
  if (!url) {
    throw new Error("SUPABASE_DB_URL is not set. In CI it comes from the repository secret of that name (docs/hosting.md).");
  }
  const client = new pg.Client({ connectionString: url });
  // Errors from pg can quote the connection string; say only where it failed.
  await client.connect().catch((error) => {
    throw new Error(`Could not connect to SUPABASE_DB_URL (${error.code ?? error.name}). Check the secret; see docs/hosting.md.`);
  });
  try {
    await applyMigrations(client);
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`Migration failed: ${error.message}`);
    process.exitCode = 1;
  });
}
