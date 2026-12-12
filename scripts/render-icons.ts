/**
 * Renders the extension's icons from `assets/icon.svg` into `src/icons/`, at the sizes the
 * browsers and the stores ask for. The 16 pixel icon comes from `assets/icon-small.svg`, a
 * simpler drawing that stays clear at that size. Run it with `bun run icons` after changing
 * either SVG.
 *
 * @packageDocumentation
 */
import puppeteer from "puppeteer-core";
import { findAnyBrowser } from "./browsers";

const SOURCE = "assets/icon.svg";
const SMALL_SOURCE = "assets/icon-small.svg";
const SMALL_SIZE = 16;
const OUT_DIR = "src/icons";
const SIZES = [16, 32, 48, 128] as const;

/**
 * Returns the transparent space around the artwork of an icon.
 *
 * @remarks
 * The Chrome Web Store wants the 128 pixel icon drawn at 96 pixels with 16 pixels around it.
 * The small icons use their whole area, so they stay legible.
 *
 * @param size - The width and height of the icon in pixels.
 * @returns The space on each side in pixels.
 */
function paddingOf(size: number): number {
  return size === 128 ? 16 : 0;
}

/**
 * Reads an SVG file for an image source.
 *
 * @param file - The SVG file.
 * @returns Its contents in base64.
 */
async function base64Of(file: string): Promise<string> {
  return Buffer.from(await Bun.file(file).arrayBuffer()).toString("base64");
}

const svg = await base64Of(SOURCE);
const smallSvg = await base64Of(SMALL_SOURCE);
const browser = await puppeteer.launch({ executablePath: findAnyBrowser(), headless: true });
try {
  const page = await browser.newPage();
  for (const size of SIZES) {
    const padding = paddingOf(size);
    const artwork = size - 2 * padding;
    await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
    await page.setContent(
      `<body style="margin:0"><img style="display:block;margin:${padding}px;width:${artwork}px;height:${artwork}px" src="data:image/svg+xml;base64,${size === SMALL_SIZE ? smallSvg : svg}"></body>`,
      { waitUntil: "load" },
    );
    await page.screenshot({ path: `${OUT_DIR}/${size}.png`, omitBackground: true });
    console.log(`${OUT_DIR}/${size}.png`);
  }
} finally {
  await browser.close();
}
