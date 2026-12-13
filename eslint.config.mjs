import js from "@eslint/js";
import nextVitals from "eslint-config-next/core-web-vitals";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

const strictGuardrailRules = {
  "@typescript-eslint/no-explicit-any": "error",
  "@typescript-eslint/no-non-null-assertion": "error",
  "@typescript-eslint/switch-exhaustiveness-check": "error",
  "@typescript-eslint/consistent-type-imports": [
    "error",
    { prefer: "type-imports", fixStyle: "inline-type-imports" },
  ],
  "@typescript-eslint/consistent-type-assertions": [
    "error",
    { assertionStyle: "as", objectLiteralTypeAssertions: "never" },
  ],
  "@typescript-eslint/no-unused-vars": [
    "error",
    { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
  ],
  "@typescript-eslint/restrict-template-expressions": [
    "error",
    { allowNumber: true, allowBoolean: true },
  ],
  "@typescript-eslint/no-confusing-void-expression": [
    "error",
    { ignoreArrowShorthand: true },
  ],
  "@typescript-eslint/no-shadow": "error",
  complexity: ["error", 10],
  "max-depth": ["error", 3],
  "max-params": ["error", 5],
  "max-lines-per-function": [
    "error",
    { max: 90, skipBlankLines: true, skipComments: true },
  ],
  "max-lines": [
    "error",
    { max: 350, skipBlankLines: true, skipComments: true },
  ],
  eqeqeq: ["error", "always"],
  "no-else-return": "error",
  "no-nested-ternary": "error",
  "no-console": "error",
  "no-param-reassign": "error",
  "no-implicit-coercion": "error",
  "prefer-const": "error",
  "object-shorthand": "error",
  "no-restricted-syntax": [
    "error",
    {
      selector: "TSAsExpression > TSAsExpression",
      message: "Avoid double type assertions. Validate or narrow values instead.",
    },
  ],
};

export default tseslint.config(
  {
    ignores: [
      ".next/**",
      "out/**",
      "node_modules/**",
      "convex/_generated/**",
      "public/sw.js",
      "eslint.config.mjs",
      "postcss.config.mjs",
    ],
  },
  js.configs.recommended,
  ...nextVitals,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    files: ["src/**/*.{ts,tsx}", "convex/**/*.ts", "next.config.ts", "vitest.config.mts"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      "react-hooks": reactHooks,
    },
    rules: {
      ...strictGuardrailRules,
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
    },
  },
  {
    files: ["src/lib/domain/**/*.ts", "convex/lib/**/*.ts"],
    rules: {
      "@typescript-eslint/explicit-module-boundary-types": "error",
    },
  },
  {
    files: ["**/*.test.ts", "**/*.test.tsx", "src/test/**/*.ts"],
    rules: {
      complexity: "off",
      "max-depth": "off",
      "max-lines": "off",
      "max-lines-per-function": "off",
      "no-restricted-syntax": "off",
      "@typescript-eslint/no-non-null-assertion": "off",
      "@typescript-eslint/unbound-method": "off",
      "@typescript-eslint/explicit-module-boundary-types": "off",
      "@typescript-eslint/no-empty-function": "off",
    },
  }
);
