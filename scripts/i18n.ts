/**
 * Compiles the messages in `messages/` into typed functions in `src/paraglide/`, with Paraglide
 * JS. Run it with `bun run i18n` after changing a message. `bun run watch` runs it when a
 * message changes.
 *
 * @remarks
 * It runs on Node.js, not bun: the inlang SDK reads the project in a worker thread, which crashed
 * now and then under bun on the Linux CI runners. The output is committed, so the build only
 * bundles it, and CI checks that it matches the messages.
 *
 * The inlang project in `project.inlang/` names the languages. Its plugin for the message files
 * comes from npm instead of a download, so compiling needs no network.
 *
 * A language is picked in this order: the one chosen on the settings page, or else the language
 * the browser is shown in, which the extension passes in through the `custom-extension`
 * strategy, then the browser's preferred languages, then English.
 *
 * @packageDocumentation
 */
import fs from "node:fs";
import { compileProject, writeOutput } from "@inlang/paraglide-js";
import messageFormat from "@inlang/plugin-message-format";
import { type InlangPlugin, loadProjectFromDirectory } from "@inlang/sdk";

const PROJECT_DIR = "./project.inlang";
const OUT_DIR = "src/paraglide";

// The plugin is typed with its own settings, which the list of plugins does not know about
const plugins = [messageFormat as InlangPlugin];
const project = await loadProjectFromDirectory({ path: PROJECT_DIR, fs, providePlugins: plugins });
try {
  const errors = await project.errors.get();
  if (errors.length > 0) throw new AggregateError(errors, "The messages could not be read.");
  const output = await compileProject({
    project,
    compilerOptions: {
      strategy: ["custom-extension", "preferredLanguage", "baseLocale"],
      outputStructure: "locale-modules",
      emitTsDeclarations: true,
      emitGitIgnore: false,
      emitPrettierIgnore: false,
      emitReadme: false,
    },
  });
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  await writeOutput({ directory: OUT_DIR, output, fs: fs.promises });
  console.log(`Compiled the messages into ${OUT_DIR}/`);
} finally {
  // A worker that already stopped would hide the error that stopped it
  await project.close().catch(() => undefined);
}
