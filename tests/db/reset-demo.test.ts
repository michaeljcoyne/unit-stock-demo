import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEMO_PASSWORD, DEMO_USERNAMES, demoEmail, resetDemo, supabaseUrl } from "../../scripts/reset-demo.mjs";
import { createTestDb, DB_SETUP_TIMEOUT_MS, type TestDb } from "./harness";
import { outcome } from "./fixtures";

const root = fileURLToPath(new URL("../../", import.meta.url));
const run = promisify(execFile);

let t: TestDb;

// The reset script's client contract: with no params, several statements in one string.
const client = {
  query: async (sql: string, params?: unknown[]) => {
    if (params) return t.db.query(sql, params);
    await t.db.exec(sql);
    return { rows: [] };
  },
};

// Stands in for the Auth admin API: creates each user, or writes a fresh hash of the password.
const ensureUsers = async (users: { email: string; password: string }[]) => {
  for (const { email, password } of users) {
    await t.db.query(
      `insert into auth.users (email, encrypted_password) values ($1, extensions.crypt($2, extensions.gen_salt('bf', 4)))
       on conflict (email) do update set encrypted_password = excluded.encrypted_password`,
      [email, password],
    );
  }
};

const reset = (options: Partial<Parameters<typeof resetDemo>[1]> = {}) =>
  resetDemo(client, { ensureUsers, log: () => undefined, ...options });

type Snapshot = { units: unknown[]; events: unknown[]; staff: unknown[]; sites: unknown[]; users: number };

// Everything about the demo except timestamps (they count back from the moment of loading).
async function snapshot(): Promise<Snapshot> {
  const q = async (sql: string) => (await t.db.query(sql)).rows;
  return {
    units: await q(`
      select u.id, u.sku, u.title, u.category, u.condition, u.cost_pence, u.price_pence, u.status, s.code as site
      from public.units u join public.sites s on s.id = u.site_id order by u.id`),
    events: await q(`
      select e.id, e.unit_id, p.username as actor, e.kind, e.from_state, e.to_state
      from public.unit_events e left join public.staff_profiles p on p.user_id = e.actor order by e.id`),
    staff: await q(`
      select p.username, p.display_name, p.role, s.code as site, u.email
      from public.staff_profiles p join auth.users u on u.id = p.user_id
      left join public.sites s on s.id = p.site_id order by p.username`),
    sites: await q("select id, code, name, kind from public.sites order by id"),
    users: ((await q("select count(*)::int as n from auth.users")) as { n: number }[])[0]!.n,
  };
}

const appendOnly = async () => [
  await outcome(t.db.exec("update public.unit_events set kind = 'edited' where id = (select min(id) from public.unit_events)")),
  await outcome(t.db.exec("delete from public.unit_events where id = (select min(id) from public.unit_events)")),
  await outcome(t.db.exec("truncate public.unit_events, public.units")),
];

beforeAll(async () => {
  t = await createTestDb();
}, DB_SETUP_TIMEOUT_MS);

afterAll(async () => {
  await t?.close();
});

