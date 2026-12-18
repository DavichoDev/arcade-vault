import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import markdown from "@eslint/markdown";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  ...markdown.configs.recommended,
  // Task-list checkboxes ("- [ ]") are not label references.
  { files: ["**/*.md"], rules: { "markdown/no-missing-label-refs": "off" } },
  prettier,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Static prototype (React via CDN), kept only as a visual reference.
    "references/**",
  ]),
]);

export default eslintConfig;
