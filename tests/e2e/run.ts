/**
 * End-to-end test of the built extension in a real browser.
 *
 * @remarks
 * Starts Edge (or Chrome or Firefox) headless with `dist/` loaded, switches on "Allow access to file
 * URLs", opens every XML and YAML file in `samples/` and checks:
 *
 * - no script errors
 * - the count of entries and the depth in the toolbar match an independent parse of the file
 * - broken files show an error banner with the right line, and for XML a "reading stopped" marker
 * - folding, Source view, Wrap, selection and breadcrumbs work
 * - search finds matches in folded parts and Copy XPath or Copy path points at the selected entry
 * - Copy and Copy element give text that parses back to the same content (for XML,
 *   whitespace-only differences are ignored, except inside `xml:space="preserve"`)
 *
 * Screenshots (light and dark) and the copied text are written to `tests/out/`.
 *
 * Usage: `node tests/e2e/run.ts [name-filter] [--browser edge|chrome|firefox]`, or `bun run test:e2e`. It runs on
 * Node, not Bun, because installing an extension needs a pipe to the browser that Bun cannot open
 * on Windows. Set `BROWSER_PATH` if
 * the browser is not installed in the default location.
 *
 * @packageDocumentation
 */
import fs from "node:fs"
import path from "node:path"
import { parseArgs } from "node:util"
import { pathToFileURL } from "node:url"
import type { Browser, Page } from "puppeteer-core"
import { isMap, isScalar, isSeq, parseAllDocuments } from "yaml"
import { BROWSERS, type BrowserName } from "../../scripts/browsers.ts"
import { launch, openExtensionPage } from "../tools/browser.ts"
import { CLASS, HIGHLIGHT } from "../../src/view/classes.ts"

const ROOT = path.resolve(import.meta.dirname, "..", "..")
const SAMPLES_DIR = path.join(ROOT, "samples")
const OUT_DIR = path.join(ROOT, "tests", "out")

/** A CSS selector for every class name of the view, such as `SELECTOR.tree` for `.xb-tree`. */
const SELECTOR = Object.fromEntries(Object.entries(CLASS).map(([key, name]) => [key, `.${name}`])) as {
  [K in keyof typeof CLASS]: `.${(typeof CLASS)[K]}`
}

/** What an independent parse of a file found: its error, or a canonical description of its content. */
type Description =
  | { ok: false; error: string; line: number | null }
  | { ok: true; entries: number; depth: number; lastName: string; canon: string }

/** Queries tried on a file: one that selects several entries, and one with a filter that selects one. */
interface Query {
  readonly several: string
  readonly count: number
  /** Text on the line of the first entry the first query selects. */
  readonly name: string
  readonly one: string
  /** Text on the line of the entry the second query selects. */
  readonly oneText: string
}

/** The files the queries are tried on. */
const QUERIES: Partial<Record<string, Query>> = {
  "einvoice-ubl-simple.xml": {
    several: "//cac:InvoiceLine",
    count: 2,
    name: "cac:InvoiceLine",
    one: "//cac:InvoiceLine[cbc:ID='2']/cbc:ID",
    oneText: "cbc:ID>2<",
  },
  "api-response.json": {
    several: "$..status",
    count: 3,
    name: '"status"',
    one: "$[?(@.id == 1002)].status",
    oneText: '"shipped"',
  },
  "kubernetes-app.yaml": {
    several: "$..containers[*]",
    count: 2,
    name: "web",
    one: "$..containers[?(@.name == 'proxy')]",
    oneText: "proxy",
  },
}

/** What a copied path points at, by an independent parse of the file. */
interface PathTarget {
  /** How many entries it matches. */
  count: number
  /** The name of the first, or null where names are not compared. */
  name: string | null
}

/** How the test reads one language on its own, to check what the extension shows. */
interface Format {
  /** What the toolbar calls an entry, in the singular and the plural. */
  readonly noun: readonly [string, string]
  /** Whether the view marks where reading stopped in a broken file. */
  readonly stopsAtError: boolean
  /** A path that matches nothing. */
  readonly missingPath: string
  /** Parses a file and describes it. */
  describe(text: string): Promise<Description>
  /** Finds what a copied path points at. */
  resolvePath(text: string, path: string): Promise<PathTarget>
}

/** The outcome of one check. */
interface CheckResult {
  file: string
  name: string
  ok: boolean
}

/** Collects the outcome of every check and prints failures as they happen. */
class Report {
  readonly #results: CheckResult[] = []

  /**
   * Records one check.
   *
   * @param file - The sample the check ran on.
   * @param name - What was checked.
   * @param ok - Whether it passed.
   * @param detail - Printed when it failed.
   */
  check(file: string, name: string, ok: boolean, detail = ""): void {
    this.#results.push({ file, name, ok })
    if (!ok) console.log(`    FAIL ${name}${detail ? `: ${detail}` : ""}`)
  }

  /**
   * Prints how many checks passed and which files failed.
   *
   * @returns Whether every check passed.
   */
  summarize(): boolean {
    const failed = this.#results.filter((result) => !result.ok)
    const files = new Map<string, boolean>()
    for (const { file, ok } of this.#results) files.set(file, (files.get(file) ?? true) && ok)
    console.log(
      `\n${this.#results.length - failed.length}/${this.#results.length} checks passed in ${files.size} file${files.size === 1 ? "" : "s"}.`,
    )
    for (const [file, ok] of files) if (!ok) console.log(`  FAILED: ${file}`)
    console.log(`Screenshots and copied output: ${OUT_DIR}`)
    return failed.length === 0
  }
}

/**
 * Waits for a while.
 *
 * @param ms - How long, in milliseconds.
 * @returns A promise that resolves after that time.
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Decodes a file the way the browser does: by its byte order mark, then by the encoding in its declaration.
 *
 * @param bytes - The content of the file.
 * @returns The decoded text.
 */
function decode(bytes: Buffer): string {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf)
    return new TextDecoder("utf-8").decode(bytes.subarray(3))
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes.subarray(2))
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes.subarray(2))
  const head = bytes.subarray(0, 200).toString("latin1")
  const encoding = /^<\?xml[^?]*encoding\s*=\s*["']([^"']+)["']/.exec(head)?.[1]
  return new TextDecoder(encoding ?? "utf-8").decode(bytes)
}

/**
 * Parses XML text and describes it in a form that can be compared. Runs inside a plain page.
 *
 * @param text - The XML text.
 * @returns The parse error, or the counts and a canonical description of the content.
 */
function describeXml(text: string): Description {
  const doc = new DOMParser().parseFromString(text, "application/xml")
  const report =
    doc.getElementsByTagNameNS("http://www.w3.org/1999/xhtml", "parsererror")[0] ?? doc.querySelector("parsererror")
  if (report) {
    const message = (report.querySelector("div") ?? report).textContent.trim()
    const line = /line (\d+) at column (\d+)/.exec(message)?.[1]
    return { ok: false, error: message, line: line ? Number(line) : null }
  }
  let lastName = ""
  let elements = 0
  let depth = 0
  const out: string[] = []
  const collapse = (value: string): string => value.replace(/\s+/g, " ").trim()
  const walk = (node: Node, level: number, preserve: boolean): void => {
    const indent = "  ".repeat(level)
    if (node instanceof Element) {
      elements++
      lastName = node.nodeName
      depth = Math.max(depth, level + 1)
      const space = node.getAttribute("xml:space")
      const keep = space === "preserve" ? true : space === "default" ? false : preserve
      const attributes = Array.from(node.attributes, (a) => `${a.name}=${JSON.stringify(a.value)}`)
        .sort()
        .join(" ")
      out.push(`${indent}<${node.nodeName} ${attributes}>`)
      for (const child of node.childNodes) walk(child, level + 1, keep)
      out.push(`${indent}</${node.nodeName}>`)
    } else if (node instanceof CDATASection) {
      out.push(`${indent}cdata ${JSON.stringify(node.data)}`)
    } else if (node instanceof Text) {
      const value = preserve ? node.data : collapse(node.data)
      const isOnlyChild = node.parentNode?.childNodes.length === 1
      if (preserve ? /\S/.test(value) || isOnlyChild : value) out.push(`${indent}text ${JSON.stringify(value)}`)
    } else if (node instanceof ProcessingInstruction) {
      out.push(`${indent}pi ${node.target} ${JSON.stringify(collapse(node.data))}`)
    } else if (node instanceof Comment) {
      out.push(`${indent}comment ${JSON.stringify(collapse(node.data))}`)
    }
  }
  for (const child of doc.childNodes) walk(child, 0, false)
  return { ok: true, entries: elements, depth, lastName, canon: out.join("\n") }
}

/**
 * Parses YAML with the `yaml` library and describes it.
 *
 * @remarks
 * Entries are the keys of block maps and the items of block sequences, and a document whose
 * content is a single value. Values in flow style, such as `[a, b]`, stay on their entry's line.
 *
 * @param text - The YAML text.
 * @returns The first error, or the counts and the content of every document as JSON.
 */
function describeYaml(text: string): Description {
  const documents = parseAllDocuments(text, { logLevel: "error" })
  const error = documents.flatMap((document) => document.errors)[0]
  if (error) return { ok: false, error: error.message, line: error.linePos?.[0].line ?? null }
  let entries = 0
  let depth = 0
  let lastName = ""
  const visit = (node: unknown, level: number): void => {
    if (isMap(node) && node.flow !== true) {
      for (const pair of node.items) {
        entries++
        depth = Math.max(depth, level)
        if (isScalar(pair.key)) lastName = String(pair.key.value)
        visit(pair.value, level + 1)
      }
    } else if (isSeq(node) && node.flow !== true) {
      for (const item of node.items) {
        entries++
        depth = Math.max(depth, level)
        visit(item, level + 1)
      }
    }
  }
  for (const { contents } of documents) {
    if ((isMap(contents) || isSeq(contents)) && contents.flow !== true) visit(contents, 1)
    else if (contents !== null) {
      entries++
      depth = Math.max(depth, 1)
    }
  }
  const canon = JSON.stringify(documents.map((document) => document.toJS({ maxAliasCount: -1 }) as unknown))
  return { ok: true, entries, depth, lastName, canon }
}

/**
 * Finds what a path from Copy path points at, in each document of a YAML file.
 *
 * @param text - The YAML text.
 * @param path - The path, such as `$.spec.containers[0]`.
 * @returns In how many documents it leads to a value.
 */
function resolveYamlPath(text: string, path: string): PathTarget {
  const count = parseAllDocuments(text, { logLevel: "error" }).filter(
    (document) => follow(document.toJS({ maxAliasCount: -1 }), path) !== undefined,
  ).length
  return { count, name: null }
}

/**
 * Follows a path from Copy path down a value.
 *
 * @param value - The value of a document.
 * @param path - The path, such as `$.spec.containers[0]` or `$['it\'s']`.
 * @returns The value it leads to, or undefined if it leads nowhere.
 */
function follow(value: unknown, path: string): unknown {
  const steps = Array.from(
    path.slice(1).matchAll(/\.([^.[\]]+)|\[(\d+)\]|\['((?:[^'\\]|\\.)*)'\]/g),
    ([, dotted, index, quoted]) =>
      index === undefined ? (dotted ?? quoted ?? "").replace(/\\(.)/g, "$1") : Number(index),
  )
  let current = value
  for (const step of steps) {
    current =
      current !== null && typeof current === "object" && step in current
        ? (current as Record<string | number, unknown>)[step]
        : undefined
  }
  return current
}

/**
 * Parses JSON with `JSON.parse` and describes it.
 *
 * @remarks
 * Every value is an entry, the one at the top included, at depth 1.
 *
 * @param text - The JSON text.
 * @returns The error, or the counts, the last key and the content.
 */
function describeJson(text: string): Description {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (error) {
    const message = String(error)
    return { ok: false, error: message, line: Number(/line (\d+)/.exec(message)?.[1] ?? "") || null }
  }
  let entries = 0
  let depth = 0
  let lastName = ""
  const visit = (node: unknown, level: number): void => {
    entries++
    depth = Math.max(depth, level)
    if (Array.isArray(node)) {
      for (const item of node) visit(item, level + 1)
    } else if (node !== null && typeof node === "object") {
      for (const [key, item] of Object.entries(node)) {
        lastName = key
        visit(item, level + 1)
      }
    }
  }
  visit(value, 1)
  return { ok: true, entries, depth, lastName, canon: JSON.stringify(value) }
}

/**
 * Finds what an XPath from Copy XPath points at. Runs inside a plain page.
 *
 * @param text - The XML text.
 * @param xpath - The XPath, with names as written in the file.
 * @returns How many elements it matches and the name of the first.
 */
function resolveXPath(text: string, xpath: string): { count: number; name: string | null } {
  const doc = new DOMParser().parseFromString(text, "application/xml")
  // Steps use the names as written (with prefixes), so they are matched by name() instead of by namespace.
  const query = xpath.replace(
    /\/([^/[\]]+)(\[\d+\])?/g,
    (_, name: string, position: string | undefined) => `/*[name()='${name}']${position ?? ""}`,
  )
  const found = doc.evaluate(query, doc, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null)
  return { count: found.snapshotLength, name: found.snapshotItem(0)?.nodeName ?? null }
}

/**
 * Describes where two texts first differ.
 *
 * @param expected - The expected text.
 * @param actual - The actual text.
 * @returns The line number and both versions of that line, or an empty string if the texts are equal.
 */
