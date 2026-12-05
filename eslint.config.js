import js from "@eslint/js"
import tsdoc from "eslint-plugin-tsdoc"
import tseslint from "typescript-eslint"

export default tseslint.config(
  { ignores: ["dist/", "tests/out/", "node_modules/"] },
  {
    files: ["src/**/*.ts"],
    extends: [js.configs.recommended, tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    plugins: { tsdoc },
    rules: {
      "@typescript-eslint/no-deprecated": "error",
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      "tsdoc/syntax": "error",
    },
  },
)
