import { describe, expect, it } from "vitest";
import nextConfig from "@/next.config";
import { securityHeaders } from "@/lib/security-headers";

const value = (key: string) => securityHeaders.find((h) => h.key === key)?.value;

describe("securityHeaders", () => {
  it("blocks framing with both X-Frame-Options and CSP frame-ancestors", () => {
    expect(value("X-Frame-Options")).toBe("DENY");
    expect(value("Content-Security-Policy")).toBe("frame-ancestors 'none'");
  });

  it("stops MIME sniffing and trims the referrer", () => {
    expect(value("X-Content-Type-Options")).toBe("nosniff");
    expect(value("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
  });

  it("denies camera, microphone and geolocation", () => {
    expect(value("Permissions-Policy")).toBe("camera=(), microphone=(), geolocation=()");
  });

  it("sets each header once", () => {
    const keys = securityHeaders.map((h) => h.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("does not restrict scripts (no script-src)", () => {
    expect(value("Content-Security-Policy")).not.toMatch(/script-src|default-src/);
  });
});

describe("next.config headers()", () => {
  it("applies the list to every path", async () => {
    const rules = await nextConfig.headers?.();
    expect(rules).toEqual([{ source: "/:path*", headers: securityHeaders }]);
  });
});
