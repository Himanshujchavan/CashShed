import fs from "node:fs";
import path from "node:path";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

function findUseClientFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findUseClientFiles(fullPath));
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      const head = fs.readFileSync(fullPath, "utf8").slice(0, 200).trimStart();
      if (head.startsWith('"use client"') || head.startsWith("'use client'")) {
        results.push(path.relative(process.cwd(), fullPath).replaceAll("\\", "/"));
      }
    }
  }
  return results;
}

const useClientFiles = findUseClientFiles(path.join(process.cwd(), "src"));

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "no-restricted-syntax": [
        "error",
        {
          selector:
            'Program:has(ExpressionStatement[directive="use client"]) ImportDeclaration[source.value=/env\\.server/]',
          message:
            'Client components ("use client") must never import env.server; use env.client instead.',
        },
      ],
    },
  },
  {
    files:
      useClientFiles.length > 0
        ? useClientFiles
        : ["src/components/**/*.client.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/lib/env.server", "**/env.server", "./env.server", "../env.server"],
              message:
                'Client components ("use client") must never import env.server; use env.client instead.',
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "coverage/**",
  ]),
]);

export default eslintConfig;
