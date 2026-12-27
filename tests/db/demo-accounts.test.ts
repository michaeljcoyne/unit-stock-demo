import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { DEMO_PASSWORD, DEMO_USERNAMES, demoEmail } from "../../scripts/reset-demo.mjs";
import { outcome } from "./fixtures";
import { createTestDb, DB_SETUP_TIMEOUT_MS, type TestDb } from "./harness";

// The demo accounts are shared and their password is public. Supabase Auth would let any visitor
// change it for everyone; a trigger on auth.users refuses. Auth writes the row as its own database
// role whoever asked, so these tests make the same updates directly.

const REFUSED = "42501";
const STAFF = "someone_else@staff.millbrook.invalid";

let t: TestDb;

beforeAll(async () => {
  t = await createTestDb();
}, DB_SETUP_TIMEOUT_MS);

afterAll(async () => {
  await t?.close();
});

beforeEach(async () => {
  await t.db.query("delete from auth.users");
  for (const email of [...DEMO_USERNAMES.map(demoEmail), STAFF]) {
    await t.db.query(
      "insert into auth.users (email, encrypted_password) values ($1, extensions.crypt($2, extensions.gen_salt('bf', 4)))",
      [email, DEMO_PASSWORD],
    );
  }
});

const setPassword = (email: string, password: string) =>
  t.db.query(
    "update auth.users set encrypted_password = extensions.crypt($2, extensions.gen_salt('bf', 4)) where email = $1",
    [email, password],
  );

const canSignIn = async (email: string, password: string) =>
  (
    await t.db.query<{ ok: boolean }>(
      "select extensions.crypt($2, encrypted_password) = encrypted_password as ok from auth.users where email = $1",
      [email, password],
    )
  ).rows[0]?.ok;

describe.each(DEMO_USERNAMES.map(demoEmail))("shared demo account %s", (email) => {
  it("refuses a new password, and the documented one still works", async () => {
    expect(await outcome(setPassword(email, "a-visitors-password"))).toBe(REFUSED);
    expect(await canSignIn(email, DEMO_PASSWORD)).toBe(true);
  });

  it.each([null, ""])("refuses removing the password (%j)", async (value) => {
    expect(
      await outcome(t.db.query("update auth.users set encrypted_password = $2 where email = $1", [email, value])),
    ).toBe(REFUSED);
  });

  it("refuses a new email, whether requested or applied", async () => {
    const change = (column: string) =>
      outcome(t.db.query(`update auth.users set ${column} = 'visitor@example.invalid' where email = $1`, [email]));
    expect(await change("email_change")).toBe(REFUSED);
    expect(await change("email")).toBe(REFUSED);
    expect(await canSignIn(email, DEMO_PASSWORD)).toBe(true);
  });

  it("accepts a fresh hash of the documented password, as the nightly reset writes", async () => {
    const hash = async () =>
      (await t.db.query<{ h: string }>("select encrypted_password as h from auth.users where email = $1", [email])).rows[0]!.h;
    const before = await hash();
    await setPassword(email, DEMO_PASSWORD);
    expect(await hash()).not.toBe(before);
    expect(await canSignIn(email, DEMO_PASSWORD)).toBe(true);
  });

  it("accepts the update Auth makes on each sign-in", async () => {
    const { rows } = await t.db.query(
      "update auth.users set last_sign_in_at = now(), updated_at = now() where email = $1 returning id",
      [email],
    );
    expect(rows).toHaveLength(1);
  });
});

describe("any other account", () => {
  it("can still change its password and email", async () => {
    await setPassword(STAFF, "their-own-password");
    expect(await canSignIn(STAFF, "their-own-password")).toBe(true);
    await t.db.query("update auth.users set email_change = 'renamed@staff.millbrook.invalid' where email = $1", [STAFF]);
    await t.db.query("update auth.users set email = 'renamed@staff.millbrook.invalid', email_change = '' where email = $1", [STAFF]);
    expect(await canSignIn("renamed@staff.millbrook.invalid", "their-own-password")).toBe(true);
  });
});
