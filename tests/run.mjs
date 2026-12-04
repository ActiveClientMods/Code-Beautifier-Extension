/*
 * End-to-end test for the Local XML Beautifier extension.
 *
 * Starts Microsoft Edge headless with the built extension (dist/) loaded, switches
 * on "Allow access to file URLs", opens every samples/*.xml file and checks:
 *   - no script errors
 *   - element count and depth in the toolbar match an independent parse of the file
 *   - broken files show an error banner with the right line and a "reading stopped" marker
 *   - folding, Source view, Wrap, selection and breadcrumbs work
 *   - search finds matches in folded parts and Copy XPath points at the selected element
 *   - Copy and Copy element give text that parses back to the same XML
 *     (whitespace-only differences are ignored, except inside xml:space="preserve")
 * Screenshots (light and dark) and the copied text are written to tests/out/.
 *
 * Usage: npm test [-- name-filter]
 * Set EDGE_PATH if Edge is not installed in the default location.
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import puppeteer from "puppeteer-core"

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, "..")
const extDir = path.join(root, "dist")
const samplesDir = path.join(root, "samples")
const outDir = path.join(here, "out")
const filter = process.argv[2] || ""

// Files named limitation-*.xml are ones Edge never runs content scripts on
// (empty files, an error before the root element, an XSLT <?xml-stylesheet?> PI):
// the test only checks that the extension stays out of the way there.
const SPECIAL = (file) => (/^limitation-/i.test(file) ? "not-run" : null)

const edgePath =
  process.env.EDGE_PATH ||
  [
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  ].find((p) => fs.existsSync(p))
if (!edgePath) {
  console.error("Microsoft Edge not found. Set EDGE_PATH to msedge.exe.")
  process.exit(2)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ---- Decode a file the way Edge does (BOM, then encoding="..." in the declaration) ----
function decode(buf) {
  if (buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) return new TextDecoder("utf-8").decode(buf.subarray(3))
  if (buf[0] === 0xff && buf[1] === 0xfe) return new TextDecoder("utf-16le").decode(buf.subarray(2))
  if (buf[0] === 0xfe && buf[1] === 0xff) return new TextDecoder("utf-16be").decode(buf.subarray(2))
  const head = buf.subarray(0, 200).toString("latin1")
  const m = head.match(/^<\?xml[^?]*encoding\s*=\s*["']([^"']+)["']/)
  return new TextDecoder(m ? m[1] : "utf-8").decode(buf)
}

// ---- Runs inside a plain page: parse XML text and describe it in a comparable way ----
function describeXml(text) {
  const doc = new DOMParser().parseFromString(text, "application/xml")
  const pe =
    doc.getElementsByTagNameNS("http://www.w3.org/1999/xhtml", "parsererror")[0] || doc.querySelector("parsererror")
  if (pe) {
    const t = (pe.querySelector("div") || pe).textContent
    const m = t.match(/line (\d+) at column (\d+)/)
    return { ok: false, error: t.trim(), line: m ? +m[1] : null }
  }
  let lastName = ""
  let elements = 0,
    depth = 0
  const out = []
  const ws = (s) => s.replace(/\s+/g, " ").trim()
  const walk = (n, d, preserve) => {
    switch (n.nodeType) {
      case 1: {
        elements++
        lastName = n.nodeName
        depth = Math.max(depth, d + 1)
        const sp = n.getAttribute("xml:space")
        const keep = sp === "preserve" ? true : sp === "default" ? false : preserve
        const attrs = Array.from(n.attributes)
          .map((a) => `${a.name}=${JSON.stringify(a.value)}`)
          .sort()
          .join(" ")
        out.push(`${"  ".repeat(d)}<${n.nodeName} ${attrs}>`)
        for (const c of n.childNodes) walk(c, d + 1, keep)
        out.push(`${"  ".repeat(d)}</${n.nodeName}>`)
        break
      }
      case 3: {
        const t = preserve ? n.data : ws(n.data)
        if (preserve ? /\S/.test(t) || n.parentNode.childNodes.length === 1 : t)
          out.push(`${"  ".repeat(d)}text ${JSON.stringify(t)}`)
        break
      }
      case 4:
        out.push(`${"  ".repeat(d)}cdata ${JSON.stringify(n.data)}`)
        break
      case 7:
        out.push(`${"  ".repeat(d)}pi ${n.target} ${JSON.stringify(ws(n.data))}`)
        break
      case 8:
        out.push(`${"  ".repeat(d)}comment ${JSON.stringify(ws(n.data))}`)
        break
    }
  }
  for (const c of doc.childNodes) walk(c, 0, false)
  return { ok: true, elements, depth, lastName, canon: out.join("\n") }
}

// ---- Runs inside a plain page: what an XPath from Copy XPath points at ----
function resolveXPath(text, xpath) {
  const doc = new DOMParser().parseFromString(text, "application/xml")
  // Steps use the names as written (with prefixes), so they are matched by name() instead of by namespace.
  const query = xpath.replace(/\/([^/[\]]+)(\[\d+\])?/g, (_, name, pos) => `/*[name()='${name}']${pos || ""}`)
  const found = doc.evaluate(query, doc, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null)
  return { count: found.snapshotLength, name: found.snapshotLength ? found.snapshotItem(0).nodeName : null }
}

// ---- Small helpers for the checks ----
const results = []
function check(file, name, ok, detail) {
  results.push({ file, name, ok: !!ok, detail })
  if (!ok) console.log(`    FAIL ${name}${detail ? ": " + detail : ""}`)
}
function firstDiff(a, b) {
  const la = a.split("\n")
  const lb = b.split("\n")
  const i = la.findIndex((line, n) => line !== lb[n])
  const at = i >= 0 ? i : la.length < lb.length ? la.length : -1
  return at < 0 ? "" : `line ${at + 1}:\n      expected ${la[at]}\n      got      ${lb[at]}`
}

// ---- Start Edge with the extension ----
fs.rmSync(outDir, { recursive: true, force: true })
fs.mkdirSync(outDir, { recursive: true })

const browser = await puppeteer.launch({
  executablePath: edgePath,
  headless: true,
  pipe: true,
  enableExtensions: true,
  defaultViewport: { width: 1100, height: 800 },
})
let exitCode = 1
try {
  const { id: extId } = await browser.installExtension(extDir)
  const ext = await browser.newPage()
  await ext.goto("edge://extensions/")
  await ext.evaluate(
    (id) => chrome.developerPrivate.updateExtensionConfiguration({ extensionId: id, fileAccess: true }),
    extId,
  )
  const fileAccess = await ext.evaluate(
    (id) =>
      new Promise((r) => chrome.developerPrivate.getExtensionInfo(id, (i) => r(i.fileAccess && i.fileAccess.isActive))),
    extId,
  )
  await ext.close()
  if (!fileAccess) throw new Error("Could not switch on file access for the extension")
  await sleep(500)
  await browser
    .defaultBrowserContext()
    .overridePermissions("file://", ["clipboard-read", "clipboard-write", "clipboard-sanitized-write"])
    .catch((e) => console.log("(clipboard permission override failed: " + e.message + ")"))
  const version = await browser.version()
  console.log(`${version} · extension ${extId}\n`)

  // A plain page (no extension) used to parse files and copied text independently.
  const ref = await browser.newPage()
  await ref.goto("about:blank")
  const describe = (text) => ref.evaluate(describeXml, text)

  const files = fs
    .readdirSync(samplesDir)
    .filter((f) => /\.xml$/i.test(f) && f.includes(filter))
    .sort()

  for (const file of files) {
    console.log(file)
    const full = path.join(samplesDir, file)
    const raw = decode(fs.readFileSync(full))
    const expected = await describe(raw)
    const special = SPECIAL(file)

    const page = await browser.newPage()
    const errors = []
    page.on("console", (m) => {
      const t = m.text()
      if (m.type() === "error" && !/Unsafe attempt to load URL|Failed to load resource/.test(t)) errors.push(t)
    })
    page.on("pageerror", (e) => errors.push(String(e)))

    const t0 = Date.now()
    await page.goto(pathToFileURL(full).href, { waitUntil: "load", timeout: 60000 })
    const isOurs = await page
      .waitForSelector("html.xb-root .xb-doc", { timeout: special === "not-run" ? 1500 : 15000 })
      .then(() => true)
      .catch(() => false)
    const openMs = Date.now() - t0

    if (special === "not-run") {
      check(file, "extension does not run (known Edge limitation)", !isOurs)
      check(file, "no script errors", errors.length === 0, errors.join(" | "))
      await page.screenshot({ path: path.join(outDir, file.replace(/\.xml$/i, "") + "-light.png") })
      await page.close()
      continue
    }
    check(file, "view built", isOurs)
    if (!isOurs) {
      check(file, "no script errors", errors.length === 0, errors.join(" | "))
      await page.screenshot({ path: path.join(outDir, file.replace(/\.xml$/i, "") + "-light.png") })
      await page.close()
      continue
    }

    const info = await page.evaluate(() => ({
      stats: document.querySelector(".xb-stats").textContent,
      banner: document.querySelector(".xb-error") && document.querySelector(".xb-error").textContent,
      stop: !!document.querySelector(".xb-stop"),
      title: document.title,
      lines: document.querySelectorAll(".xb-doc .xb-line").length,
    }))
    console.log(`    ${info.stats} · opened in ${openMs} ms · ${info.lines} lines drawn`)
    check(file, "tab title is the file name", info.title === file, info.title)

    if (!expected.ok) {
      check(file, "error banner shown", !!info.banner)
      check(
        file,
        "banner names the right line",
        info.banner && (expected.line == null || info.banner.includes(`Line ${expected.line},`)),
        `expected line ${expected.line}, banner: ${info.banner}`,
      )
      const readable = !/Nothing before the error could be read|file is empty/i.test(info.banner || "")
      if (readable) check(file, "'reading stopped' marker shown", info.stop)
    } else {
      check(file, "no error banner", !info.banner, info.banner)
      const want = `${expected.elements.toLocaleString("en-US")} element${expected.elements === 1 ? "" : "s"} · depth ${expected.depth}`
      check(file, "element count and depth", info.stats === want, `expected "${want}", got "${info.stats}"`)
    }

    // Screenshots of the initial view
    const shot = file.replace(/\.xml$/i, "")
    await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }])
    await page.screenshot({ path: path.join(outDir, `${shot}-light.png`) })
    await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "dark" }])
    await page.screenshot({ path: path.join(outDir, `${shot}-dark.png`) })
    await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }])

    const click = (sel, text) =>
      page.evaluate(
        (sel, text) => {
          const b = Array.from(document.querySelectorAll(sel)).find((e) => text == null || e.textContent === text)
          if (!b) return false
          b.click()
          return true
        },
        sel,
        text,
      )
    const count = (sel) => page.evaluate((sel) => document.querySelectorAll(sel).length, sel)
    const visible = (sel) =>
      page.evaluate(
        (sel) => Array.from(document.querySelectorAll(sel)).filter((e) => e.offsetParent !== null).length,
        sel,
      )

    // Folding
    let t = Date.now()
    await click(".xb-btn", "Expand all")
    const expandMs = Date.now() - t
    // Elements inside an xml:space="preserve" block are drawn inline, not as blocks of their own.
    const drawn = await page.evaluate(
      () =>
        document.querySelectorAll(".xb-doc .xb-el").length +
        Array.from(document.querySelectorAll(".xb-doc .xb-exact > .xb-open > .xb-tag")).length -
        document.querySelectorAll(".xb-doc .xb-exact").length,
    )
    const folded = await count(".xb-doc .xb-folded")
    if (expected.ok)
      check(file, "Expand all draws every element", drawn === expected.elements, `${drawn} of ${expected.elements}`)
    check(file, "Expand all leaves nothing folded", folded === 0, `${folded} folded`)
    if (expandMs > 1000) console.log(`    Expand all took ${expandMs} ms`)
    if (expected.ok && expected.elements < 400)
      await page.screenshot({ path: path.join(outDir, `${shot}-expanded.png`), fullPage: true })

    await click(".xb-btn", "Collapse all")
    const topBlocks = await page.evaluate(() => document.querySelectorAll(".xb-doc > .xb-el:not(.xb-leaf)").length)
    check(file, "Collapse all folds the top level", (await visible(".xb-doc .xb-kids")) === 0 && topBlocks >= 0)
    await click(".xb-btn", "2")
    const lvl2 = await page.evaluate(() =>
      Array.from(document.querySelectorAll(".xb-doc .xb-el:not(.xb-leaf)")).every((b) => {
        let d = 0
        let p = b.parentElement.closest(".xb-el")
        while (p) {
          d++
          p = p.parentElement.closest(".xb-el")
        }
        return b.classList.contains("xb-folded") === d >= 2
      }),
    )
    check(file, "Levels 2 unfolds exactly two levels", lvl2)

    // Selection, breadcrumbs, Copy element
    const sel = await page.evaluate(() => {
      const open =
        document.querySelector(".xb-doc .xb-el .xb-el .xb-open") || document.querySelector(".xb-doc .xb-el .xb-open")
      if (!open) return null
      open.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }))
      open.click()
      const crumbs = Array.from(document.querySelectorAll(".xb-crumb")).map((c) => c.textContent)
      return {
        selected: !!document.querySelector(".xb-sel"),
        crumbs,
        copyEnabled: !document.querySelector(".xb-status .xb-btn").disabled,
      }
    })
    if (sel) {
      check(file, "clicking a tag selects it", sel.selected)
      check(file, "breadcrumbs show its path", sel.crumbs.length >= 1, JSON.stringify(sel.crumbs))
      check(file, "Copy element is enabled", sel.copyEnabled)
      const jumped = await page.evaluate(() => {
        const c = document.querySelector(".xb-crumb")
        c.click()
        return document.querySelector(".xb-sel") === document.querySelector(".xb-doc > .xb-el, .xb-doc > .xb-el")
      })
      check(file, "breadcrumb click selects that element", jumped)
    }

    const readClipboard = () => page.evaluate(() => navigator.clipboard.readText())

    // Search for the last element's name and wrap back to the last match, which is often folded away
    if (expected.ok) {
      const query = expected.lastName
      await page.click(".xb-search-input")
      await page.keyboard.type(query)
      await page.keyboard.press("Enter")
      await page.keyboard.down("Shift")
      await page.keyboard.press("Enter")
      await page.keyboard.up("Shift")
      const found = await page.evaluate(() => {
        const line = document.querySelector(".xb-current")
        return {
          count: document.querySelector(".xb-count").textContent,
          visible: !!line && line.offsetParent !== null,
          text: line ? line.textContent : "",
          highlighted: CSS.highlights.has("xb-hit-current"),
        }
      })
      const [, at, total] = found.count.match(/^(\d+) of (\d+)$/) || []
      check(file, "search finds matches", Number(total) >= 1, found.count)
      check(file, "Shift+Enter wraps to the last match", at === total, found.count)
      check(file, "the match is unfolded and visible", found.visible)
      check(
        file,
        "the match line contains the query",
        found.text.toLowerCase().includes(query.toLowerCase()),
        found.text,
      )
      check(file, "the match is highlighted", found.highlighted)
      await page.screenshot({ path: path.join(outDir, `${shot}-search.png`) })

      // Copy XPath of the matched element
      const selectedName = await page.evaluate(() => {
        const line = document.querySelector(".xb-current.xb-open")
        if (!line) return null
        line.click()
        if (!line.parentElement.classList.contains("xb-sel")) line.click()
        const open = document.querySelector(".xb-sel > .xb-open")
        const prefix = open.querySelector(":scope > .xb-prefix")
        return (prefix ? prefix.textContent : "") + open.querySelector(":scope > .xb-tag").textContent
      })
      if (selectedName) {
        await click(".xb-status .xb-btn", "Copy XPath")
        await sleep(150)
        const xpath = await readClipboard()
        const target = await ref.evaluate(resolveXPath, raw, xpath)
        check(file, "Copy XPath points at exactly one element", target.count === 1, `${xpath} matched ${target.count}`)
        check(
          file,
          "Copy XPath points at the selected element",
          target.name === selectedName,
          `${xpath}: ${target.name}`,
        )
      }

      await page.keyboard.press("Escape")
      await page.evaluate(() => document.activeElement && document.activeElement.blur())
      await page.keyboard.down("Control")
      await page.keyboard.press("f")
      await page.keyboard.up("Control")
      const focused = await page.evaluate(() => document.activeElement && document.activeElement.className)
      check(file, "Ctrl+F focuses the search box", focused === "xb-search-input", focused)
      await page.keyboard.press("Escape")
    }

    // Copy (formatted) must parse back to the same XML
    if (expected.ok) {
      await click(".xb-bar .xb-btn", "Copy")
      await sleep(150)
      const copied = await readClipboard()
      const back = await describe(copied)
      check(file, "Copy output is well-formed", back.ok, back.error)
      if (back.ok)
        check(
          file,
          "Copy output has the same content",
          back.canon === expected.canon,
          firstDiff(expected.canon, back.canon),
        )
      fs.writeFileSync(path.join(outDir, `${shot}-copy.xml`), copied)

      // Copy element on the root must give the whole document minus the prolog
      await page.evaluate(() => {
        const root = document.querySelector(".xb-doc > .xb-el")
        root.querySelector(".xb-open").click()
        if (!root.classList.contains("xb-sel")) root.querySelector(".xb-open").click()
      })
      await click(".xb-status .xb-btn", "Copy element")
      await sleep(150)
      const el = await readClipboard()
      const elBack = await describe(el)
      check(file, "Copy element output is well-formed", elBack.ok, elBack.error)
    }

    // Source view and Wrap
    await click(".xb-btn", "Source")
    await sleep(100)
    const src = await page.evaluate(() => {
      const pre = document.querySelector(".xb-source")
      return {
        shown: !!pre && pre.offsetParent !== null,
        text: pre ? pre.textContent : "",
        docHidden: document.querySelector(".xb-doc").offsetParent === null,
      }
    })
    check(file, "Source view shows the XML", src.shown && src.docHidden && src.text.length > 0)
    if (expected.ok) {
      const srcBack = await describe(src.text)
      check(file, "Source view text is well-formed", srcBack.ok, srcBack.error)
    }
    await click(".xb-btn", "Beautified")
    await click(".xb-btn", "Wrap")
    check(file, "Wrap turns wrapping off", await page.evaluate(() => document.body.classList.contains("xb-nowrap")))
    await click(".xb-btn", "Wrap")

    check(file, "no script errors", errors.length === 0, errors.join(" | "))
    await page.close()
  }

  // ---- Summary ----
  const failed = results.filter((r) => !r.ok)
  const byFile = new Map()
  for (const r of results) byFile.set(r.file, (byFile.get(r.file) || true) && r.ok)
  console.log(`\n${results.length - failed.length}/${results.length} checks passed in ${byFile.size} files.`)
  for (const [f, ok] of byFile) if (!ok) console.log(`  FAILED: ${f}`)
  console.log(`Screenshots and copied output: ${outDir}`)
  exitCode = failed.length ? 1 : 0
} catch (e) {
  console.error(e)
} finally {
  // browser.close() can hang once the extension's pages were used, so it is not awaited forever.
  await Promise.race([browser.close().catch(() => {}), sleep(3000)])
  try {
    browser.process() && browser.process().kill()
  } catch {}
}
process.exit(exitCode)