function firstDifference(expected: string, actual: string): string {
  const a = expected.split("\n")
  const b = actual.split("\n")
  const index = a.findIndex((line, i) => line !== b[i])
  const at = index >= 0 ? index : a.length < b.length ? a.length : -1
  return at < 0 ? "" : `line ${at + 1}:\n      expected ${a[at]}\n      got      ${b[at]}`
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
 */
async function emulateColorScheme(page: Page, scheme: "light" | "dark"): Promise<void> {
  if (!canEmulateMedia) {
    await page.evaluate((value) => {
      document.documentElement.style.colorScheme = value
    }, scheme)
    return
  }
  await page.emulateMediaFeatures([
    { name: "prefers-color-scheme", value: scheme },
    { name: "prefers-reduced-motion", value: "reduce" },
  ])
}

/**
 * Clicks the button with the given `data-action`.
 *
 * @param page - The page.
 * @param action - The button's action, such as `expand-all`.
 * @returns Whether the button was found and clicked.
 */
function clickAction(page: Page, action: string): Promise<boolean> {
  return page.evaluate((action) => {
    const button = document.querySelector<HTMLElement>(`[data-action="${action}"]`)
    button?.click()
    return button !== null
  }, action)
}

/**
 * Counts the elements that match a selector and are shown.
 *
 * @param page - The page.
 * @param selector - Which elements to count.
 * @returns How many are shown.
 */
function countVisible(page: Page, selector: string): Promise<number> {
  return page.evaluate(
    (selector) =>
      Array.from(document.querySelectorAll<HTMLElement>(selector)).filter((element) => element.offsetParent !== null)
        .length,
    selector,
  )
}

/**
 * Reads the clipboard of the page.
 *
 * @remarks
 * Firefox refuses to read while a copy is still writing, so a refused read is tried again for
 * up to three seconds.
 *
 * @param page - The page.
 * @returns The text on the clipboard.
 */
async function readClipboard(page: Page): Promise<string> {
  for (let waited = 0; ; waited += 50) {
    try {
      return await page.evaluate(() => navigator.clipboard.readText())
    } catch (error) {
      if (waited >= 3000) throw error
      await sleep(50)
    }
  }
}

/**
 * Clicks a copy button and waits until the copied text is on the clipboard, so a slow copy
 * never reads what an earlier test left there.
 *
 * @param page - The page.
 * @param action - The button's action. Copy in the toolbar by default.
 * @returns The copied text, or an empty string if nothing arrived within three seconds.
 */
async function copyToClipboard(page: Page, action = "copy"): Promise<string> {
  await page.bringToFront()
  await page.evaluate(() => navigator.clipboard.writeText(""))
  await clickAction(page, action)
  for (let waited = 0; waited < 3000; waited += 50) {
    const text = await readClipboard(page)
    if (text) return text
    await sleep(50)
  }
  return ""
}

/** What every sample's test needs. */
interface TestContext {
  /** The browser with the extension. */
  browser: Browser
  /** A plain page used to parse XML independently of the extension. */
  reference: Page
  /** How each language is read independently of the extension, by file extension. */
  formats: Readonly<Record<string, Format>>
  /** Where results go. */
  report: Report
  /** Whether the browser still supports XSLT. Chrome 158 removed it, Edge 158 still has it. */
  hasXslt: boolean
}

/**
 * Returns whether the browser runs content scripts on a sample.
 *
 * @remarks
 * Files named `limitation-*.xml` are ones Chromium never runs content scripts on: empty
 * files and an error before the root element. Firefox gives both to the extension as an
 * error report. A file starting with an XSLT `<?xml-stylesheet?>` belongs there too, but only
 * in browsers that still support XSLT, which apply the stylesheet themselves.
 *
 * @param file - The file name of the sample.
 * @param hasXslt - Whether the browser supports XSLT.
 * @returns Whether the extension is expected to show the file.
 */
function isShownByExtension(file: string, hasXslt: boolean): boolean {
  if (/^limitation-xslt/i.test(file)) return !hasXslt
  return browserName === "firefox" || !/^limitation-/i.test(file)
}

/**
 * Opens one sample and runs every check on it.
 *
 * @param context - The browser, the reference page and the report.
 * @param file - The file name of the sample.
 */
async function testSample({ browser, formats, report, hasXslt }: TestContext, file: string): Promise<void> {
  console.log(file)
  const check = (name: string, ok: boolean, detail?: string): void => {
    report.check(file, name, ok, detail)
  }
  const extension = path.extname(file).slice(1).toLowerCase()
  const format = formats[extension]
  if (!format) throw new Error(`No format for ${file}`)
  const isXml = extension === "xml"
  const describe = (text: string): Promise<Description> => format.describe(text)
  const base = file.replace(/\.(\w+)$/, "-$1")
  const shot = (suffix: string): string => path.join(OUT_DIR, `${base}-${suffix}.png`)
  const raw = decode(fs.readFileSync(path.join(SAMPLES_DIR, file)))
  const expected = await describe(raw)
  const isLimitation = !isShownByExtension(file, hasXslt)

  const page = await browser.newPage()
  await emulateColorScheme(page, "light")
  const errors: string[] = []
  page.on("console", (message) => {
    const text = message.text()
    if (message.type() === "error" && !/Unsafe attempt to load URL|Failed to load resource/.test(text)) {
      errors.push(text)
    }
  })
  page.on("pageerror", (error) => {
    // Firefox reports a file that is not well-formed as an error of the page
    if (!String(error).includes("XML Parsing Error")) errors.push(String(error))
  })

  const started = Date.now()
  // Firefox replaces the page of a file with a stylesheet, which ends the navigation without a load
  await page
    .goto(pathToFileURL(path.join(SAMPLES_DIR, file)).href, {
      waitUntil: "load",
      timeout: isLimitation ? 5000 : 60_000,
    })
    .catch((error: unknown) => {
      if (!isLimitation) throw error
    })
  const isOurs = await page
    .waitForSelector(`html${SELECTOR.root} ${SELECTOR.tree}`, { timeout: isLimitation ? 1500 : 15_000 })
    .then(() => true)
    .catch(() => false)
  const openMs = Date.now() - started

  if (isLimitation || !isOurs) {
    if (isLimitation) check("extension does not run (known browser limitation)", !isOurs)
    else check("view built", false)
    check("no script errors", errors.length === 0, errors.join(" | "))
    await page.screenshot({ path: shot("light") })
    await page.close()
    return
  }
  check("view built", true)

  const info = await page.evaluate(
    (s) => ({
      stats: document.querySelector(s.stats)?.textContent ?? "",
      banner: document.querySelector(s.errorBanner)?.textContent ?? null,
      stop: document.querySelector(s.readingStopped) !== null,
      title: document.title,
      lines: document.querySelectorAll(`${s.tree} ${s.line}`).length,
    }),
    SELECTOR,
  )
  console.log(`    ${info.stats} · opened in ${openMs} ms · ${info.lines} lines drawn`)
  check("tab title is the file name", info.title === file, info.title)

  if (!expected.ok) {
    check("error banner shown", info.banner !== null)
    check(
      "banner names the right line",
      info.banner !== null && (expected.line === null || info.banner.includes(`Line ${expected.line},`)),
      `expected line ${expected.line}, banner: ${info.banner}`,
    )
    const readable = !/Nothing before the error could be read|file is empty/i.test(info.banner ?? "")
    if (readable && format.stopsAtError) check("'reading stopped' marker shown", info.stop)
  } else {
    check("no error banner", info.banner === null, info.banner ?? "")
    const [one, many] = format.noun
    const want = `${expected.entries.toLocaleString("en-US")} ${expected.entries === 1 ? one : many} · depth ${expected.depth}`
    check("element count and depth", info.stats === want, `expected "${want}", got "${info.stats}"`)
  }

  await emulateColorScheme(page, "light")
  await page.screenshot({ path: shot("light") })
  await emulateColorScheme(page, "dark")
  await page.screenshot({ path: shot("dark") })
  await emulateColorScheme(page, "light")

  // Folding. Expand all answers at once and draws what is far off screen in the background.
  const expandStarted = Date.now()
  await clickAction(page, "expand-all")
  const expandMs = Date.now() - expandStarted
  const drawnAll = await page
    .waitForFunction(
      (s) => document.querySelector(`${s.tree} ${s.placeholder}`) === null,
      { timeout: 30_000 },
      SELECTOR,
    )
    .then(() => true)
    .catch(() => false)
  check("Expand all draws everything in the background", drawnAll)
  const drawAllMs = Date.now() - expandStarted
  // Elements inside an xml:space="preserve" block are drawn inline, not as blocks of their own.
  const drawn = await page.evaluate(
    (s) =>
      document.querySelectorAll(`${s.tree} ${s.element}`).length +
      document.querySelectorAll(`${s.tree} ${s.verbatim} > ${s.openingLine} > ${s.tagName}`).length -
      document.querySelectorAll(`${s.tree} ${s.verbatim}`).length,
    SELECTOR,
  )
  const folded = await page.evaluate((s) => document.querySelectorAll(`${s.tree} ${s.folded}`).length, SELECTOR)
  // A YAML list item can hold the first key of its map on its line, so entries and blocks differ there.
  if (expected.ok && isXml) {
    check("Expand all draws every element", drawn === expected.entries, `${drawn} of ${expected.entries}`)
  }
  check("Expand all leaves nothing folded", folded === 0, `${folded} folded`)
  if (expandMs > 300) console.log(`    Expand all took ${expandMs} ms`)
  if (drawAllMs > 3000) console.log(`    Drawing everything after Expand all took ${drawAllMs} ms`)
  if (expected.ok && expected.entries < 400) await page.screenshot({ path: shot("expanded"), fullPage: true })

  // Long values are shortened behind a badge, embedded files get Open and Save
  const longValues = await page.evaluate((s) => {
    const badge = document.querySelector<HTMLElement>(`${s.tree} ${s.more}`)
    const attachments = Array.from(document.querySelectorAll(`${s.tree} ${s.attachment}`), (box) => ({
      open: box.querySelector('[data-action="open-attachment"]') !== null,
      save: box.querySelector('[data-action="save-attachment"]') !== null,
    }))
    if (!badge) return { badges: 0, attachments, expanded: false }
    const line = badge.closest(s.line)
    const hidden = Number(/[\d,]+/.exec(badge.title)?.[0].replace(/,/g, ""))
    const before = line?.textContent.length ?? 0
    const label = badge.textContent.length
    badge.click()
    const after = line?.textContent.length ?? 0
    return { badges: 1, attachments, expanded: !badge.isConnected && after === before - label + hidden }
  }, SELECTOR)
  if (file === "einvoice-xrechnung-ubl-large.xml") {
    check("a long value is shortened", longValues.badges === 1)
    check("clicking its badge shows the rest", longValues.expanded)
    check(
      "embedded files can be opened and saved",
      longValues.attachments.length === 2 && longValues.attachments.every((a) => a.open && a.save),
      JSON.stringify(longValues.attachments),
    )

    // Hide long values leaves only the badge, also in Source view, and search still finds what it hides
    await clickAction(page, "hide-long-values")
    const hiding = await page.evaluate((s) => {
      const badge = document.querySelector(`${s.tree} ${s.more}`)
      return {
        label: badge?.textContent ?? "",
        line: badge?.closest(s.line)?.textContent ?? "",
        pressed: document.querySelector('[data-action="hide-long-values"]')?.getAttribute("aria-pressed") ?? "",
      }
    }, SELECTOR)
    check(
      "Hide long values shows only the badge",
      hiding.pressed === "true" && hiding.label.endsWith("hidden") && hiding.line.startsWith("… "),
      JSON.stringify(hiding),
    )
    await clickAction(page, "view-source")
    await sleep(100)
    const hiddenInSource = await page.evaluate(
      (s) => document.querySelectorAll(`${s.source} ${s.more}`).length,
      SELECTOR,
    )
    check("Source view hides the long line too", hiddenInSource === 1, String(hiddenInSource))
    await clickAction(page, "view-formatted")
    await sleep(100)
    const deepInValue = "aPZoZW52ZXJzdGVsbGJhciAgOTg3"
    await page.click(SELECTOR.searchInput)
    await page.keyboard.type(deepInValue)
    await page.keyboard.press("Enter")
    const foundHidden = await page.evaluate((s) => document.querySelector(s.currentMatch)?.textContent ?? "", SELECTOR)
    check("search shows a match inside a hidden value", foundHidden.includes(deepInValue))
    await page.keyboard.press("Escape")
    await clickAction(page, "hide-long-values")
    const shownAgain = await page.evaluate(
      (s) => document.querySelector(`${s.tree} ${s.more}`)?.textContent ?? "",
      SELECTOR,
    )
    check("switching it off shows the start again", shownAgain.includes(" more"), shownAgain)
  }

  await clickAction(page, "collapse-all")
  check("Collapse all folds the top level", (await countVisible(page, `${SELECTOR.tree} ${SELECTOR.children}`)) === 0)
  await clickAction(page, "level-2")
  const twoLevels = await page.evaluate(
    (s) =>
      Array.from(document.querySelectorAll(`${s.tree} ${s.element}:not(${s.leaf})`)).every((block) => {
        let depth = 0
        let parent = block.parentElement?.closest(s.element)
        while (parent) {
          depth++
          parent = parent.parentElement?.closest(s.element)
        }
        return block.classList.contains(s.folded.slice(1)) === depth >= 2
      }),
    SELECTOR,
  )
  check("Levels 2 unfolds exactly two levels", twoLevels)

  // Hovering an element on one line keeps its parent's tags and guide lit
  const hoverScope = await page.evaluate((s) => {
    const leafLine = document.querySelector<HTMLElement>(`${s.tree} ${s.children} > ${s.leaf} > ${s.openingLine}`)
    if (!leafLine) return null
    leafLine.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }))
    const parent = leafLine.closest(s.children)?.parentElement
    if (!parent) return null
    const lit = parent.classList.contains(s.hoverScope.slice(1))
    document.querySelector(s.tree)?.dispatchEvent(new MouseEvent("mouseleave"))
    return lit && !parent.classList.contains(s.hoverScope.slice(1))
  }, SELECTOR)
  if (hoverScope !== null) check("hovering a one-line child keeps its parent lit", hoverScope)

  // Selection, breadcrumbs, Copy element
  const selection = await page.evaluate((s) => {
    const opening =
      document.querySelector<HTMLElement>(`${s.tree} ${s.element} ${s.element} ${s.openingLine}`) ??
      document.querySelector<HTMLElement>(`${s.tree} ${s.element} ${s.openingLine}`)
    if (!opening) return null
    opening.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }))
    opening.click()
    // The first breadcrumb stands for the top-level entry the line is in.
    let top = opening.closest(s.element)
    while (top?.parentElement?.closest(s.element)) top = top.parentElement.closest(s.element)
    top?.setAttribute("data-test-top", "")
    return {
      selected: document.querySelector(s.selected) !== null,
      crumbs: Array.from(document.querySelectorAll(s.crumb), (crumb) => crumb.textContent),
      copyEnabled: document.querySelector<HTMLButtonElement>('[data-action="copy-element"]')?.disabled === false,
    }
  }, SELECTOR)
  if (selection) {
    check("clicking a tag selects it", selection.selected)
    check("breadcrumbs show its path", selection.crumbs.length >= 1, JSON.stringify(selection.crumbs))
    check("Copy element is enabled", selection.copyEnabled)
    const jumped = await page.evaluate((s) => {
      document.querySelector<HTMLElement>(s.crumb)?.click()
      return document.querySelector(s.selected) === document.querySelector(`${s.tree} > [data-test-top]`)
    }, SELECTOR)
    check("breadcrumb click selects that entry", jumped)

    // The keys move the selection in the focused tree, and right and left unfold and fold
    await clickAction(page, "level-1")
    await page.focus(SELECTOR.tree)
    const keyState = (): Promise<{
      line: string
      folded: boolean
      foldable: boolean
      top: boolean
      first: string
      last: string
    }> =>
      page.evaluate((s) => {
        const view = document.querySelector(s.selected)
        const shown = Array.from(document.querySelectorAll<HTMLElement>(`${s.tree} ${s.element} > ${s.openingLine}`))
        return {
          line: view?.querySelector(`:scope > ${s.openingLine}`)?.getAttribute("data-line") ?? "",
          folded: view?.classList.contains(s.folded.slice(1)) ?? false,
          foldable: view !== null && !view.classList.contains(s.leaf.slice(1)),
          top: view?.hasAttribute("data-test-top") ?? false,
          first: shown[0]?.getAttribute("data-line") ?? "",
          last:
            shown
              .filter((line) => line.offsetParent !== null)
              .at(-1)
              ?.getAttribute("data-line") ?? "",
        }
      }, SELECTOR)
    const start = await keyState()
    await page.keyboard.press("ArrowDown")
    const down = await keyState()
    check("arrow down selects the next entry", Number(down.line) > Number(start.line), `${start.line} to ${down.line}`)
    if (down.foldable) {
      await page.keyboard.press("ArrowRight")
      const right = await keyState()
      await page.keyboard.press("ArrowLeft")
      const left = await keyState()
      check("arrow right unfolds and left folds again", !right.folded && left.folded, JSON.stringify([right, left]))
    }
    await page.keyboard.press("ArrowLeft")
    check("arrow left goes to the parent", (await keyState()).top)
    await page.keyboard.press("End")
    const end = await keyState()
    check("End selects the last entry shown", end.line === end.last, `${end.line} of ${end.last}`)
    await page.keyboard.press("Home")
    const home = await keyState()
    check("Home selects the first entry", home.line === home.first, `${home.line} of ${home.first}`)
  }

  // Search for the last element's name and wrap back to the last match, which is often folded away
  if (expected.ok) {
    const query = expected.lastName
    await page.click(SELECTOR.searchInput)
    await page.keyboard.type(query)
    await page.keyboard.press("Enter")
    await page.keyboard.down("Shift")
    await page.keyboard.press("Enter")
    await page.keyboard.up("Shift")
    const found = await page.evaluate(
      (s, currentHit) => {
        const line = document.querySelector<HTMLElement>(s.currentMatch)
        return {
          count: document.querySelector(s.searchCounter)?.textContent ?? "",
          visible: line !== null && line.offsetParent !== null,
          text: line?.textContent ?? "",
          highlighted: CSS.highlights.has(currentHit),
        }
      },
      SELECTOR,
      HIGHLIGHT.currentHit,
    )
    const [, at, total] = /^(\d+) of (\d+)$/.exec(found.count) ?? []
    check("search finds matches", Number(total) >= 1, found.count)
    check("Shift+Enter wraps to the last match", at === total, found.count)
    check("the match is unfolded and visible", found.visible)
    check("the match line contains the query", found.text.toLowerCase().includes(query.toLowerCase()), found.text)
    check("the match is highlighted", found.highlighted)
    await page.screenshot({ path: shot("search") })

    // The mark of the current match sits where its line is on the page, also when lines wrap
    const placed = await page
      .waitForFunction(
        (s) =>
          document.querySelector(s.searchMarkCurrent) !== null ||
          document.querySelector<HTMLElement>(s.searchMarks)?.hidden,
        { timeout: 3000 },
        SELECTOR,
      )
      .then(() =>
        page.evaluate((s) => {
          const mark = document.querySelector<HTMLElement>(s.searchMarkCurrent)
          const line = document.querySelector(s.currentMatch)
          if (!mark || !line) return null
          const top =
            ((line.getBoundingClientRect().top + window.scrollY) / document.documentElement.scrollHeight) * 100
          return { mark: parseFloat(mark.style.top), line: top }
        }, SELECTOR),
      )
      .catch(() => undefined)
    if (placed !== null) {
      check(
        "the current match is marked where its line is",
        placed !== undefined && Math.abs(placed.mark - placed.line) < 0.2,
        JSON.stringify(placed),
      )
    }

    // The lines far down the list of products are written in the background, every one of them
    if (file === "large-catalog.xml") {
      const allWritten = await page
        .waitForFunction(() => document.querySelector(".xb-tree .xb-unwritten") === null, { timeout: 10_000 })
        .then(
          () => true,
          () => false,
        )
      const empty = await page.$$eval(".xb-opening-line", (lines) => lines.filter((line) => !line.textContent).length)
      check("every line of a long list is written", allWritten && empty === 0, `${empty} empty`)
    }

    // Quick steps with smooth scrolling on go to each match at once, so the page stays still afterwards
    if (file === "large-catalog.xml" && canEmulateMedia) {
      await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }])
      const steps = await page.evaluate(async (s) => {
        const button = document.querySelector<HTMLElement>('[data-action="search-next"]')
        for (let step = 0; step < 10; step++) {
          button?.click()
          await new Promise((resolve) => setTimeout(resolve, 50))
        }
        const box = document.querySelector(s.currentMatch)?.getBoundingClientRect()
        const scrolledTo = window.scrollY
        await new Promise((resolve) => setTimeout(resolve, 800))
        return {
          inView: box !== undefined && box.top >= 0 && box.bottom <= window.innerHeight,
          moved: window.scrollY - scrolledTo,
        }
      }, SELECTOR)
      await emulateColorScheme(page, "light")
      check("quick steps keep up with the current match", steps.inView, JSON.stringify(steps))
      check("after quick steps the page stays still", steps.moved === 0, JSON.stringify(steps))

      // The strip next to the scrollbar marks the matches, and a click on a mark goes to its match
      const marks = await page.evaluate((s) => {
        const all = [...document.querySelectorAll<HTMLElement>(s.searchMark)]
        const target = all[Math.floor(all.length / 2)]
        target?.click()
        return {
          shown: document.querySelector<HTMLElement>(s.searchMarks)?.hidden === false,
          count: all.length,
          current: document.querySelectorAll(s.searchMarkCurrent).length,
          index: Number(target?.dataset["index"]),
          title: target?.title.replace(/,/g, ""),
          counter: document.querySelector(s.searchCounter)?.textContent ?? "",
          line: document.querySelector<HTMLElement>(s.currentMatch)?.dataset["line"],
        }
      }, SELECTOR)
      check("the matches are marked next to the scrollbar", marks.shown && marks.count > 10, JSON.stringify(marks))
      check("one mark stands for the current match", marks.current === 1, JSON.stringify(marks))
      check("a click on a mark goes to its match", marks.counter.startsWith(`${marks.index + 1} of `), marks.counter)
      check("the mark says the line of its match", marks.title === `Line ${marks.line}`, JSON.stringify(marks))
      // The marks follow the tree in the next animation frame, which can take a while on a slow machine
      const waitFor = (test: (s: typeof SELECTOR) => boolean): Promise<boolean> =>
        page.waitForFunction(test, { timeout: 3000 }, SELECTOR).then(
          () => true,
          () => false,
        )
      await page.bringToFront()
      await clickAction(page, "collapse-all")
      const hidden = await waitFor((s) => document.querySelector<HTMLElement>(s.searchMarks)?.hidden === true)
      check("without a scrollbar there are no marks", hidden)
      await clickAction(page, "level-1")
      await waitFor((s) => document.querySelector(s.searchMarkCurrent) !== null)
      const folded = await page.evaluate((s) => {
        const mark = document.querySelector<HTMLElement>(s.searchMarkCurrent)
        let outermost: Element | null = null
        for (
          let block = document.querySelector(s.currentMatch)?.closest(s.element);
          block;
          block = block.parentElement?.closest(s.element)
        ) {
          if (block.matches(s.folded)) outermost = block
        }
        const line = outermost?.querySelector(`:scope > ${s.openingLine}`)
        const page = document.documentElement
        const top = line ? ((line.getBoundingClientRect().top + window.scrollY) / page.scrollHeight) * 100 : NaN
        return { mark: parseFloat(mark?.style.top ?? ""), line: top }
      }, SELECTOR)
      check(
        "a match in a folded entry is marked at the entry's line",
        Math.abs(folded.mark - folded.line) < 0.2,
        JSON.stringify(folded),
      )
      await clickAction(page, "search-next")
    }

    // Copy XPath or Copy path of the matched entry
    const selectedName = await page.evaluate((s) => {
      const line = document.querySelector<HTMLElement>(`${s.currentMatch}${s.openingLine}`)
      if (!line) return null
      line.click()
      if (!line.parentElement?.classList.contains(s.selected.slice(1))) line.click()
      const opening = document.querySelector(`${s.selected} > ${s.openingLine}`)
      const prefix = opening?.querySelector(`:scope > ${s.prefix}`)?.textContent ?? ""
      return prefix + (opening?.querySelector(`:scope > ${s.tagName}`)?.textContent ?? "")
    }, SELECTOR)
    if (selectedName !== null) {
      await clickAction(page, "copy-path")
      await sleep(150)
      const xpath = await readClipboard(page)
      const target = await format.resolvePath(raw, xpath)
      if (isXml) {
        check("Copy XPath points at exactly one element", target.count === 1, `${xpath} matched ${target.count}`)
        check("Copy XPath points at the selected element", target.name === selectedName, `${xpath}: ${target.name}`)
      } else {
        check("Copy path points at an entry", target.count >= 1, `${xpath} matched ${target.count}`)
      }

      // Paste that XPath into the search box with everything folded: Enter goes back to the element
      await page.keyboard.press("Escape")
      await clickAction(page, "collapse-all")
      await page.click(SELECTOR.searchInput)
      await page.keyboard.down("Control")
      await page.keyboard.press("a")
      await page.keyboard.press("v")
      await page.keyboard.up("Control")
      await sleep(300)
      const beforeEnter = await page.$eval(SELECTOR.searchCounter, (counter) => counter.textContent)
      check("a pasted path waits for Enter", beforeEnter === "", beforeEnter)
      await page.keyboard.press("Enter")
      const pasted = await page.evaluate(
        (s) => ({
          counter: document.querySelector(s.searchCounter)?.textContent ?? "",
          visible:
            (document.querySelector<HTMLElement>(`${s.selected} > ${s.openingLine}`)?.offsetParent ?? null) !== null,
        }),
        SELECTOR,
      )
      check("a pasted path is found", pasted.counter === "Found", pasted.counter)
      check("a pasted path selects and shows its element", pasted.visible)
      await clickAction(page, "copy-path")
      await sleep(150)
      const again = await readClipboard(page)
      check("a pasted path selects the same element", again === xpath, `${xpath} became ${again}`)
      await page.click(SELECTOR.searchInput)
      await page.keyboard.down("Control")
      await page.keyboard.press("a")
      await page.keyboard.up("Control")
      await page.keyboard.type(format.missingPath)
      await page.keyboard.press("Enter")
      const missing = await page.evaluate((s) => document.querySelector(s.searchCounter)?.textContent ?? "", SELECTOR)
      check("a path that matches nothing says so", missing === "Not found", missing)
    }

    // The switches for case, whole words and regular expressions
    if (file === "einvoice-ubl-simple.xml") {
      const counterFor = async (text: string): Promise<string> => {
        await page.$eval(
          SELECTOR.searchInput,
          (input, value) => {
            ;(input as HTMLInputElement).value = value
            input.dispatchEvent(new InputEvent("input"))
          },
          text,
        )
        await page.focus(SELECTOR.searchInput)
        await page.keyboard.press("Enter")
        return page.$eval(SELECTOR.searchCounter, (counter) => counter.textContent)
      }
      const total = (counter: string): number => Number(/of (\d+)/.exec(counter)?.[1] ?? 0)
      const anyCase = total(await counterFor("invoice"))
      await page.keyboard.type("x")
      const edited = await page.$eval(SELECTOR.searchCounter, (counter) => counter.textContent)
      check("changing the text clears the last search", edited === "", edited)
      await clickAction(page, "search-caseSensitive")
      const sameCase = total(await counterFor("invoice"))
      await clickAction(page, "search-caseSensitive")
      check("Match case finds fewer lines", sameCase > 0 && sameCase < anyCase, `${sameCase} of ${anyCase}`)
      const partOfWords = total(await counterFor("id"))
      await clickAction(page, "search-wholeWord")
      const wholeWords = total(await counterFor("id"))
      await clickAction(page, "search-wholeWord")
      check(
        "Match whole word finds fewer lines",
        wholeWords > 0 && wholeWords < partOfWords,
        `${wholeWords} of ${partOfWords}`,
      )
      await clickAction(page, "search-regex")
      const dates = await counterFor(String.raw`<cbc:\w+Date>`)
      const invalid = await counterFor("(cbc")
      await clickAction(page, "search-regex")
      check("a regular expression finds the four dates", dates === "1 of 4", dates)
      check("a broken regular expression says so", invalid === "Invalid pattern", invalid)
      await counterFor("")
    }

    // Resting the pointer on a prefix shows the namespace it stands for
    if (file === "einvoice-ubl-simple.xml") {
      await page.evaluate(() => {
        window.scrollTo({ top: 0, behavior: "instant" })
      })
      await page.hover(`${SELECTOR.tree} ${SELECTOR.prefix}`)
      const hint = await page.$eval(SELECTOR.tokenHint, (element) => ({
        text: element.textContent,
        shown: !(element as HTMLElement).hidden && element.getBoundingClientRect().height > 0,
      }))
      check("a prefix shows its namespace", hint.shown && /^xmlns:\w+="urn:oasis:/.test(hint.text), hint.text)
      await page.mouse.move(5, 300)
      const hidden = await page.$eval(SELECTOR.tokenHint, (element) => (element as HTMLElement).hidden === true)
      check("the namespace hint hides when the pointer leaves", hidden)
    }

    // A query that selects several entries counts them, and Enter steps through them
    const queries = QUERIES[file]
    if (queries) {
      await page.click(SELECTOR.searchInput)
      await page.$eval(
        SELECTOR.searchInput,
        (input, value) => {
          ;(input as HTMLInputElement).value = value
          input.dispatchEvent(new InputEvent("input"))
        },
        queries.several,
      )
      const state = (): Promise<{ counter: string; selected: string; hits: number }> =>
        page.evaluate(
          (s) => ({
            counter: document.querySelector(s.searchCounter)?.textContent ?? "",
            selected: document.querySelector(`${s.selected} > ${s.openingLine}`)?.textContent ?? "",
            hits: CSS.highlights.get("xb-hit")?.size ?? 0,
          }),
          SELECTOR,
        )
      const typed = await state()
      check("a typed query waits for Enter", typed.counter === "", typed.counter)
      await page.keyboard.press("Enter")
      const first = await state()
      check("Enter goes to the first entry a query finds", first.counter === `1 of ${queries.count}`, first.counter)
      check("the first entry a query finds is selected", first.selected.includes(queries.name), first.selected)
      check("the entries a query finds are highlighted", first.hits === queries.count, `${first.hits} highlights`)
      await page.keyboard.press("Enter")
      const second = await state()
      check("Enter steps to the next entry a query finds", second.counter === `2 of ${queries.count}`, second.counter)
      await page.keyboard.down("Control")
      await page.keyboard.press("a")
      await page.keyboard.up("Control")
      await page.keyboard.type(queries.one)
      await page.keyboard.press("Enter")
      const one = await state()
      check("a query with a filter finds its entry", one.counter === "Found", one.counter)
      check("a query with a filter selects its entry", one.selected.includes(queries.oneText), one.selected)
      await page.keyboard.press("Escape")
      const cleared = await state()
      check(
        "Escape in the search box clears the search and keeps the selection",
        cleared.counter === "" && cleared.selected.includes(queries.oneText),
        `${cleared.counter} · ${cleared.selected}`,
      )
    }

    await page.keyboard.press("Escape")
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    })
    await page.keyboard.down("Control")
    await page.keyboard.press("f")
    await page.keyboard.up("Control")
    const focused = await page.evaluate(
      (className) => document.activeElement?.classList.contains(className) === true,
      CLASS.searchInput,
    )
    check("Ctrl+F focuses the search box", focused)

    // Moving the caret in the search box must not scroll the page
    await page.keyboard.type("zqxj")
    await page.evaluate(() => {
      window.scrollTo({ top: document.documentElement.scrollHeight / 2, behavior: "instant" })
    })
    const scrolledTo = await page.evaluate(() => window.scrollY)
    for (const key of ["ArrowLeft", "ArrowRight", "Home", "End"] as const) await page.keyboard.press(key)
    await sleep(300)
    const scrolledAfter = await page.evaluate(() => window.scrollY)
    check(
      "arrow keys in the search box leave the page where it is",
      scrolledAfter === scrolledTo,
      `${scrolledTo} became ${scrolledAfter}`,
    )
    await page.keyboard.press("Escape")

    // A tag finds the elements, as the view shows them, and not escaped text that looks like it
    if (file === "atom-feed.xml") {
      await page.click(SELECTOR.searchInput)
      await page.keyboard.type("<p>")
      await page.keyboard.press("Enter")
      const tagSearch = await page.evaluate(
        (s, currentHit) => ({
          count: document.querySelector(s.searchCounter)?.textContent ?? "",
          line: document.querySelector(s.currentMatch)?.textContent ?? "",
          hits: CSS.highlights.get(currentHit)?.size ?? 0,
        }),
        SELECTOR,
        HIGHLIGHT.currentHit,
      )
      check("searching <p> finds the two p elements", tagSearch.count === "1 of 2", tagSearch.count)
      check(
        "the tag is highlighted on its line",
        tagSearch.line.startsWith("<p>") && tagSearch.hits === 1,
        tagSearch.line,
      )
      await page.keyboard.press("Escape")
    }

    // A star meant as "any text" finds nothing, and the hint offers the search that does
    if (file === "einvoice-xrechnung-ubl-large.xml") {
      await page.click(SELECTOR.searchInput)
      await page.keyboard.type("Stundennachweis*2026")
      await page.keyboard.press("Enter")
      const hint = await page.evaluate(
        (s) => ({
          counter: document.querySelector(s.searchCounter)?.textContent ?? "",
          shown: document.querySelector<HTMLElement>(s.searchHint)?.hidden === false,
          suggestion: document.querySelector('[data-action="use-wildcard"]')?.textContent ?? "",
          count: document.querySelector(s.searchHintCount)?.textContent ?? "",
        }),
        SELECTOR,
      )
      check("a star that finds nothing shows a hint", hint.counter === "No matches" && hint.shown, JSON.stringify(hint))
      check("the hint reads the star as any text", hint.suggestion === "Stundennachweis.*2026", hint.suggestion)
      await clickAction(page, "use-wildcard")
      const used = await page.evaluate(
        (s) => ({
          counter: document.querySelector(s.searchCounter)?.textContent ?? "",
          input: document.querySelector<HTMLInputElement>(s.searchInput)?.value,
          regex: document.querySelector('[data-action="search-regex"]')?.getAttribute("aria-pressed"),
          hidden: document.querySelector<HTMLElement>(s.searchHint)?.hidden === true,
        }),
        SELECTOR,
      )
      check(
        "a click on the hint searches with .* on",
        used.input === hint.suggestion && used.regex === "true" && used.hidden,
        JSON.stringify(used),
      )
      check("it finds as many as the hint said", `1 of ${hint.count}` === `${used.counter} matches`, used.counter)
      await clickAction(page, "search-regex")
      await page.keyboard.press("Escape")
    }
  }

  // Copy (formatted) must parse back to the same XML
  if (expected.ok) {
    const copied = await copyToClipboard(page)
    const back = await describe(copied)
    check("Copy output is well-formed", back.ok, back.ok ? "" : back.error)
    if (back.ok) {
      check(
        "Copy output has the same content",
        back.canon === expected.canon,
        firstDifference(expected.canon, back.canon),
      )
    }
    fs.writeFileSync(path.join(OUT_DIR, `${base}-copy.${extension}`), copied)

    // Each line number points at the same line of the copied text
    const numbered = await page.evaluate((s) => {
      const labels = [s.foldToggle, s.foldedMore, s.foldedClosingTag, s.attachment, s.subLine].join(", ")
      return Array.from(document.querySelectorAll<HTMLElement>(`${s.tree} ${s.line}[data-line]`))
        .filter((line) => line.querySelector(s.more) === null)
        .map((line) => {
          const copy = line.cloneNode(true) as HTMLElement
          for (const label of copy.querySelectorAll(labels)) label.remove()
          return { number: Number(line.dataset["line"]), text: copy.textContent.trim() }
        })
    }, SELECTOR)
    const copiedLines = copied.split("\n")
    const wrong = numbered.filter(({ number, text }) => copiedLines[number - 1]?.trim() !== text)
    check(
      "line numbers match the lines of the copied text",
      numbered.length > 0 && wrong.length === 0,
      wrong
        .slice(0, 2)
        .map(({ number, text }) => `${number}: "${text}" vs "${copiedLines[number - 1]?.trim() ?? ""}"`)
        .join(" | "),
    )

    // Each numbered line in view has a row of its own, empty ones too
    const sharedRows = await page.evaluate((s) => {
      window.scrollTo({ top: 0, behavior: "instant" })
      const tops = Array.from(document.querySelectorAll<HTMLElement>(`${s.tree} [data-line]`), (line) => ({
        number: line.dataset["line"] ?? "",
        box: line.getBoundingClientRect(),
      }))
        .filter(({ box }) => box.width > 0 && box.top >= 0 && box.top < window.innerHeight)
        .map(({ number, box }) => ({ number, top: box.top }))
      return tops.filter((line, index) => index > 0 && line.top === tops[index - 1]?.top).map(({ number }) => number)
    }, SELECTOR)
    check("each numbered line has a row of its own", sharedRows.length === 0, sharedRows.slice(0, 5).join(", "))

    // Copy element on the first top-level entry must give text that parses
    await page.evaluate((s) => {
      const root = document.querySelector(`${s.tree} > ${s.element}`)
      const opening = root?.querySelector<HTMLElement>(s.openingLine)
      opening?.click()
      if (!root?.classList.contains(s.selected.slice(1))) opening?.click()
    }, SELECTOR)
    await clickAction(page, "copy-element")
    await sleep(150)
    const element = await describe(await readClipboard(page))
    check("Copy element output is well-formed", element.ok, element.ok ? "" : element.error)
  }

  // Deep inside a long element, the opening tags around it stay pinned under the toolbar
  if (file === "deep-nesting.xml") {
    await clickAction(page, "expand-all")
    await page.evaluate(() => {
      window.scrollTo({ top: document.documentElement.scrollHeight / 2, behavior: "instant" })
    })
    await sleep(200)
    const pinned = await page.evaluate(
      (s) => Array.from(document.querySelectorAll<HTMLElement>(s.stickyLine), (line) => line.dataset["line"] ?? ""),
      SELECTOR,
    )
    check("sticky headers show the enclosing elements", pinned.length === 5, JSON.stringify(pinned))
    await page.click(SELECTOR.stickyLine)
    await sleep(1500)
    const target = await page.evaluate(
      (s) => document.querySelector<HTMLElement>(`${s.selected} > ${s.openingLine}`)?.dataset["line"] ?? "",
      SELECTOR,
    )
    check("clicking a sticky header goes to its element", target === pinned[0], `${pinned[0] ?? ""} vs ${target}`)
  }

  // Scrolling down past the end of nested elements takes their pinned tags away one by one,
  // innermost first, without coming back in between
  if (file === "invoice-schema.xml") {
    await clickAction(page, "expand-all")
    await sleep(200)
    const counts = await page.evaluate(async (s) => {
      const frames = (): Promise<unknown> =>
        new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const note = Array.from(document.querySelectorAll<HTMLElement>(s.openingLine)).find((line) =>
        line.textContent.includes('name="Note"'),
      )
      const top = document.querySelector(s.toolbar)?.getBoundingClientRect().bottom ?? 0
      if (!note) return []
      const lineHeight = note.getBoundingClientRect().height
      window.scrollTo({ top: note.getBoundingClientRect().top + window.scrollY - top, behavior: "instant" })
      const seen: number[] = []
      for (let moved = 0; moved < 7 * lineHeight; moved += 4) {
        window.scrollBy({ top: 4, behavior: "instant" })
        await frames()
        seen.push(document.querySelectorAll(s.stickyLine).length)
      }
      return seen
    }, SELECTOR)
    check(
      "pinned tags go away one by one while scrolling down",
      counts.length > 0 && counts.every((count, index) => index === 0 || count <= (counts[index - 1] ?? 0)),
      counts.join(","),
    )
  }

  // Source view and Wrap
  await clickAction(page, "view-source")
  await sleep(100)
  const source = await page.evaluate((s) => {
    const pre = document.querySelector<HTMLElement>(s.source)
    return {
      shown: pre !== null && pre.offsetParent !== null,
      text: pre?.textContent ?? "",
      treeHidden: document.querySelector<HTMLElement>(s.tree)?.offsetParent === null,
    }
  }, SELECTOR)
  check("Source view shows the file", source.shown && source.treeHidden && source.text.length > 0 === raw.length > 0)
  if (expected.ok) {
    const sourceBack = await describe(source.text)
    check("Source view text is well-formed", sourceBack.ok, sourceBack.ok ? "" : sourceBack.error)
  }
  await clickAction(page, "view-formatted")
  await clickAction(page, "wrap")
  const noWrap = await page.evaluate(
    (view, className) => document.querySelector(view)?.classList.contains(className) === true,
    SELECTOR.view,
    CLASS.noWrap,
  )
  check("Wrap turns wrapping off", noWrap)
  await clickAction(page, "wrap")

  check("no script errors", errors.length === 0, errors.join(" | "))
  await page.close()
}