describe("demo reset", () => {
  it("loads three sites, three staff, and 150 plausible units with history", async () => {
    await reset();
    const snap = await snapshot();

    expect(snap.sites).toMatchObject([
      { code: "MIL", name: "Millbrook", kind: "store" },
      { code: "EAS", name: "Eastgate", kind: "store" },
      { code: "RIV", name: "Riverside Warehouse", kind: "warehouse" },
    ]);
    expect(snap.staff).toEqual([
      { username: "demo_manager", display_name: "Dana Okafor", role: "manager", site: null, email: demoEmail("demo_manager") },
      { username: "demo_sales", display_name: "Tom Reid", role: "sales", site: "MIL", email: demoEmail("demo_sales") },
      { username: "demo_warehouse", display_name: "Sam Patel", role: "warehouse", site: "RIV", email: demoEmail("demo_warehouse") },
    ]);
    expect(DEMO_USERNAMES).toEqual(["demo_manager", "demo_sales", "demo_warehouse"]);
    expect(DEMO_PASSWORD.length).toBeGreaterThanOrEqual(8);

    const units = snap.units as { sku: string; title: string; category: string; condition: string; cost_pence: number; price_pence: number; status: string; site: string }[];
    expect(units).toHaveLength(150);
    expect(units.map((u) => u.sku)).toEqual(Array.from({ length: 150 }, (_, i) => `MB-${String(i + 1).padStart(6, "0")}`));
    expect(new Set(units.map((u) => u.title)).size).toBe(150);
    expect(new Set(units.map((u) => u.category))).toEqual(
      new Set(["Sofas", "Chairs", "Tables", "Dining", "Storage", "Beds", "Outdoor"]),
    );
    expect(new Set(units.map((u) => u.condition))).toEqual(new Set(["new", "ex_display", "graded_b", "graded_c"]));
    expect(new Set(units.map((u) => u.status))).toEqual(new Set(["in_stock", "reserved", "sold", "written_off"]));
    expect(new Set(units.map((u) => u.site))).toEqual(new Set(["MIL", "EAS", "RIV"]));
    for (const u of units) {
      expect(Number.isInteger(u.price_pence) && Number.isInteger(u.cost_pence)).toBe(true);
      expect(u.cost_pence).toBeGreaterThan(0);
      expect(u.cost_pence).toBeLessThan(u.price_pence);
      expect(u.price_pence % 100).toBe(99);
      // The warehouse holds stock; it does not reserve or sell it.
      if (u.site === "RIV") expect(["in_stock", "written_off"]).toContain(u.status);
    }
  });

  it("gives each unit a believable history: received first, in order, over about four months", async () => {
    await reset();
    const { rows } = await t.db.query<{ unit_id: number; kind: string; at: Date; actor: string | null }>(
      "select unit_id, kind, at, actor from public.unit_events order by unit_id, id",
    );
    const kinds = new Set(rows.map((r) => r.kind));
    expect(kinds).toEqual(new Set(["received", "moved", "repriced", "reserved", "released", "sold", "written_off"]));

    const byUnit = Map.groupBy(rows, (r) => r.unit_id);
    expect(byUnit.size).toBe(150);
    const now = Date.now();
    let oldest = now;
    for (const events of byUnit.values()) {
      expect(events[0]!.kind).toBe("received");
      expect(events.filter((e) => e.kind === "received")).toHaveLength(1);
      const times = events.map((e) => new Date(e.at).getTime());
      expect(times).toEqual([...times].sort((a, b) => a - b));
      expect(times.at(-1)!).toBeLessThanOrEqual(now);
      oldest = Math.min(oldest, times[0]!);
      // Sold and written-off are final: nothing follows them.
      const final = events.findIndex((e) => e.kind === "sold" || e.kind === "written_off");
      if (final >= 0) expect(final).toBe(events.length - 1);
    }
    const days = (now - oldest) / 86_400_000;
    expect(days).toBeGreaterThan(90);
    expect(days).toBeLessThan(125);
    expect(rows.every((r) => r.actor !== null)).toBe(true);

    const { rows: stamps } = await t.db.query<{ n: number }>(
      `select count(*)::int as n from public.units u
       where u.updated_at <> (select max(at) from public.unit_events e where e.unit_id = u.id)`,
    );
    expect(stamps[0]!.n).toBe(0);
  });

  it("gives the same state when run twice, and puts back anything changed in between", async () => {
    await reset();
    const first = await snapshot();
    await reset();
    expect(await snapshot()).toEqual(first);

    // A visitor sells a unit, books one in, and the demo accounts drift.
    await t.db.exec(`
      update public.units set status = 'sold' where sku = (select sku from public.units where status = 'in_stock' order by id limit 1);
      insert into public.units (title, category, condition, cost_pence, price_pence, site_id)
        values ('Visitor chair', 'Chairs', 'new', 1000, 2000, (select id from public.sites where code = 'MIL'));
      update public.staff_profiles set display_name = 'Someone Else' where username = 'demo_sales';
      delete from public.staff_profiles where username = 'demo_warehouse';
    `);
    expect(await snapshot()).not.toEqual(first);

    await reset();
    expect(await snapshot()).toEqual(first);
  });

  it("leaves history append-only after a reset", async () => {
    await reset();
    const [update, del, truncate] = await appendOnly();
    expect(update).toBe("42501");
    expect(del).toBe("42501");
    expect(truncate).toBe("42501");
  });

  it("rolls back whole when the seed fails, and the guards stay on", async () => {
    await reset();
    const before = await snapshot();
    await expect(reset({ seedSql: "select 1 / 0;" })).rejects.toThrow(/Reset failed and was rolled back/);
    expect(await snapshot()).toEqual(before);
    expect(await appendOnly()).toEqual(["42501", "42501", "42501"]);
  });

  it("seed.sql refuses to load over existing stock", async () => {
    await reset();
    const { readFile } = await import("node:fs/promises");
    const seed = await readFile(`${root}supabase/seed.sql`, "utf8");
    await expect(t.db.exec(seed)).rejects.toThrow(/loads into empty stock/);
  });

  it("shows the seed to each role as designed: sales sees one site and no cost", async () => {
    await reset();
    const id = async (username: string) =>
      (await t.db.query<{ user_id: string }>("select user_id from public.staff_profiles where username = $1", [username])).rows[0]!.user_id;

    const sales = await t.asUser(await id("demo_sales"), async (tx) => ({
      sites: (await tx.query<{ code: string }>("select distinct s.code from public.units u join public.sites s on s.id = u.site_id")).rows,
      costs: (await tx.query("select * from public.unit_costs")).rows,
      history: (await tx.query<{ n: number }>("select count(*)::int as n from public.unit_history where to_state ? 'cost_pence'")).rows[0]!.n,
    }));
    expect(sales.sites).toEqual([{ code: "MIL" }]);
    expect(sales.costs).toEqual([]);
    expect(sales.history).toBe(0);

    const manager = await t.asUser(await id("demo_manager"), async (tx) => ({
      units: (await tx.query<{ n: number }>("select count(*)::int as n from public.units")).rows[0]!.n,
      costs: (await tx.query<{ n: number }>("select count(*)::int as n from public.unit_costs")).rows[0]!.n,
    }));
    expect(manager).toEqual({ units: 150, costs: 150 });
  });
});

