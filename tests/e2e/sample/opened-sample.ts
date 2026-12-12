/**
 * A sample open in the browser, as each step of its test sees it.
 *
 * @packageDocumentation
 */
import type { Page } from "puppeteer-core";
import type { Check } from "../report.ts";
import type { Description, Format } from "../formats.ts";

/** What an independent parse of a file found, when the file could be read. */
export type ExpectedContent = Extract<Description, { ok: true }>;

/** A sample open in the browser, and what each step of its test needs. */
export interface OpenedSample {
  /** The page that shows the sample. */
  readonly page: Page;
  /** The file name of the sample. */
  readonly file: string;
  /** Its file extension, in lower case. */
  readonly extension: string;
  /** Whether it is an XML file. */
  readonly isXml: boolean;
  /** Records a check of the sample. */
  readonly check: Check;
  /** How its language is read independently of the extension. */
  readonly format: Format;
  /** Its text, decoded the way the browser does. */
  readonly raw: string;
  /** What an independent parse of it found. */
  readonly expected: Description;
  /** Whether the browser emulates media features. Firefox does not. */
  readonly canEmulateMedia: boolean;
  /** Gives the path in the test output of a file about the sample, by the end of its name, such as `light.png`. */
  readonly out: (name: string) => string;
}

/**
 * Switches the page to light or dark mode. Motion is reduced too, so a screenshot never
 * catches a colour transition halfway.
 *
 * @remarks
 * Firefox has no media emulation over WebDriver BiDi. There motion is reduced from the start,
 * and the colour scheme is set on the root, as the Theme setting does.
 *
 * @param page - The page.
 * @param scheme - The colour scheme.
 * @param canEmulateMedia - Whether the browser emulates media features. Firefox does not.
 */
export async function emulateColorScheme(
  page: Page,
  scheme: "light" | "dark",
  canEmulateMedia: boolean,
): Promise<void> {
  if (!canEmulateMedia) {
    await page.evaluate((value) => {
      document.documentElement.style.colorScheme = value;
    }, scheme);
    return;
  }
  await page.emulateMediaFeatures([
    { name: "prefers-color-scheme", value: scheme },
    { name: "prefers-reduced-motion", value: "reduce" },
  ]);
}