/**
 * Changes the settings on the settings page and checks that a file opened afterwards uses them,
 * then resets them.
 *
 * @param browser - The browser with the extension.
 * @param report - Where results go.
 */
async function testSettings(browser: Browser, report: Report): Promise<void> {
  const name = "settings page"
  console.log(name)
  const check = (checkName: string, ok: boolean, detail?: string): void => {
    report.check(name, checkName, ok, detail)
  }
  const errors: string[] = []
  const options = await browser.newPage()
  options.on("pageerror", (error) => errors.push(String(error)))
  if (!(await openExtensionPage(options, "options.html"))) {
    console.log("    skipped: this browser does not let the test open the settings page")
    await options.close()
    return
  }
  await options.waitForSelector(SELECTOR.option)
  await clickAction(options, "indent-4-spaces")
  await clickAction(options, "open-depth-1")
  await options.$eval(`[data-action="long-value-length"]`, (input) => {
    ;(input as HTMLInputElement).value = "5000"
    input.dispatchEvent(new Event("change"))
  })
  await sleep(300)
  const saved = await options.$eval(SELECTOR.savedNote, (note) => note.textContent)
  check("a change is saved", saved === "Saved", saved)
  await options.screenshot({ path: path.join(OUT_DIR, "settings-page-light.png"), fullPage: true })
  await clickAction(options, "theme-dark")
  await clickAction(options, "wrap-lines-off")
  await clickAction(options, "hide-long-values-on")
  await clickAction(options, "pinned-tags-off")
  await sleep(300)
  const pageScheme = await options.evaluate(() => getComputedStyle(document.documentElement).colorScheme)
  check("the settings page takes the chosen theme at once", pageScheme === "dark", pageScheme)
  await options.screenshot({ path: path.join(OUT_DIR, "settings-page-dark.png"), fullPage: true })
  await options.select(`[data-action="language"]`, "de")
  await sleep(300)
  const german = await options.evaluate(() => ({
    lang: document.documentElement.lang,
    heading: document.querySelector("h1")?.textContent ?? "",
    language: document.querySelector<HTMLSelectElement>(`[data-action="language"]`)?.value ?? "",
  }))
  check(
    "the settings page switches to the chosen language at once",
    german.lang === "de" && german.heading === "Einstellungen" && german.language === "de",
    JSON.stringify(german),
  )

  const open = async (): Promise<Page> => {
    const page = await browser.newPage()
    page.on("pageerror", (error) => errors.push(String(error)))
    await page.goto(pathToFileURL(path.join(SAMPLES_DIR, "json-features.json")).href)
    await page.waitForSelector(SELECTOR.tree)
    return page
  }
  const looks = (page: Page): Promise<{ scheme: string; wraps: boolean; pinned: boolean; hides: boolean }> =>
    page.evaluate(
      (s, noWrap) => ({
        scheme: getComputedStyle(document.documentElement).colorScheme,
        wraps: document.querySelector(s.view)?.classList.contains(noWrap) === false,
        pinned: document.querySelector(s.stickyHeaders) !== null,
        hides: document.querySelector('[data-action="hide-long-values"]')?.getAttribute("aria-pressed") === "true",
      }),
      SELECTOR,
      CLASS.noWrap,
    )
  const shown = (page: Page, text: string): Promise<boolean> =>
    page.evaluate(
      (s, text) =>
        Array.from(document.querySelectorAll<HTMLElement>(`${s.tree} ${s.line}`)).some(
          (line) => line.offsetParent !== null && line.textContent.includes(text),
        ),
      SELECTOR,
      text,
    )

  const changed = await open()
  check(
    "a file opens unfolded to the chosen level",
    (await shown(changed, '"strings"')) && !(await shown(changed, '"plain"')),
  )
  check(
    "Copy uses the chosen indentation",
    (await copyToClipboard(changed)).split("\n")[1]?.startsWith('    "strings"') === true,
  )
  await clickAction(changed, "expand-all")
  check("values up to the chosen length are not shortened", (await countVisible(changed, SELECTOR.more)) === 0)
  const changedLooks = await looks(changed)
  check("a file takes the chosen theme", changedLooks.scheme === "dark", changedLooks.scheme)
  check("lines do not wrap with Wrap long lines off", !changedLooks.wraps)
  check("no tags are pinned with Pinned tags off", !changedLooks.pinned)
  check("long values start hidden with Hide long values on", changedLooks.hides)
  const changedSource = await changed.$eval(`[data-action="view-source"]`, (button) => button.textContent)
  check("a file is shown in the chosen language", changedSource === "Quelltext", changedSource)
  await changed.close()

  await clickAction(options, "reset-settings")
  await sleep(300)
  const reset = await open()
  check(
    "after a reset Copy indents by two spaces again",
    (await copyToClipboard(reset)).split("\n")[1]?.startsWith('  "strings"') === true,
  )
  await clickAction(reset, "expand-all")
  check("after a reset long values are shortened again", (await countVisible(reset, SELECTOR.more)) === 1)
  const resetLooks = await looks(reset)
  check("after a reset the theme follows the system", resetLooks.scheme === "light dark", resetLooks.scheme)
  check("after a reset lines wrap and tags are pinned", resetLooks.wraps && resetLooks.pinned)
  check("after a reset long values show their start", !resetLooks.hides)
  const resetSource = await reset.$eval(`[data-action="view-source"]`, (button) => button.textContent)
  check("after a reset a file is shown in the browser's language", resetSource === "Source", resetSource)
  await reset.close()
  await options.close()
  check("no script errors", errors.length === 0, errors.join(" | "))
}

