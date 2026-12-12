/**
 * Checks staged files before each commit (run by the husky pre-commit hook).
 *
 * Formatting is fixed and re-staged automatically. Lint warnings, lint errors and type
 * errors stop the commit.
 *
 * @type {import("lint-staged").Configuration}
 */
export default {
  "*.{ts,js}": ["prettier --write", "eslint --max-warnings=0 --no-warn-ignored"],
  "*.{css,json,yml,yaml}": "prettier --write",
  "*.ts": () => "bun run typecheck",
};
