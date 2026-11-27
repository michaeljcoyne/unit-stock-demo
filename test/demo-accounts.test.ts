import { describe, expect, it } from "vitest";
import { DEMO_PASSWORD, DEMO_USERNAMES, STAFF_ROLES, usernameToEmail } from "@/lib/auth";
import * as reset from "../scripts/reset-demo.mjs";

// The sign-in page's demo buttons and the nightly reset are written separately; if they drift
// apart, every "Try the demo as …" press fails on the hosted demo while both sides' tests pass.
describe("the demo accounts the app signs in with are the ones the reset creates", () => {
  it("uses the same usernames", () => {
    expect(STAFF_ROLES.map((role) => DEMO_USERNAMES[role])).toEqual(reset.DEMO_USERNAMES);
  });

  it("uses the same password", () => {
    expect(DEMO_PASSWORD).toBe(reset.DEMO_PASSWORD);
  });

  it.each(reset.DEMO_USERNAMES)("maps %s to the email the reset gives it", (username) => {
    expect(usernameToEmail(username)).toBe(reset.demoEmail(username));
  });
});