/**
 * Runs searches in two files and checks that the empty search box offers them again, that an
 * earlier search runs with its switches, that entries can be removed, and that the settings
 * page clears the history and can turn it off.
 *
 * @param browser - The browser with the extension.
 * @param report - Where results go.
 */
async function testSearchHistory(browser: Browser, report: Report): Promise<void> {
  const name = "search history"
  console.log(name)
  const check = (checkName: string, ok: boolean, detail?: string): void => {
    report.check(name, checkName, ok, detail)
  }
  const errors: string[] = []
  const options = await browser.newPage()
  options.on("pageerror", (error) => errors.push(String(error)))
  if (!(await openExtensionPage(options, "options.html"))) {
    console.log("    skipped: this browser does not let the test open the settings page")
    await options.close()
    return
  }
  await options.waitForSelector(SELECTOR.option)
  await clickAction(options, "clear-search-history")

  const open = async (file: string): Promise<Page> => {
    const page = await browser.newPage()
    page.on("pageerror", (error) => errors.push(String(error)))
    await page.goto(pathToFileURL(path.join(SAMPLES_DIR, file)).href)
    await page.waitForSelector(SELECTOR.tree)
    await sleep(200)
    return page
  }
  const search = async (page: Page, text: string): Promise<void> => {
    await page.click(SELECTOR.searchInput, { count: 3 })
    await page.keyboard.type(text)
    await page.keyboard.press("Enter")
    await sleep(100)
  }
  const offered = async (page: Page): Promise<{ texts: string[]; heading: string }> => {
    await page.$eval(SELECTOR.searchInput, (input) => {
      ;(input as HTMLInputElement).blur()
      ;(input as HTMLInputElement).value = ""
    })
    await page.click(SELECTOR.searchInput)
    await sleep(100)
    return page.evaluate(
      (s) => ({
        texts: Array.from(
          document.querySelectorAll(`${s.history}:not([hidden]) ${s.historyText}`),
          (e) => e.textContent,
        ),
        heading: document.querySelector(`${s.history}:not([hidden]) ${s.historyHeading}`)?.textContent ?? "",
      }),
      SELECTOR,
    )
  }

  const first = await open("einvoice-ubl-simple.xml")
  await search(first, "Seller")
  await clickAction(first, "search-regex")
  await search(first, "cbc:I[D]")
  await clickAction(first, "search-regex")
  await first.reload()
  await first.waitForSelector(SELECTOR.tree)
  await sleep(200)
  const own = await offered(first)
  check(
    "the empty search box offers the file's searches, newest first",
    own.texts.join() === "cbc:I[D],Seller",
    own.texts.join(),
  )
  await first.screenshot({ path: path.join(OUT_DIR, "search-history.png") })
  await first.keyboard.press("ArrowDown")
  await first.keyboard.press("Enter")
  const rerun = await first.evaluate(
    (s) => ({
      value: document.querySelector<HTMLInputElement>(s.searchInput)?.value ?? "",
      counter: document.querySelector(s.searchCounter)?.textContent ?? "",
      regex: document.querySelector('[data-action="search-regex"]')?.getAttribute("aria-pressed") ?? "",
    }),
    SELECTOR,
  )
  check("Enter runs an earlier search", rerun.value === "cbc:I[D]" && /^1 of \d+$/.test(rerun.counter), rerun.counter)
  check("an earlier search runs with its switches", rerun.regex === "true", rerun.regex)
  await first.close()

  const second = await open("sample.xml")
  const elsewhere = await offered(second)
  check("searches of other files are offered", elsewhere.heading === "Recent in other files", elsewhere.heading)
  check("searches of other files are listed", elsewhere.texts.join() === "cbc:I[D],Seller", elsewhere.texts.join())
  await second.click(`${SELECTOR.historyOption} [data-action="remove-search"]`)
  await sleep(200)
  const removed = await second.$$eval(SELECTOR.historyText, (texts) => texts.map((text) => text.textContent).join())
  check("a search can be removed from the list", removed === "Seller", removed)
  await second.close()

  await openExtensionPage(options, "options.html")
  await options.waitForSelector(SELECTOR.option)
  await sleep(200)
  const stored = await options.$eval(
    '[data-action="clear-search-history"]',
    (button) => button.closest("section")?.textContent ?? "",
  )
  check("the settings page counts the stored searches", stored.includes("1 search in 1 file is stored"), stored)
  await clickAction(options, "clear-search-history")
  await sleep(200)
  const cleared = await open("einvoice-ubl-simple.xml")
  const none = await offered(cleared)
  check("the settings page clears the history", none.texts.length === 0, none.texts.join())
  await cleared.close()

  await clickAction(options, "remember-searches-off")
  await sleep(200)
  const perFileOff = await options.$eval(
    '[data-action="searches-per-file"]',
    (input) => (input as HTMLInputElement).disabled,
  )
  check("the number of searches per file is off while searches are not remembered", perFileOff)
  const off = await open("einvoice-ubl-simple.xml")
  await search(off, "Seller")
  await off.close()
  await openExtensionPage(options, "options.html")
  await options.waitForSelector(SELECTOR.option)
  await sleep(200)
  const notStored = await options.$eval(
    '[data-action="clear-search-history"]',
    (button) => button.closest("section")?.textContent ?? "",
  )
  check("nothing is stored with Remember searches off", notStored.includes("No searches are stored"), notStored)
  await clickAction(options, "reset-settings")
  await sleep(200)
  await options.close()
  check("no script errors", errors.length === 0, errors.join(" | "))
}

