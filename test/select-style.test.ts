import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("app/globals.css", "utf8");

describe("select arrow", () => {
  it("draws one shared chevron instead of the native arrow, with room for it", () => {
    const rule = css.match(/\nselect \{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toContain("appearance: none");
    expect(rule).toContain("padding-right: 2.5rem");
    expect(rule).toContain("right 1rem center");
  });

  it("takes the chevron colour from a theme token and dims it when disabled", () => {
    expect(css).toMatch(/select \{[^}]*--select-chevron: var\(--ink3\)/);
    expect(css).toMatch(/select:disabled \{[^}]*--select-chevron: color-mix\(/);
  });
});
