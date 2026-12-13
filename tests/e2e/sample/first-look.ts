/**
 * The first look at a sample: its counts, its error banner, its title and its screenshots.
 *
 * @packageDocumentation
 */
import { SELECTOR } from "../page.ts";
import { emulateColorScheme, type OpenedSample } from "./opened-sample.ts";

/**
 * Checks what the toolbar, the error banner and the title say about the file.
 *
 * @param sample - The open sample.
 * @param openMs - How long the file took to open, in milliseconds.
 */
export async function checkFirstLook(sample: OpenedSample, openMs: number): Promise<void> {
  const { page, check, file, format, expected } = sample;
  const info = await page.evaluate(
    (s) => ({
      countLabel: document.querySelector(s.entryCount)?.previousElementSibling?.textContent ?? "",
      count: document.querySelector(s.entryCount)?.textContent ?? "",
      depth: document.querySelector(s.depth)?.textContent ?? "",
      banner: document.querySelector(s.errorBanner)?.textContent ?? null,
      stop: document.querySelector(s.readingStopped) !== null,
      title: document.title,
      lines: document.querySelectorAll(`${s.tree} ${s.line}`).length,
    }),
    SELECTOR,
  );
  const stats = `${info.countLabel} ${info.count} · Depth ${info.depth}`;
  console.log(`    ${stats} · opened in ${openMs} ms · ${info.lines} lines drawn`);
  check("tab title is the file name", info.title === file, info.title);

  if (!expected.ok) {
    check("error banner shown", info.banner !== null);
    check(
      "banner names the right line",
      info.banner !== null && (expected.line === null || info.banner.includes(`Line ${expected.line},`)),
      `expected line ${expected.line}, banner: ${info.banner}`,
    );
    const readable = !/Nothing before the error could be read|file is empty/i.test(info.banner ?? "");
    if (readable && format.stopsAtError) check("'reading stopped' marker shown", info.stop);
  } else {
    check("no error banner", info.banner === null, info.banner ?? "");
    const want = `${format.countLabel} ${expected.entries.toLocaleString("en-US")} · Depth ${String(expected.depth)}`;
    check("element count and depth", stats === want, `expected "${want}", got "${stats}"`);
  }
}

/**
 * Takes screenshots of the file in light and dark mode.
 *
 * @param sample - The open sample.
 */
export async function takeScreenshots(sample: OpenedSample): Promise<void> {
  const { page, out, canEmulateMedia } = sample;
  await emulateColorScheme(page, "light", canEmulateMedia);
  await page.screenshot({ path: out("light.png") });
  await emulateColorScheme(page, "dark", canEmulateMedia);
  await page.screenshot({ path: out("dark.png") });
  await emulateColorScheme(page, "light", canEmulateMedia);
}