/** Entries whose text Copy text is checked on: the first match of a search, and its text. */
const COPY_TEXT_CASES = [
  { file: "doctype-entities.xml", search: "Crime", text: "Crime & Punishment" },
  { file: "json-features.json", search: '"escapes"', text: 'Tab\tquote " backslash \\ slash / line\nbreak' },
  { file: "github-workflow.yml", search: "run: |", text: "bun run lint\nbun run test:unit\n" },
  { file: "github-workflow.yml", search: "run: >-", text: 'bun run build && node tests/e2e.ts --browser "$BROWSER"' },
  { file: "github-workflow.yml", search: "actions/checkout", text: "actions/checkout@v4" },
  { file: "github-workflow.yml", search: "steps:", text: null },
] as const

/**
 * Selects entries in a few samples and checks what Copy text gives: references, escapes and
 * block scalars resolved, and nothing for entries that hold others.
 *
 * @param browser - The browser with the extension.
 * @param report - Where results go.
 */
async function testCopyText(browser: Browser, report: Report): Promise<void> {
  const name = "copy text"
  console.log(name)
  const errors: string[] = []
  for (const { file, search, text } of COPY_TEXT_CASES) {
    const page = await browser.newPage()
    page.on("pageerror", (error) => errors.push(String(error)))
    await page.goto(pathToFileURL(path.join(SAMPLES_DIR, file)).href)
    await page.waitForSelector(SELECTOR.tree)
    await page.click(SELECTOR.searchInput)
    await page.keyboard.type(search)
    await page.keyboard.press("Enter")
    await page.evaluate(
      (s) => document.querySelector<HTMLElement>(`${s.currentMatch}${s.openingLine}`)?.click(),
      SELECTOR,
    )
    const { disabled, title } = await page.$eval('[data-action="copy-text"]', (button) => ({
      disabled: (button as HTMLButtonElement).disabled,
      title: (button as HTMLButtonElement).title,
    }))
    if (text === null) {
      report.check(name, `${file}: ${search} has no text of its own`, disabled)
      report.check(name, `${file}: ${search} says why Copy text is off`, title.includes("no text of its own"), title)
    } else {
      const copied = disabled ? "" : (await copyToClipboard(page, "copy-text")).replace(/\r\n/g, "\n")
      report.check(name, `${file}: ${search} copies its text`, copied === text, JSON.stringify(copied))
    }
    await page.close()
  }

  // Copy as JSON or YAML gives the same data: the whole file in the toolbar, the selected entry below
  const open = async (file: string): Promise<Page> => {
    const page = await browser.newPage()
    page.on("pageerror", (error) => errors.push(String(error)))
    await page.goto(pathToFileURL(path.join(SAMPLES_DIR, file)).href)
    await page.waitForSelector(SELECTOR.tree)
    return page
  }
  const k8s = fs.readFileSync(path.join(SAMPLES_DIR, "kubernetes-app.yaml"), "utf8")
  const k8sData = parseAllDocuments(k8s).map((document) => document.toJS() as unknown)
  const yamlPage = await open("kubernetes-app.yaml")
  const entryButtonOff = await yamlPage.$eval(
    '[data-action="copy-converted"]',
    (button) => (button as HTMLButtonElement).disabled,
  )
  report.check(name, "Copy as JSON for an entry waits for a selection", entryButtonOff)
  const asJson = await copyToClipboard(yamlPage, "copy-file-converted")
  report.check(
    name,
    "Copy as JSON gives every document of the file",
    JSON.stringify(JSON.parse(asJson)) === JSON.stringify(k8sData),
    asJson.slice(0, 200),
  )
  await yamlPage.click(SELECTOR.searchInput)
  await yamlPage.keyboard.type("containers:")
  await yamlPage.keyboard.press("Enter")
  await yamlPage.evaluate(
    (s) => document.querySelector<HTMLElement>(`${s.currentMatch}${s.openingLine}`)?.click(),
    SELECTOR,
  )
  const element = parseAllDocuments(await copyToClipboard(yamlPage, "copy-element"))[0]?.toJS() as unknown
  const entryAsJson = await copyToClipboard(yamlPage, "copy-converted")
  report.check(
    name,
    "Copy as JSON gives the selected entry",
    JSON.stringify(JSON.parse(entryAsJson)) === JSON.stringify(Object.values(element ?? {})[0]),
    entryAsJson.slice(0, 200),
  )
  await yamlPage.close()
  const api = fs.readFileSync(path.join(SAMPLES_DIR, "api-response.json"), "utf8")
  const jsonPage = await open("api-response.json")
  const asYaml = await copyToClipboard(jsonPage, "copy-file-converted")
  report.check(
    name,
    "Copy as YAML gives the same data",
    JSON.stringify(parseAllDocuments(asYaml)[0]?.toJS()) === JSON.stringify(JSON.parse(api)),
    asYaml.slice(0, 200),
  )
  await jsonPage.close()
  for (const file of ["broken-json-trailing-comma.json", "broken-yaml-indentation.yaml"]) {
    const broken = await open(file)
    const offWithReason = await broken.$$eval('[data-action^="copy-"][data-action$="converted"]', (buttons) =>
      buttons.map(
        (button) =>
          (button as HTMLButtonElement).disabled && (button as HTMLButtonElement).title.includes("has an error"),
      ),
    )
    report.check(
      name,
      `${file}: both Copy as buttons are off and say why`,
      offWithReason.length === 2 && offWithReason.every(Boolean),
      String(offWithReason),
    )
    await broken.close()
  }
  report.check(name, "no script errors", errors.length === 0, errors.join(" | "))
}

/** What a tab of the workspace shows, as the test reads it. */
interface TabInfo {
  readonly label: string
  readonly selected: boolean
  readonly pinned: boolean
  readonly mark: string
}

/**
 * Opens the workspace and checks its tabs: restoring stored tabs, switching, the menu, pinning,
 * renaming, moving and closing, a file that is gone, dropped files and a second workspace.
 *
 * @param browser - The browser with the extension.
 * @param report - Collects the results.
 */
