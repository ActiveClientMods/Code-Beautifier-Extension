import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import jsdoc from "eslint-plugin-jsdoc";
import tsdoc from "eslint-plugin-tsdoc";
import tseslint from "typescript-eslint";

/** TSDoc tags that eslint-plugin-jsdoc does not know by default. */
const TSDOC_TAGS = ["remarks", "packageDocumentation", "typeParam", "defaultValue", "privateRemarks"];

export default defineConfig(
  {
    ignores: [
      "dist/",
      "dist-firefox/",
      "release/",
      "tests/out/",
      "node_modules/",
      "src/paraglide/",
      ".claude/",
      ".impeccable/",
    ],
  },
  {
    files: ["**/*.ts"],
    extends: [
      js.configs.recommended,
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
      jsdoc.configs["flat/recommended-typescript-error"],
    ],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    plugins: { tsdoc },
    settings: { jsdoc: { mode: "typescript", tagNamePreference: { template: "typeParam" } } },
    rules: {
      "@typescript-eslint/no-deprecated": "error",
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      "tsdoc/syntax": "error",

      // Every function, method, class, constructor and accessor is documented, also private ones.
      "jsdoc/require-jsdoc": [
        "error",
        {
          publicOnly: false,
          checkConstructors: true,
          checkGetters: true,
          checkSetters: true,
          require: {
            ClassDeclaration: true,
            FunctionDeclaration: true,
            MethodDefinition: true,
            ArrowFunctionExpression: false,
            FunctionExpression: false,
          },
          contexts: [
            "TSInterfaceDeclaration",
            "TSTypeAliasDeclaration",
            "ExportNamedDeclaration > VariableDeclaration",
            "TSInterfaceBody > TSPropertySignature",
            "TSTypeAliasDeclaration > TSTypeLiteral > TSPropertySignature",
            "TSTypeAliasDeclaration > TSUnionType > TSTypeLiteral > TSPropertySignature",
          ],
        },
      ],
      // Destructured parameters are documented by their type, not property by property.
      "jsdoc/require-param": ["error", { checkDestructured: false }],
      "jsdoc/check-param-names": ["error", { checkDestructured: false }],
      "jsdoc/require-description": ["error", { contexts: ["any"] }],
      "jsdoc/require-hyphen-before-param-description": ["error", "always"],
      "jsdoc/require-throws": "error",
      "jsdoc/require-throws-description": "error",
      "jsdoc/require-throws-type": "off",
      "jsdoc/check-tag-names": ["error", { definedTags: TSDOC_TAGS }],
      "jsdoc/tag-lines": ["error", "any", { startLines: 1 }],
    },
  },
  {
    files: ["tests/**/*.ts"],
    rules: {
      "no-restricted-properties": [
        "error",
        {
          property: "waitForSelector",
          message:
            "Use waitForElement: waitForSelector misses an element in a background tab when its selector has a pseudo-class.",
        },
      ],
    },
  },
  {
    files: ["**/*.js"],
    extends: [js.configs.recommended],
  },
);
