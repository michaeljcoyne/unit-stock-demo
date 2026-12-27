import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { applyMigrations } from "../../scripts/migrate.mjs";
import { DB_SETUP_TIMEOUT_MS } from "./harness";

const root = fileURLToPath(new URL("../../", import.meta.url));
const run = promisify(execFile);

// The migrator needs a client that runs several statements when given no params, as pg does.
function client(lite: PGlite) {
  return {
    query: async (sql: string, params?: unknown[]) =>
      params ? lite.query(sql, params) : { rows: (await lite.exec(sql)).at(-1)?.rows ?? [] },
  };
}

let lite: PGlite;
let dir: string;
const lines: string[] = [];
const log = (line: string) => lines.push(line);

async function migrationDir(files: Record<string, string>) {
  for (const [name, sql] of Object.entries(files)) await writeFile(`${dir}/${name}`, sql);
}

async function recorded() {
  const { rows } = await lite.query<{ name: string }>("select name from migrations.schema_migrations order by name");
  return rows.map((row) => row.name);
}

beforeEach(async () => {
  lite = new PGlite({ extensions: { pgcrypto } });
  await lite.waitReady;
  dir = await mkdtemp(`${tmpdir()}/migrate-test-`);
  lines.length = 0;
}, DB_SETUP_TIMEOUT_MS);

afterEach(async () => {
  await lite.close();
  await rm(dir, { recursive: true, force: true });
});

describe("scripts/migrate.mjs", () => {
  it("applies the real migrations once and is a no-op the second time", async () => {
    await lite.exec(await readFile(`${root}tests/db/auth-shim.sql`, "utf8"));
    const first = await applyMigrations(client(lite), { log });
    expect(first).toEqual(await recorded());
    expect(first.length).toBeGreaterThanOrEqual(4);
    expect(first).toEqual([...first].sort());
    expect((await lite.query("select to_regclass('public.units') as t")).rows).toEqual([{ t: "units" }]);

    expect(await applyMigrations(client(lite), { log })).toEqual([]);
    expect(lines.at(-1)).toMatch(/^Up to date/);
  }, DB_SETUP_TIMEOUT_MS);

  it("applies files in filename order and picks up only the new one later", async () => {
    await migrationDir({
      "002_second.sql": "insert into t values (2);",
      "001_first.sql": "create table t (n int);",
      "notes.txt": "not a migration",
    });
    expect(await applyMigrations(client(lite), { dir, log })).toEqual(["001_first.sql", "002_second.sql"]);

    await migrationDir({ "003_third.sql": "insert into t values (3);" });
    expect(await applyMigrations(client(lite), { dir, log })).toEqual(["003_third.sql"]);
    expect((await lite.query("select n from t order by n")).rows).toEqual([{ n: 2 }, { n: 3 }]);
  });

  it("rolls a failing file back whole, keeps earlier files, and stops there", async () => {
    await migrationDir({
      "001_ok.sql": "create table t (n int);",
      "002_bad.sql": "insert into t values (1); select 1 / 0;",
      "003_never.sql": "insert into t values (3);",
    });
    await expect(applyMigrations(client(lite), { dir, log })).rejects.toThrow(/002_bad\.sql failed and was rolled back/);
    expect(await recorded()).toEqual(["001_ok.sql"]);
    expect((await lite.query("select count(*)::int as n from t")).rows).toEqual([{ n: 0 }]);

    await migrationDir({ "002_bad.sql": "insert into t values (2);" });
    expect(await applyMigrations(client(lite), { dir, log })).toEqual(["002_bad.sql", "003_never.sql"]);
  });

  it("refuses an applied file that has been edited", async () => {
    await migrationDir({ "001_first.sql": "create table t (n int);" });
    await applyMigrations(client(lite), { dir, log });
    await migrationDir({ "001_first.sql": "create table t (n int, extra text);" });
    await expect(applyMigrations(client(lite), { dir, log })).rejects.toThrow(/001_first\.sql was applied earlier and has been edited/);
  });

  it("fails loudly without SUPABASE_DB_URL, and does not echo a bad one", async () => {
    const script = `${root}scripts/migrate.mjs`;
    const env = { PATH: process.env.PATH, HOME: process.env.HOME, NODE_ENV: "test" as const };
    const missing = await run("node", [script], { env }).catch((e) => e);
    expect(missing.code).toBe(1);
    expect(missing.stderr).toMatch(/SUPABASE_DB_URL is not set/);

    const secret = "s3cretpassw0rd";
    const bad = await run("node", [script], {
      env: { ...env, SUPABASE_DB_URL: `postgresql://postgres:${secret}@127.0.0.1:1/postgres` },
    }).catch((e) => e);
    expect(bad.code).toBe(1);
    expect(bad.stderr).toMatch(/Could not connect/);
    expect(bad.stderr + bad.stdout).not.toContain(secret);
  });
});