async function testWorkspace(browser: Browser, report: Report): Promise<void> {
  const name = "workspace"
  console.log(name)
  if ((await browser.version()).toLowerCase().startsWith("firefox")) {
    console.log("    skipped: Firefox does not let the workspace read files by their address")
    return
  }
  const check = (checkName: string, ok: boolean, detail?: string): void => {
    report.check(name, checkName, ok, detail)
  }
  const errors: string[] = []
  const page = await browser.newPage()
  page.on("pageerror", (error) => errors.push(String(error)))
  if (!(await openExtensionPage(page, "workspace.html"))) {
    console.log("    skipped: this browser does not let the test open the workspace")
    await page.close()
    return
  }
  await page.waitForSelector(SELECTOR.workspaceEmpty)
  check("an empty workspace says how to open files", (await countVisible(page, SELECTOR.workspaceEmpty)) === 1)

  const tabs = (): Promise<TabInfo[]> =>
    page.$$eval(
      SELECTOR.tab,
      (elements, labelSelector) =>
        elements.map((tab) => ({
          label: tab.querySelector(labelSelector)?.textContent ?? "",
          selected: tab.getAttribute("aria-selected") === "true",
          pinned: (tab as HTMLElement).dataset["pinned"] === "true",
          mark: (tab as HTMLElement).dataset["mark"] ?? "",
        })),
      SELECTOR.tabLabel,
    )
  const labels = async (): Promise<string> => (await tabs()).map(({ label }) => label).join(", ")
  const shownFile = (): Promise<string> =>
    page.$eval(`${SELECTOR.view}:not([hidden]) ${SELECTOR.fileName}`, (element) => element.textContent).catch(() => "")
  const stored = (): Promise<unknown> =>
    page.evaluate(async () => (await chrome.storage.local.get("workspace"))["workspace"])
  const tabElement = async (label: string): Promise<string> => {
    const index = (await tabs()).findIndex((tab) => tab.label === label)
    return `${SELECTOR.tab}:nth-child(${String(index + 1)})`
  }
  const sample = (file: string): string => pathToFileURL(path.join(SAMPLES_DIR, file)).href
  const urlTab = (id: string, file: string, pinned = false): object => ({
    id,
    name: file,
    location: { kind: "url", url: sample(file) },
    pinned,
  })

  await page.evaluate(
    async (workspace) => {
      await chrome.storage.local.set({ workspace })
    },
    {
      tabs: [
        urlTab("a", "api-response.json", true),
        urlTab("b", "sample.xml"),
        urlTab("c", "yaml-features.yaml"),
        urlTab("d", "missing-file.xml"),
      ],
      activeId: "b",
    },
  )
  await page.reload()
  await page.waitForSelector(`${SELECTOR.view}:not([hidden]) ${SELECTOR.tree}`)
  const restored = await tabs()
  check(
    "the stored tabs come back, pinned first",
    (await labels()) === "api-response.json, sample.xml, yaml-features.yaml, missing-file.xml" &&
      restored.map(({ pinned }) => pinned).join() === "true,false,false,false",
    await labels(),
  )
  check("the stored tab in front shows its file", (await shownFile()) === "sample.xml", await shownFile())
  check("the page is named after the tab in front", (await page.title()) === "sample.xml", await page.title())
  check("only the tab in front was read", (await page.$$(SELECTOR.view)).length === 1)
  // Chromium gives extension pages a font of its own, which must not reach the lines of a file
  const lineFont = await page.$eval(`${SELECTOR.view}:not([hidden]) ${SELECTOR.line}`, (line) => {
    const { fontFamily, fontSize } = getComputedStyle(line)
    const codeFont = getComputedStyle(document.documentElement).getPropertyValue("--font-code").trim()
    const codeSize = getComputedStyle(document.documentElement).getPropertyValue("--text-md").trim()
    return { ok: fontFamily === codeFont && fontSize === codeSize, font: `${fontSize} ${fontFamily}` }
  })
  check("the lines of the file in front use the code font", lineFont.ok, lineFont.font)
  await page.screenshot({ path: path.join(OUT_DIR, "workspace.png") })

  const shownFileIs = (file: string): Promise<unknown> =>
    page.waitForFunction(
      (selector, expected) => document.querySelector(selector)?.textContent === expected,
      {},
      `${SELECTOR.view}:not([hidden]) ${SELECTOR.fileName}`,
      file,
    )
  await page.click(await tabElement("yaml-features.yaml"))
  await shownFileIs("yaml-features.yaml")
  check("a click brings a tab to the front", (await shownFile()) === "yaml-features.yaml", await shownFile())
  check("the other tab's view is kept but hidden", (await countVisible(page, SELECTOR.view)) === 1)
  await page.keyboard.down("Control")
  await page.keyboard.press("f")
  await page.keyboard.up("Control")
  const focusedShown = await page.evaluate(
    (view) => document.activeElement?.closest<HTMLElement>(view)?.hidden === false,
    SELECTOR.view,
  )
  check("Ctrl+F goes to the search box of the tab in front", focusedShown)

  await page.focus(await tabElement("yaml-features.yaml"))
  await page.keyboard.press("ArrowLeft")
  await sleep(200)
  check("the arrow keys go to the next tab", (await shownFile()) === "sample.xml", await shownFile())

  await page.click(await tabElement("missing-file.xml"))
  await page.waitForSelector(`${SELECTOR.tabMessage}:not([hidden]) h2`)
  const problem = await page.$eval(`${SELECTOR.tabMessage}:not([hidden]) h2`, (title) => title.textContent)
  const missing = (await tabs()).find(({ label }) => label === "missing-file.xml")
  check(
    "a file that is gone says so, and its tab is marked",
    problem === "missing-file.xml can't be read" && missing?.mark === "unreadable",
    `${problem} · ${missing?.mark ?? ""}`,
  )
  await page.focus(await tabElement("missing-file.xml"))
  await page.keyboard.press("Delete")
  await sleep(300)
  check(
    "Delete closes the tab and the one to its left comes to the front",
    (await labels()) === "api-response.json, sample.xml, yaml-features.yaml" &&
      (await tabs()).find(({ selected }) => selected)?.label === "yaml-features.yaml",
    await labels(),
  )

  await page.click(await tabElement("sample.xml"), { button: "right" })
  await page.waitForSelector(`${SELECTOR.menu}:popover-open`)
  check("a right click opens the tab's menu", (await page.$$(`${SELECTOR.menu}:popover-open`)).length === 1)
  await clickAction(page, "pin-tab")
  await sleep(200)
  check(
    "Pin moves the tab to the end of the pinned tabs",
    (await tabs()).map(({ label, pinned }) => `${label}${pinned ? "*" : ""}`).join(", ") ===
      "api-response.json*, sample.xml*, yaml-features.yaml",
    await labels(),
  )

  await page.focus(await tabElement("sample.xml"))
  await page.keyboard.press("F2")
  await page.waitForSelector(SELECTOR.tabRename)
  await page.keyboard.down("Control")
  await page.keyboard.press("a")
  await page.keyboard.up("Control")
  await page.keyboard.type("Order")
  await page.keyboard.press("Enter")
  await sleep(200)
  check("F2 renames a tab", (await labels()) === "api-response.json, Order, yaml-features.yaml", await labels())

  await page.focus(await tabElement("Order"))
  await page.keyboard.down("Control")
  await page.keyboard.down("Shift")
  await page.keyboard.press("ArrowLeft")
  await page.keyboard.up("Shift")
  await page.keyboard.up("Control")
  await sleep(200)
  check(
    "Ctrl+Shift+Left moves a tab",
    (await labels()) === "Order, api-response.json, yaml-features.yaml",
    await labels(),
  )

  await page.evaluate(() => {
    const data = new DataTransfer()
    data.items.add(new File(['{ "dropped": [1, 2] }'], "dropped.json", { type: "application/json" }))
    data.items.add(new File(["just text"], "notes.txt", { type: "text/plain" }))
    document.body.dispatchEvent(new DragEvent("drop", { dataTransfer: data, bubbles: true, cancelable: true }))
  })
  await shownFileIs("dropped.json")
  const notice = await page.$eval(SELECTOR.workspaceNotice, (element) => element.textContent)
  check("a dropped file opens in a new tab in front", (await shownFile()) === "dropped.json", await labels())
  check("a dropped file of another type is left out, with a notice", notice.includes("notes.txt"), notice)

  await page.click(`${await tabElement("yaml-features.yaml")} ${SELECTOR.tabClose}`)
  await sleep(200)
  check("the close button closes a tab", (await labels()) === "Order, api-response.json, dropped.json", await labels())
  const saved = JSON.stringify(await stored())
  check(
    "the tabs are stored with their pins and names, without the dropped file",
    saved.includes('"label":"Order"') && !saved.includes("dropped.json") && !saved.includes("yaml-features"),
    saved,
  )

  await page.click(await tabElement("Order"))
  await page.reload()
  await page.waitForSelector(`${SELECTOR.view}:not([hidden]) ${SELECTOR.tree}`)
  check(
    "after a reload the tabs come back as they were left",
    (await labels()) === "Order, api-response.json" && (await shownFile()) === "sample.xml",
    `${await labels()} · ${await shownFile()}`,
  )

  const second = await browser.newPage()
  await openExtensionPage(second, "workspace.html")
  await second.waitForSelector('[data-action="go-to-workspace"]')
  check("a second workspace offers to go to the first", true)
  const pagesBefore = (await browser.pages()).length
  await second.click('[data-action="go-to-workspace"]')
  await sleep(800)
  check("going there closes the second workspace", (await browser.pages()).length === pagesBefore - 1)

  check("no script errors", errors.length === 0, errors.join(" | "))
  await page.evaluate(async () => {
    await chrome.storage.local.set({ workspace: null })
  })
  await page.close()
}

/** How the row of tabs looks, as `testManyTabs` checks it. */
interface StripLook {
  readonly mode: string
  readonly rows: number
  readonly scrollLeft: number
  readonly overflows: boolean
  readonly frontInView: boolean
  /** The width of the narrowest name of a tab behind, in pixels. */
  readonly narrowestName: number
  /** How many names of tabs behind are cut short. */
  readonly cutNames: number
  readonly toolbarTop: string
  readonly stripHeight: number
}

/**
 * Opens the workspace with more tabs than fit in one row and checks each way of the setting Many
 * tabs, chosen on the settings page while the workspace is open: shrinking with the tab in front
 * in view, the mouse wheel, scrolling and wrapping.
 *
 * @param browser - The browser with the extension.
 * @param report - Collects the results.
 */
async function testManyTabs(browser: Browser, report: Report): Promise<void> {
  const name = "many tabs"
  console.log(name)
  if ((await browser.version()).toLowerCase().startsWith("firefox")) {
    console.log("    skipped: Firefox does not let the workspace read files by their address")
    return
  }
  const check = (checkName: string, ok: boolean, detail?: string): void => {
    report.check(name, checkName, ok, detail)
  }
  const errors: string[] = []
  const page = await browser.newPage()
  page.on("pageerror", (error) => errors.push(String(error)))
  const options = await browser.newPage()
  if (!(await openExtensionPage(page, "workspace.html")) || !(await openExtensionPage(options, "options.html"))) {
    console.log("    skipped: this browser does not let the test open the workspace")
    await page.close()
    await options.close()
    return
  }
  const url = pathToFileURL(path.join(SAMPLES_DIR, "sample.xml")).href
  const tabs = Array.from({ length: 30 }, (_, index) => ({
    id: `t${String(index)}`,
    name: `order-${String(index + 1)}.xml`,
    location: { kind: "url", url },
    pinned: false,
  }))
  await page.evaluate(
    async (workspace) => {
      await chrome.storage.local.set({ workspace })
    },
    { tabs, activeId: "t27" },
  )
  await page.reload()
  await page.waitForSelector(`${SELECTOR.view}:not([hidden]) ${SELECTOR.tree}`)
  await page.bringToFront()
  const look = (): Promise<StripLook> =>
    page.evaluate((s) => {
      const strip = document.querySelector<HTMLElement>(s.tabStrip)
      const list = document.querySelector<HTMLElement>(s.tabList)
      const toolbar = document.querySelector(`${s.view}:not([hidden]) ${s.toolbar}`)
      const front = document.querySelector(`${s.tab}[aria-selected="true"]`)?.getBoundingClientRect()
      const row = list?.getBoundingClientRect()
      const names = Array.from(
        document.querySelectorAll<HTMLElement>(`${s.tab}:not([aria-selected="true"]) ${s.tabLabel}`),
      )
      return {
        mode: strip?.dataset["manyTabs"] ?? "",
        rows: new Set(
          Array.from(document.querySelectorAll(s.tab), (tab) => Math.round(tab.getBoundingClientRect().top)),
        ).size,
        scrollLeft: list?.scrollLeft ?? 0,
        overflows: list ? list.scrollWidth > list.clientWidth : false,
        frontInView:
          front !== undefined && row !== undefined && front.left >= row.left - 1 && front.right <= row.right + 1,
        narrowestName: Math.min(...names.map((label) => label.getBoundingClientRect().width)),
        cutNames: names.filter((label) => label.scrollWidth > label.clientWidth).length,
        toolbarTop: toolbar ? getComputedStyle(toolbar).top : "",
        stripHeight: strip?.offsetHeight ?? 0,
      }
    }, SELECTOR)
  const choose = async (mode: string): Promise<StripLook> => {
    await clickAction(options, `many-tabs-${mode}`)
    await sleep(400)
    return look()
  }

  const shrunk = await look()
  check(
    "after a restore the tab in front is in view, at the end of a row that scrolls",
    shrunk.overflows && shrunk.scrollLeft > 0 && shrunk.frontInView,
    JSON.stringify(shrunk),
  )
  check("shrunk tabs keep room for a few letters of their names", shrunk.narrowestName >= 30, JSON.stringify(shrunk))
  const middle = await page.$eval(SELECTOR.tabList, (list) => {
    const { x, y, width, height } = list.getBoundingClientRect()
    return { x: x + width / 2, y: y + height / 2 }
  })
  await page.mouse.move(middle.x, middle.y)
  await page.mouse.wheel({ deltaY: -200 })
  await sleep(300)
  const wheeled = await look()
  const pageScroll = await page.evaluate(() => scrollY)
  check(
    "the mouse wheel scrolls the row of tabs sideways, not the page",
    wheeled.scrollLeft < shrunk.scrollLeft && pageScroll === 0,
    `${String(shrunk.scrollLeft)} to ${String(wheeled.scrollLeft)}, page at ${String(pageScroll)}`,
  )

  const scrolled = await choose("scroll")
  check("a way chosen on the settings page is taken at once", scrolled.mode === "scroll", scrolled.mode)
  check(
    "with Scroll the names stay whole, the row scrolls and the tab in front is in view",
    scrolled.cutNames === 0 && scrolled.overflows && scrolled.frontInView,
    JSON.stringify(scrolled),
  )
  const wrapped = await choose("wrap")
  check(
    "with Wrap the tabs go on in more rows, with whole names, and nothing scrolls",
    wrapped.mode === "wrap" && wrapped.rows > 1 && !wrapped.overflows && wrapped.cutNames === 0,
    JSON.stringify(wrapped),
  )
  check(
    "the toolbar of the file stays below every row of tabs",
    wrapped.toolbarTop === `${String(wrapped.stripHeight)}px`,
    `${wrapped.toolbarTop} for a strip ${String(wrapped.stripHeight)}px high`,
  )
  await page.screenshot({ path: path.join(OUT_DIR, "many-tabs-wrap.png") })

  check("no script errors", errors.length === 0, errors.join(" | "))
  await page.evaluate(async () => {
    await chrome.storage.local.set({ workspace: null })
    await chrome.storage.local.remove("settings")
  })
  await options.close()
  await page.close()
}

/**
 * Checks groups of tabs in the workspace: making one from a tab's menu and naming it, adding a
 * tab, collapsing and opening it, its colour and pin, its menu from the keyboard, keeping it
 * after a reload, and closing it with its tabs.
 *
 * @param browser - The browser with the extension.
 * @param report - Collects the results.
 */
