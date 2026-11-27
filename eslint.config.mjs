import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Fleet tooling installed by DevFleet, not part of the app.
    ".claude/**",
    "coverage/**",
    // The owner's design export, kept verbatim as reference (generated runtime included).
    "docs/design/source/**",
  ]),
]);

export default eslintConfig;
