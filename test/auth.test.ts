import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DEMO_USERNAMES,
  initials,
  normaliseUsername,
  safeNextPath,
  scopeLabel,
  STAFF_ROLES,
  usernameToEmail,
} from "@/lib/auth";

describe("usernameToEmail", () => {
  it("maps a username to the staff email domain", () => {
    expect(usernameToEmail("dana_okafor")).toBe("dana_okafor@staff.millbrook.invalid");
  });

  it("trims and lower-cases what was typed", () => {
    expect(usernameToEmail("  Dana_Okafor ")).toBe("dana_okafor@staff.millbrook.invalid");
  });

  it.each([
    ["empty", ""],
    ["too short", "ab"],
    ["too long", "a".repeat(33)],
    ["a dot", "dana.okafor"],
    ["a hyphen", "demo-manager"],
    ["an email", "dana@example.com"],
    ["a space inside", "dana okafor"],
  ])("returns null for %s", (_name, input) => {
    expect(usernameToEmail(input)).toBeNull();
  });

  it("accepts the shortest and longest usernames", () => {
    expect(normaliseUsername("abc")).toBe("abc");
    expect(normaliseUsername("a".repeat(32))).toBe("a".repeat(32));
  });
});

describe("demo accounts", () => {
  it("has one username per role", () => {
    expect(Object.keys(DEMO_USERNAMES).sort()).toEqual([...STAFF_ROLES].sort());
  });

  it("uses usernames the staff_profiles check constraint accepts", () => {
    const schema = readFileSync("supabase/migrations/20261127000001_core_schema.sql", "utf8");
    const match = /staff_profiles_username_format check \(username ~ '([^']+)'\)/.exec(schema);
    expect(match).not.toBeNull();
    const pattern = new RegExp(match![1]!);
    for (const username of Object.values(DEMO_USERNAMES)) {
      expect(username).toMatch(pattern);
      expect(normaliseUsername(username)).toBe(username);
    }
  });
});

describe("safeNextPath", () => {
  it("keeps a same-site path with its query", () => {
    expect(safeNextPath("/stock?status=reserved")).toBe("/stock?status=reserved");
  });

  it.each([
    ["missing", null],
    ["not a string", 42],
    ["relative", "stock"],
    ["protocol-relative", "//evil.example"],
    ["backslash trick", "/\\evil.example"],
    ["absolute URL", "https://evil.example/stock"],
    // URL parsing strips tab, LF and CR, so each of these resolves to //evil.example.
    ["tab after the slash", "/\t/evil.example"],
    ["newline after the slash", "/\n/evil.example"],
    ["carriage return after the slash", "/\r/evil.example"],
    ["decoded %09 from the query string", new URLSearchParams("next=/%09/evil.example").get("next")],
    ["any other control character", "/stock\u0000"],
    // Dot segments collapse these to //evil.example once resolved.
    ["a dot segment before a double slash", "/.//evil.example"],
    ["a parent segment before a double slash", "/a/..//evil.example"],
    ["an encoded dot segment", "/%2e//evil.example"],
  ])("falls back to /stock when %s", (_name, next) => {
    expect(safeNextPath(next)).toBe("/stock");
  });

  it("returns only the path, query and hash of what it accepts", () => {
    expect(safeNextPath("/units/12?tab=history#events")).toBe("/units/12?tab=history#events");
    expect(new URL(safeNextPath("/./stock"), "https://outlet.example/login").origin).toBe(
      "https://outlet.example",
    );
  });
});

describe("header labels", () => {
  it("takes the first and last initials", () => {
    expect(initials("Dana Okafor")).toBe("DO");
    expect(initials("  mary  ann  smith ")).toBe("MS");
    expect(initials("Sam")).toBe("S");
  });

  it("shows All sites for managers and the own site for everyone else", () => {
    const site = { id: 1, name: "Millbrook" };
    expect(scopeLabel({ role: "manager", site })).toBe("All sites");
    expect(scopeLabel({ role: "sales", site })).toBe("Millbrook");
    expect(scopeLabel({ role: "warehouse", site: { id: 3, name: "Riverside Warehouse" } })).toBe(
      "Riverside Warehouse",
    );
    expect(scopeLabel({ role: "warehouse", site: null })).toBe("All sites");
  });
});