async function testTabGroups(browser: Browser, report: Report): Promise<void> {
  const name = "tab groups"
  console.log(name)
  if ((await browser.version()).toLowerCase().startsWith("firefox")) {
    console.log("    skipped: Firefox does not let the workspace read files by their address")
    return
  }
  const check = (checkName: string, ok: boolean, detail?: string): void => {
    report.check(name, checkName, ok, detail)
  }
  const errors: string[] = []
  const page = await browser.newPage()
  page.on("pageerror", (error) => errors.push(String(error)))
  if (!(await openExtensionPage(page, "workspace.html"))) {
    console.log("    skipped: this browser does not let the test open the workspace")
    await page.close()
    return
  }
  const urlTab = (id: string, file: string, pinned = false): object => ({
    id,
    name: file,
    location: { kind: "url", url: pathToFileURL(path.join(SAMPLES_DIR, file)).href },
    pinned,
  })
  await page.evaluate(
    async (workspace) => {
      await chrome.storage.local.set({ workspace })
    },
    {
      tabs: [
        urlTab("a", "api-response.json", true),
        urlTab("b", "sample.xml"),
        urlTab("c", "yaml-features.yaml"),
        urlTab("d", "kubernetes-app.yaml"),
      ],
      activeId: "b",
    },
  )
  await page.reload()
  await page.waitForSelector(`${SELECTOR.view}:not([hidden]) ${SELECTOR.tree}`)

  // Each tab as `label`, with `*` when pinned, `@group` when in a group and ` hidden` when hidden
  const layout = (): Promise<string> =>
    page.$$eval(
      SELECTOR.tab,
      (elements, chipSelector, labelSelector) => {
        const chips = Array.from(document.querySelectorAll<HTMLElement>(chipSelector))
        const names = new Map(chips.map((chip) => [chip.dataset["groupId"], chip.firstElementChild?.textContent]))
        return elements
          .map((element) => {
            const tab = element as HTMLElement
            const label = tab.querySelector(labelSelector)?.textContent ?? "(chip)"
            const group = tab.dataset["groupId"] ? `@${names.get(tab.dataset["groupId"]) ?? "?"}` : ""
            return `${label}${tab.dataset["pinned"] === "true" ? "*" : ""}${group}${tab.hidden ? " hidden" : ""}`
          })
          .join(", ")
      },
      SELECTOR.groupChip,
      SELECTOR.tabLabel,
    )
  const tabSelector = async (label: string): Promise<string> => {
    const labels = await page.$$eval(
      SELECTOR.tab,
      (elements, labelSelector) => elements.map((tab) => tab.querySelector(labelSelector)?.textContent ?? ""),
      SELECTOR.tabLabel,
    )
    return `${SELECTOR.tab}:nth-child(${String(labels.indexOf(label) + 1)})`
  }
  const openMenu = `${SELECTOR.menu}:popover-open`
  const chooseInMenu = (label: string): Promise<boolean> =>
    page.evaluate(
      (selector, label) => {
        const items = Array.from(document.querySelectorAll<HTMLElement>(`${selector} [role^="menuitem"]`))
        const item = items.find((each) => each.textContent === label || each.dataset["action"] === label)
        item?.click()
        return item !== undefined
      },
      openMenu,
      label,
    )
  const shownFile = (): Promise<string> =>
    page.$eval(`${SELECTOR.view}:not([hidden]) ${SELECTOR.fileName}`, (element) => element.textContent).catch(() => "")
  const storedGroups = async (): Promise<unknown> => {
    await sleep(300)
    return page.evaluate(async () => {
      const stored = (await chrome.storage.local.get("workspace"))["workspace"] as { groups?: unknown } | undefined
      return stored?.groups
    })
  }

  await page.click(await tabSelector("sample.xml"), { button: "right" })
  await page.waitForSelector(openMenu)
  await chooseInMenu("add-to-new-group")
  await page.waitForSelector(SELECTOR.tabRename)
  const startName = await page.$eval(SELECTOR.tabRename, (input) => (input as HTMLInputElement).value)
  await page.keyboard.down("Control")
  await page.keyboard.press("a")
  await page.keyboard.up("Control")
  await page.keyboard.type("Orders")
  await page.keyboard.press("Enter")
  await sleep(200)
  check(
    "New group puts the tab in a group, whose name is ready to change",
    startName === "Group 1" &&
      (await layout()) === "api-response.json*, sample.xml@Orders, yaml-features.yaml, kubernetes-app.yaml",
    `${startName} · ${await layout()}`,
  )

  await page.click(await tabSelector("kubernetes-app.yaml"), { button: "right" })
  await page.waitForSelector(openMenu)
  await chooseInMenu("Add to Orders")
  await sleep(200)
  check(
    "Add to a group puts the tab after the group's tabs",
    (await layout()) === "api-response.json*, sample.xml@Orders, kubernetes-app.yaml@Orders, yaml-features.yaml",
    await layout(),
  )

  await page.click(SELECTOR.groupChip)
  await sleep(300)
  check(
    "a click on the chip collapses the group, and a tab outside it comes to the front",
    (await layout()) === "api-response.json*, (chip)@Orders, kubernetes-app.yaml@Orders hidden, yaml-features.yaml" &&
      (await shownFile()) === "yaml-features.yaml",
    `${await layout()} · ${await shownFile()}`,
  )
  const chipText = await page.$eval(SELECTOR.groupChip, (chip) => chip.textContent)
  check("a collapsed group's chip shows how many tabs it holds", chipText === "Orders2", chipText)

  const header = `${SELECTOR.tab}[data-collapsed="true"]`
  await page.focus(header)
  await page.keyboard.down("Shift")
  await page.keyboard.press("F10")
  await page.keyboard.up("Shift")
  await page.waitForSelector(openMenu)
  const menuItems = await page.$$eval(`${openMenu} [role^="menuitem"]`, (items) =>
    items.map((item) => (item as HTMLElement).dataset["action"]),
  )
  await page.keyboard.press("Escape")
  await sleep(200)
  const focusBack = await page.evaluate((selector) => document.activeElement?.matches(selector) === true, header)
  check(
    "Shift+F10 on a collapsed group opens the group's menu, and Escape goes back to the group",
    menuItems.includes("expand-group") && menuItems.includes("group-color-red") && focusBack,
    `${menuItems.join(" ")} · focus back: ${String(focusBack)}`,
  )
  await page.focus(header)
  await page.keyboard.press("Enter")
  await sleep(200)
  check(
    "Enter opens a collapsed group",
    (await layout()) === "api-response.json*, sample.xml@Orders, kubernetes-app.yaml@Orders, yaml-features.yaml",
    await layout(),
  )

  await page.click(SELECTOR.groupChip, { button: "right" })
  await page.waitForSelector(openMenu)
  await chooseInMenu("group-color-red")
  await sleep(200)
  const color = await page.$eval(SELECTOR.groupChip, (chip) => (chip as HTMLElement).dataset["color"])
  check("the group's menu gives it another colour", color === "red", color)

  await page.click(SELECTOR.groupChip, { button: "right" })
  await page.waitForSelector(openMenu)
  await chooseInMenu("pin-group")
  await sleep(200)
  check(
    "Pin group pins its tabs and moves them to the end of the pinned tabs",
    (await layout()) === "api-response.json*, sample.xml*@Orders, kubernetes-app.yaml*@Orders, yaml-features.yaml",
    await layout(),
  )

  await page.screenshot({ path: path.join(OUT_DIR, "tab-groups.png"), clip: { x: 0, y: 0, width: 900, height: 90 } })

  await page.click(await tabSelector("yaml-features.yaml"))
  await page.click(SELECTOR.groupChip)
  await page.screenshot({
    path: path.join(OUT_DIR, "tab-groups-collapsed.png"),
    clip: { x: 0, y: 0, width: 900, height: 90 },
  })
  const groups = await storedGroups()
  const group: unknown = Array.isArray(groups) && groups.length === 1 ? groups[0] : null
  const { name: groupName, color: groupColor, pinned, collapsed } = (group ?? {}) as Record<string, unknown>
  check(
    "the group is stored with its name, colour, pin and whether it is collapsed",
    groupName === "Orders" && groupColor === "red" && pinned === true && collapsed === true,
    JSON.stringify(groups),
  )
  await page.reload()
  await page.waitForSelector(`${SELECTOR.view}:not([hidden]) ${SELECTOR.tree}`)
  check(
    "after a reload the group comes back as it was left",
    (await layout()) === "api-response.json*, (chip)*@Orders, kubernetes-app.yaml*@Orders hidden, yaml-features.yaml" &&
      (await shownFile()) === "yaml-features.yaml",
    `${await layout()} · ${await shownFile()}`,
  )

  await page.click(SELECTOR.groupChip, { button: "right" })
  await page.waitForSelector(openMenu)
  await chooseInMenu("close-group")
  await sleep(200)
  check("Close group closes its tabs", (await layout()) === "api-response.json*, yaml-features.yaml", await layout())
  check("a closed group is no longer stored", JSON.stringify(await storedGroups()) === "[]")

  check("no script errors", errors.length === 0, errors.join(" | "))
  await page.evaluate(async () => {
    await chrome.storage.local.set({ workspace: null })
  })
  await page.close()
}

/**
 * Checks stored copies of the files in tabs: a file is stored when its tab shows it, a file that
 * changed shows its copy with a note and a mark, the file as it is now opens in a new tab or in
 * place of the copy, a file that is gone shows its copy, closing a tab deletes its copy, and the
 * settings page counts and clears them.
 *
 * @param browser - The browser with the extension.
 * @param report - Collects the results.
 */
async function testStoredCopies(browser: Browser, report: Report): Promise<void> {
  const name = "stored copies"
  console.log(name)
  if ((await browser.version()).toLowerCase().startsWith("firefox")) {
    console.log("    skipped: Firefox does not let the workspace read files by their address")
    return
  }
  const check = (checkName: string, ok: boolean, detail?: string): void => {
    report.check(name, checkName, ok, detail)
  }
  const errors: string[] = []
  const page = await browser.newPage()
  page.on("pageerror", (error) => errors.push(String(error)))
  if (!(await openExtensionPage(page, "workspace.html"))) {
    console.log("    skipped: this browser does not let the test open the workspace")
    await page.close()
    return
  }
  // The file is changed and then deleted on disk by the test itself
  const file = path.join(OUT_DIR, "stored-copy-invoice.xml")
  fs.writeFileSync(file, "<Invoice><ID>A-1</ID></Invoice>\n")

  // The text of each stored copy, by the id of its tab, read the way the workspace stores them
  const storedCopies = (): Promise<Record<string, string>> =>
    page.evaluate(
      () =>
        new Promise<Record<string, string>>((resolve, reject) => {
          const request = indexedDB.open("code-language-beautifier")
          request.addEventListener("error", () => {
            reject(new Error("The database could not be opened"))
          })
          request.addEventListener("success", () => {
            const db = request.result
            if (!db.objectStoreNames.contains("file-copies")) {
              db.close()
              resolve({})
              return
            }
            const store = db.transaction("file-copies").objectStore("file-copies")
            const keys = store.getAllKeys()
            const values = store.getAll()
            store.transaction.addEventListener("complete", () => {
              db.close()
              const texts = values.result.map((value) => (value as { text: string }).text)
              resolve(
                Object.fromEntries(
                  keys.result.map((key, index) => [typeof key === "string" ? key : "?", texts[index] ?? ""]),
                ),
              )
            })
          })
        }),
    )
  const shownTree = `${SELECTOR.view}:not([hidden]) ${SELECTOR.tree}`
  const shownText = (): Promise<string> => page.$eval(shownTree, (tree) => tree.textContent).catch(() => "")
  const shows = (text: string): Promise<unknown> =>
    page.waitForFunction(
      (selector, expected) => document.querySelector(selector)?.textContent.includes(expected) === true,
      {},
      shownTree,
      text,
    )
  const marks = (): Promise<string> =>
    page.$$eval(SELECTOR.tab, (tabs) => tabs.map((tab) => (tab as HTMLElement).dataset["mark"] ?? "-").join(", "))
  const shownNote = `${SELECTOR.view}:not([hidden]) ${SELECTOR.copyNote}`
  const noteTitle = (): Promise<string> => page.$eval(`${shownNote} h2`, (title) => title.textContent).catch(() => "")

  await page.evaluate(
    async (workspace) => {
      await chrome.storage.local.set({ settings: { keepFileCopies: true }, workspace })
    },
    {
      tabs: [{ id: "a", name: "invoice.xml", location: { kind: "url", url: pathToFileURL(file).href }, pinned: false }],
      activeId: "a",
    },
  )
  await page.reload()
  await shows("A-1")
  await sleep(300)
  const first = await storedCopies()
  check("the file a tab shows is stored", first["a"]?.includes("A-1") === true, JSON.stringify(first))

  fs.writeFileSync(file, "<Invoice><ID>B-2</ID></Invoice>\n")
  await page.reload()
  await page.waitForSelector(shownNote)
  check(
    "a file that changed shows its stored copy, says so and marks its tab",
    (await noteTitle()) === "invoice.xml changed since it was stored" &&
      (await shownText()).includes("A-1") &&
      (await marks()) === "stored-copy",
    `${await noteTitle()} · ${await marks()}`,
  )
  await sleep(500)
  await page.screenshot({ path: path.join(OUT_DIR, "stored-copy.png") })

  await page.click(`${shownNote} [data-action="open-file-now-in-new-tab"]`)
  await shows("B-2")
  check(
    "the file as it is now opens in a new tab, and the copy stays in its own",
    (await page.$$(SELECTOR.tab)).length === 2 && (await marks()) === "stored-copy, -",
    await marks(),
  )

  await page.click(`${SELECTOR.tab}:nth-child(1)`)
  await shows("A-1")
  await page.click(`${shownNote} [data-action="show-file-now"]`)
  await shows("B-2")
  await sleep(300)
  const replaced = await storedCopies()
  check(
    "Show the file as it is now takes the place of the copy, which is stored again",
    (await noteTitle()) === "" && (await marks()) === "-, -" && replaced["a"]?.includes("B-2") === true,
    `${await marks()} · ${JSON.stringify(replaced)}`,
  )

  fs.unlinkSync(file)
  await page.reload()
  await page.waitForSelector(shownNote)
  check(
    "a file that is gone shows its stored copy and says so",
    (await noteTitle()) === "invoice.xml can't be read" && (await shownText()).includes("B-2"),
    await noteTitle(),
  )
  await page.click(`${shownNote} [data-action="keep-stored-copy"]`)
  check(
    "Keep the copy takes the note away, and the tab stays marked",
    (await page.$$(SELECTOR.copyNote)).length === 0 && (await marks()).startsWith("stored-copy"),
    await marks(),
  )

  await page.click(`${SELECTOR.tab}:nth-child(1) ${SELECTOR.tabClose}`)
  await sleep(300)
  const afterClose = Object.keys(await storedCopies())
  check("closing a tab deletes its copy", afterClose.length === 1 && !afterClose.includes("a"), afterClose.join())

  const options = await browser.newPage()
  options.on("pageerror", (error) => errors.push(String(error)))
  if (await openExtensionPage(options, "options.html")) {
    const usage = (): Promise<string> =>
      options.$eval(
        '[data-action="clear-file-copies"]',
        (button, row, description) => button.closest(row)?.querySelector(description)?.textContent ?? "",
        SELECTOR.option,
        SELECTOR.optionDescription,
      )
    await options.waitForSelector('[data-action="clear-file-copies"]:not(:disabled)')
    const counted = await usage()
    check("the settings page counts the stored copies", counted === "1 file is stored, 1 KB.", counted)
    await clickAction(options, "clear-file-copies")
    await sleep(300)
    const cleared = await usage()
    check(
      "Clear copies deletes them all",
      cleared === "No copies are stored." && Object.keys(await storedCopies()).length === 0,
      cleared,
    )
    await clickAction(options, "keep-file-copies-off")
    await sleep(300)
    const setting = await options.evaluate(async () => {
      const stored = (await chrome.storage.local.get("settings"))["settings"] as
        { keepFileCopies?: unknown } | undefined
      return stored?.keepFileCopies
    })
    check("copies can be switched off", setting === false, String(setting))
  } else {
    console.log("    skipped the settings page: this browser does not let the test open it")
  }
  await options.close()

  check("no script errors", errors.length === 0, errors.join(" | "))
  await page.evaluate(async () => {
    await chrome.storage.local.remove(["settings", "workspace"])
  })
  await page.close()
}

/**
 * Checks comparing two files: Compare with in a tab's menu opens a tab that shows both side by
 * side with their changed words marked, hides unchanged lines until asked for, goes from change
 * to change with F7, switches to inline and source, swaps the files, comes back after a reload,
 * and closes with either file.
 *
 * @param browser - The browser with the extension.
 * @param report - Collects the results.
 */