describe("supabaseUrl", () => {
  const jwt = (claims: object) => `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s`;

  it("prefers SUPABASE_URL, then the key's project ref, then the database URL's", () => {
    expect(supabaseUrl({ SUPABASE_URL: "https://x.example", SUPABASE_SERVICE_ROLE_KEY: jwt({ ref: "abc" }) })).toBe("https://x.example");
    expect(supabaseUrl({ SUPABASE_SERVICE_ROLE_KEY: jwt({ ref: "abcdefgh", role: "service_role" }) })).toBe("https://abcdefgh.supabase.co");
    expect(
      supabaseUrl({
        SUPABASE_SERVICE_ROLE_KEY: "sb_secret_notajwt",
        SUPABASE_DB_URL: "postgresql://postgres.zzzyyyxxx:pw@aws-0-eu-west-2.pooler.supabase.com:5432/postgres",
      }),
    ).toBe("https://zzzyyyxxx.supabase.co");
    expect(supabaseUrl({ SUPABASE_DB_URL: "postgresql://postgres:pw@db.qwerty123.supabase.co:5432/postgres" })).toBe("https://qwerty123.supabase.co");
  });

  it("says what to set when it cannot tell", () => {
    expect(() => supabaseUrl({ SUPABASE_SERVICE_ROLE_KEY: "nope", SUPABASE_DB_URL: "postgresql://u:p@localhost/db" })).toThrow(/Set SUPABASE_URL/);
  });
});

describe("scripts/reset-demo.mjs", () => {
  const script = `${root}scripts/reset-demo.mjs`;
  const env = { PATH: process.env.PATH, HOME: process.env.HOME, NODE_ENV: "test" as const };

  it("fails loudly without its secrets, and does not echo them", async () => {
    const missing = await run("node", [script], { env }).catch((e) => e);
    expect(missing.code).toBe(1);
    expect(missing.stderr).toMatch(/SUPABASE_DB_URL and SUPABASE_SERVICE_ROLE_KEY not set/);

    const secret = "s3cretpassw0rd";
    const bad = await run("node", [script], {
      env: {
        ...env,
        SUPABASE_DB_URL: `postgresql://postgres:${secret}@127.0.0.1:1/postgres`,
        SUPABASE_SERVICE_ROLE_KEY: `h.${Buffer.from('{"ref":"abc"}').toString("base64url")}.${secret}`,
      },
    }).catch((e) => e);
    expect(bad.code).toBe(1);
    expect(bad.stderr).toMatch(/Could not connect/);
    expect(bad.stderr + bad.stdout).not.toContain(secret);
  });
});