async function testComparisons(browser: Browser, report: Report): Promise<void> {
  const name = "comparisons"
  console.log(name)
  if ((await browser.version()).toLowerCase().startsWith("firefox")) {
    console.log("    skipped: Firefox does not let the workspace read files by their address")
    return
  }
  const check = (checkName: string, ok: boolean, detail?: string): void => {
    report.check(name, checkName, ok, detail)
  }
  const errors: string[] = []
  const page = await browser.newPage()
  page.on("pageerror", (error) => errors.push(String(error)))
  if (!(await openExtensionPage(page, "workspace.html"))) {
    console.log("    skipped: this browser does not let the test open the workspace")
    await page.close()
    return
  }
  // Both files are written to the test output, again on every run
  const items = Array.from({ length: 12 }, (_, index) => `  <Item n="${String(index + 1)}">Pen</Item>`)
  const invoice = (id: string, total: string, extra: readonly string[]): string =>
    [
      "<Invoice>",
      `  <ID>${id}</ID>`,
      ...items,
      `  <Total currency="EUR">${total}</Total>`,
      ...extra,
      "</Invoice>",
      "",
    ].join("\n")
  const oldFile = path.join(OUT_DIR, "compare-old.xml")
  const newFile = path.join(OUT_DIR, "compare-new.xml")
  fs.writeFileSync(oldFile, invoice("A-1", "100.00", []))
  fs.writeFileSync(newFile, invoice("A-2", "120.00", ["  <Note>Paid</Note>"]))

  const urlTab = (id: string, file: string): object => ({
    id,
    name: path.basename(file),
    location: { kind: "url", url: pathToFileURL(file).href },
    pinned: false,
  })
  await page.evaluate(
    async (workspace) => {
      await chrome.storage.local.set({ workspace })
    },
    { tabs: [urlTab("a", oldFile), urlTab("b", newFile)], activeId: "a" },
  )
  await page.reload()
  await page.waitForSelector(`${SELECTOR.view}:not([hidden]) ${SELECTOR.tree}`)

  const openMenu = `${SELECTOR.menu}:popover-open`
  const chooseInMenu = (label: string): Promise<boolean> =>
    page.evaluate(
      (selector, label) => {
        const entries = Array.from(document.querySelectorAll<HTMLElement>(`${selector} [role^="menuitem"]`))
        const entry = entries.find((each) => each.textContent === label || each.dataset["action"] === label)
        entry?.click()
        return entry !== undefined
      },
      openMenu,
      label,
    )
  const shown = `${SELECTOR.compare}:not([hidden])`
  const textOf = (selector: string): Promise<string> =>
    page.$eval(`${shown} ${selector}`, (element) => element.textContent).catch(() => "")
  const labels = (): Promise<string> =>
    page.$$eval(
      SELECTOR.tab,
      (tabs, labelSelector) => tabs.map((tab) => tab.querySelector(labelSelector)?.textContent ?? "").join(", "),
      SELECTOR.tabLabel,
    )
  const storedComparison = async (): Promise<Record<string, unknown> | undefined> => {
    await sleep(300)
    return page.evaluate(async () => {
      const workspace = (await chrome.storage.local.get("workspace"))["workspace"] as
        { tabs?: { location?: Record<string, unknown> }[] } | undefined
      return workspace?.tabs?.find((tab) => tab.location?.["kind"] === "compare")?.location
    })
  }

  await page.click(`${SELECTOR.tab}:nth-child(1)`, { button: "right" })
  await page.waitForSelector(openMenu)
  await chooseInMenu("compare-with")
  await sleep(200)
  const offered = await page.$$eval(`${openMenu} [role^="menuitem"]`, (entries) =>
    entries.map((entry) => entry.textContent),
  )
  await chooseInMenu("compare-new.xml")
  await page.waitForSelector(`${shown} ${SELECTOR.diffRow}`)
  check(
    "Compare with offers the other files and opens a tab that compares them",
    offered.join() === "compare-new.xml" &&
      (await labels()) === "compare-old.xml, compare-new.xml, compare-old.xml ↔ compare-new.xml",
    `${offered.join()} · ${await labels()}`,
  )
  const words = await page.$$eval(`${shown} ${SELECTOR.diffWord}`, (marks) => marks.map((mark) => mark.textContent))
  check(
    "the changed lines are side by side, with the changed words marked",
    (await textOf(SELECTOR.changeCounts)) === "+3 −2" && words.join() === "1,2,100,120",
    `${await textOf(SELECTOR.changeCounts)} · ${words.join()}`,
  )
  await sleep(500)
  await page.screenshot({ path: path.join(OUT_DIR, "compare.png") })

  const skipped = await textOf(SELECTOR.diffSkipped)
  await page.click(`${shown} [data-action="show-unchanged"]`)
  await sleep(200)
  check(
    "unchanged lines between the changes are hidden until asked for",
    skipped === "Show 6 unchanged lines" && (await page.$$(`${shown} ${SELECTOR.diffSkipped}`)).length === 0,
    skipped,
  )

  await page.keyboard.press("F7")
  await page.keyboard.press("F7")
  await sleep(200)
  const current = await textOf(`${SELECTOR.currentChange} ${SELECTOR.diffNumber}`)
  check(
    "F7 goes from change to change",
    (await textOf(SELECTOR.changePosition)) === "Change 2 of 2" && current === "15",
    `${await textOf(SELECTOR.changePosition)} · ${current}`,
  )

  await clickAction(page, "compare-inline")
  await sleep(200)
  const signs = await page.$$eval(`${shown} ${SELECTOR.diffRow} ${SELECTOR.diffSign}`, (elements) =>
    elements.map((sign) => sign.textContent).join(""),
  )
  check("Inline lists removed lines before added ones", signs === "−+−++", signs)

  await clickAction(page, "compare-source")
  await sleep(200)
  await clickAction(page, "swap-sides")
  await page.waitForFunction(
    (selector) => document.querySelector(selector)?.textContent === "compare-new.xml ↔ compare-old.xml",
    {},
    `${shown} ${SELECTOR.fileName}`,
  )
  const location = await storedComparison()
  check(
    "the layout, the text and the swapped files are stored",
    location?.["layout"] === "inline" && location["text"] === "source" && location["leftId"] === "b",
    JSON.stringify(location),
  )

  await page.reload()
  await page.waitForSelector(`${shown} ${SELECTOR.diffRow}`)
  const pressed = await page.$$eval(`${shown} [aria-pressed="true"]`, (buttons) =>
    buttons.map((button) => (button as HTMLElement).dataset["action"]).join(),
  )
  check(
    "after a reload the comparison comes back as it was left",
    pressed === "compare-inline,compare-source" &&
      (await textOf(SELECTOR.fileName)) === "compare-new.xml ↔ compare-old.xml",
    `${pressed} · ${await textOf(SELECTOR.fileName)}`,
  )

  await page.click(`${SELECTOR.tab}:nth-child(2) ${SELECTOR.tabClose}`)
  await sleep(300)
  check("closing one of its files closes the comparison", (await labels()) === "compare-old.xml", await labels())

  check("no script errors", errors.length === 0, errors.join(" | "))
  await page.evaluate(async () => {
    await chrome.storage.local.remove("workspace")
  })
  await page.close()
}

/**
 * Checks that files move from their own browser tabs to the workspace: with the Open in tabs
 * button, and on their own when the settings say files open in tabs, except for a file the
 * workspace opened in a browser tab of its own.
 *
 * @param browser - The browser.
 * @param report - Collects the outcome of each check.
 */
async function testOpenInTabs(browser: Browser, report: Report): Promise<void> {
  const name = "open in tabs"
  console.log(name)
  if ((await browser.version()).toLowerCase().startsWith("firefox")) {
    console.log("    skipped: Firefox does not let the test open the workspace")
    return
  }
  const check = (checkName: string, ok: boolean, detail?: string): void => {
    report.check(name, checkName, ok, detail)
  }
  const errors: string[] = []
  const options = await browser.newPage()
  if (!(await openExtensionPage(options, "options.html"))) {
    console.log("    skipped: this browser does not let the test open the settings page")
    await options.close()
    return
  }
  await options.evaluate(async () => {
    await chrome.storage.local.set({ workspace: null })
  })

  const sample = (file: string): string => pathToFileURL(path.join(SAMPLES_DIR, file)).href
  const workspaceTabs = async (): Promise<Page[]> =>
    (await browser.pages()).filter((page) => page.url().endsWith("/workspace.html"))
  const findWorkspace = async (): Promise<Page | undefined> => {
    for (let tries = 0; tries < 50; tries++) {
      const [found] = await workspaceTabs()
      if (found) return found
      await sleep(100)
    }
    return undefined
  }
  const labels = (page: Page): Promise<string> =>
    page.$$eval(SELECTOR.tabLabel, (elements) => elements.map((element) => element.textContent).join(", "))
  const shownFileIs = (page: Page, file: string): Promise<boolean> =>
    page
      .waitForFunction(
        (selector, expected) => document.querySelector(selector)?.textContent === expected,
        { timeout: 5000 },
        `${SELECTOR.view}:not([hidden]) ${SELECTOR.fileName}`,
        file,
      )
      .then(
        () => true,
        () => false,
      )
  const openFile = async (file: string): Promise<Page> => {
    const page = await browser.newPage()
    page.on("pageerror", (error) => errors.push(`${file}: ${String(error)}`))
    // The page may close while it loads, when the file moves to the workspace on its own
    await page.goto(sample(file)).catch(() => undefined)
    return page
  }
  const moveWithButton = async (file: string): Promise<Page> => {
    const page = await openFile(file)
    await page.waitForSelector(SELECTOR.tree)
    const closed = new Promise((resolve) => page.once("close", resolve))
    await page.click('[data-action="open-in-tabs"]')
    await Promise.race([closed, sleep(5000)])
    return page
  }

  const first = await moveWithButton("sample.xml")
  check("Open in tabs closes the file's own tab", first.isClosed())
  const workspace = await findWorkspace()
  if (!workspace) {
    check("Open in tabs opens the workspace", false)
    await options.close()
    return
  }
  workspace.on("pageerror", (error) => errors.push(`workspace: ${String(error)}`))
  check("Open in tabs opens the workspace with the file in front", await shownFileIs(workspace, "sample.xml"))
  check(
    "the workspace's views have no Open in tabs button",
    (await workspace.$('[data-action="open-in-tabs"]')) === null,
  )

  await moveWithButton("yaml-features.yaml")
  check("a second file opens in a new tab in front", await shownFileIs(workspace, "yaml-features.yaml"))
  await moveWithButton("sample.xml")
  check("a file that is already open brings its tab to the front", await shownFileIs(workspace, "sample.xml"))
  check(
    "a file that is already open gets no second tab",
    (await labels(workspace)) === "sample.xml, yaml-features.yaml",
    await labels(workspace),
  )
  check("only one workspace is open", (await workspaceTabs()).length === 1)

  await options.waitForSelector(SELECTOR.option)
  await clickAction(options, "open-files-in-workspace")
  await sleep(300)
  const moved = await openFile("api-response.json")
  check(
    "with files opening in tabs, a file moves to the workspace on its own",
    await shownFileIs(workspace, "api-response.json"),
  )
  await sleep(300)
  check("with files opening in tabs, the file's own tab closes", moved.isClosed())

  await workspace.click(`${SELECTOR.tab}:first-child`, { button: "right" })
  await workspace.waitForSelector(`${SELECTOR.menu}:popover-open`)
  await workspace.click('[data-action="open-in-own-tab"]')
  const standalone = `${sample("sample.xml")}#standalone`
  let ownTab: Page | undefined
  for (let tries = 0; tries < 50 && !ownTab; tries++) {
    ownTab = (await browser.pages()).find((page) => page.url() === standalone)
    if (!ownTab) await sleep(100)
  }
  const stays = ownTab
    ? await ownTab.waitForSelector(SELECTOR.tree, { timeout: 5000 }).then(
        () => true,
        () => false,
      )
    : false
  check("Open in its own browser tab shows the file there, even with files opening in tabs", stays, ownTab?.url())
  check(
    "a file in its own tab offers to move to the workspace",
    (await ownTab?.$('[data-action="open-in-tabs"]')) != null,
  )
  await ownTab?.close()

  await workspace.close()
  await openFile("json-features.json")
  const reopened = await findWorkspace()
  check(
    "with no workspace open, a file that moves opens one, after the stored tabs",
    reopened !== undefined &&
      (await shownFileIs(reopened, "json-features.json")) &&
      (await labels(reopened)) === "sample.xml, yaml-features.yaml, api-response.json, json-features.json",
    reopened ? await labels(reopened) : "no workspace",
  )

  check("no script errors", errors.length === 0, errors.join(" | "))
  await clickAction(options, "reset-settings")
  await sleep(300)
  await options.evaluate(async () => {
    await chrome.storage.local.set({ workspace: null })
  })
  await reopened?.close()
  await options.close()
}

const { values: options, positionals } = parseArgs({
  args: process.argv.slice(2),
  options: { browser: { type: "string", default: "edge" } },
  allowPositionals: true,
})
const browserName = options.browser
if (!(browserName in BROWSERS)) {
  console.error(`Unknown browser "${browserName}". Use one of: ${Object.keys(BROWSERS).join(", ")}`)
  process.exit(2)
}
const filter = positionals[0] ?? ""
const canEmulateMedia = browserName !== "firefox"

fs.rmSync(OUT_DIR, { recursive: true, force: true })
fs.mkdirSync(OUT_DIR, { recursive: true })

const report = new Report()
const browser = await launch(browserName as BrowserName)
let passed = false
try {
  const reference = await browser.newPage()
  await reference.goto("about:blank")
  const xml: Format = {
    noun: ["element", "elements"],
    stopsAtError: true,
    missingPath: "/no-such-element",
    describe: (text) => reference.evaluate(describeXml, text),
    resolvePath: (text, xpath) => reference.evaluate(resolveXPath, text, xpath),
  }
  const yaml: Format = {
    noun: ["entry", "entries"],
    stopsAtError: false,
    missingPath: "$.no_such_entry",
    describe: (text) => Promise.resolve(describeYaml(text)),
    resolvePath: (text, yamlPath) => Promise.resolve(resolveYamlPath(text, yamlPath)),
  }
  const json: Format = {
    noun: ["value", "values"],
    stopsAtError: true,
    missingPath: "$.no_such_value",
    describe: (text) => Promise.resolve(describeJson(text)),
    resolvePath: (text, jsonPath) =>
      Promise.resolve({ count: follow(JSON.parse(text), jsonPath) === undefined ? 0 : 1, name: null }),
  }
  const formats = { xml, yaml, yml: yaml, json }
  const files = fs
    .readdirSync(SAMPLES_DIR)
    .filter((file) => /\.(?:xml|ya?ml|json)$/i.test(file) && file.includes(filter))
    .sort()
  const hasXslt = await reference.evaluate(() => "XSLTProcessor" in globalThis)
  for (const file of files) await testSample({ browser, reference, formats, report, hasXslt }, file)
  if ("settings page".includes(filter)) await testSettings(browser, report)
  if ("search history".includes(filter)) await testSearchHistory(browser, report)
  if ("copy text".includes(filter)) await testCopyText(browser, report)
  if ("workspace".includes(filter)) await testWorkspace(browser, report)
  if ("many tabs".includes(filter)) await testManyTabs(browser, report)
  if ("tab groups".includes(filter)) await testTabGroups(browser, report)
  if ("stored copies".includes(filter)) await testStoredCopies(browser, report)
  if ("comparisons".includes(filter)) await testComparisons(browser, report)
  if ("open in tabs".includes(filter)) await testOpenInTabs(browser, report)
  passed = report.summarize()
} catch (error) {
  console.error(error)
} finally {
  // browser.close() can hang once the extension's pages were used, so it is not awaited forever.
  await Promise.race([browser.close().catch(() => undefined), sleep(3000)])
  browser.process()?.kill()
}
process.exit(passed ? 0 : 1)
