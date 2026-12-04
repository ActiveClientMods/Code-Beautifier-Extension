/*
 * Local XML Beautifier: content script
 *
 * Runs only on local files whose address ends in .xml (see manifest.json).
 * It takes the XML that Edge has already parsed, removes Edge's built-in
 * viewer and draws its own view in the same tab.
 *
 * What it does NOT do: no network requests, no storage, no messages to other
 * tabs or to the extension itself. The only browser API it uses besides the
 * page is the clipboard, and only when you click one of the Copy buttons.
 */
(() => {
  "use strict";

  // ---- Settings you may want to change -------------------------------------
  const COPY_INDENT = "  "; // indentation used by the Copy buttons
  const INLINE_MAX = 80; // text up to this length stays on one line with its tags
  const WRAP_ATTRS_AT = 100; // longer opening tags get one attribute per line
  const START_LINES = 3000; // on opening, unfold level by level until about this many lines show
  // --------------------------------------------------------------------------

  const XHTML = "http://www.w3.org/1999/xhtml";
  const N = Node;

  if (document.documentElement && document.documentElement.classList.contains("xb-root")) return;

  // ===== 1. Read the XML =====================================================

  function readSource() {
    let nodes;
    let raw = null; // exact file text, only available for files Edge shows as plain text
    let decl = "";

    if (document.contentType === "text/plain") {
      // Only happens if you add non-XML file types (e.g. *.config) to manifest.json.
      raw = document.body ? document.body.textContent : "";
      nodes = Array.from(new DOMParser().parseFromString(raw, "application/xml").childNodes);
      const m = raw.match(/^﻿?\s*(<\?xml\s[^?]*\?>)/);
      if (m) decl = m[1];
      document.replaceChildren();
    } else {
      // Edge's own viewer moves the parsed XML into this hidden element.
      const holder = document.getElementById("webkit-xml-viewer-source-xml");
      nodes = Array.from((holder || document).childNodes);
      document.replaceChildren();
      // An empty XML document serializes to just its <?xml ...?> declaration, if the file had one.
      decl = new XMLSerializer().serializeToString(document);
    }

    // When the XML is not well-formed, Edge inserts a <parsererror> element
    // and keeps only what it read before the error.
    let error = null;
    for (const n of nodes) {
      if (n.nodeType !== N.ELEMENT_NODE) continue;
      const found = n.localName === "parsererror" ? [n] : Array.from(n.getElementsByTagNameNS(XHTML, "parsererror"));
      for (const pe of found) {
        if (!error) {
          const detail = pe.querySelector("div");
          const text = (detail || pe).textContent.trim();
          const m = text.match(/line (\d+) at column (\d+):\s*([\s\S]*)/);
          error = m ? { line: +m[1], col: +m[2], text: m[3].trim() } : { text };
        }
        pe.remove();
      }
    }
    if (error) {
      // If nothing was readable, Edge wraps the message in <html><body>: drop that wrapper.
      nodes = nodes.filter(
        (n) =>
          !(n.nodeType === N.ELEMENT_NODE && n.namespaceURI === XHTML && n.localName === "html" && !n.querySelector("body > *")),
      );
    }
    return { nodes, raw, decl, error };
  }

  // ===== 2. Shared layout rules (used by both the view and Copy) ============

  const isBlank = (n) => n.nodeType === N.TEXT_NODE && !/\S/.test(n.data);
  const kidsOf = (el) => Array.from(el.childNodes).filter((n) => !isBlank(n));
  const escText = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  // Text kept exactly (xml:space="preserve"): ">" only needs escaping in "]]>", and a
  // carriage return can only have come from &#13;, so it is written that way again.
  const escExact = (s) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/]]>/g, "]]&gt;").replace(/\r/g, "&#13;");
  const escAttr = (s) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/"/g, "&quot;")
      .replace(/\n/g, "&#10;")
      .replace(/\r/g, "&#13;")
      .replace(/\t/g, "&#9;");
  const isNsAttr = (a) => a.name === "xmlns" || a.name.startsWith("xmlns:");

  // xml:space="preserve" (inherited, until an xml:space="default") means every
  // whitespace character inside is content: such elements are never re-indented.
  const XML_NS = "http://www.w3.org/XML/1998/namespace";
  function spacePreserved(el) {
    for (let e = el; e && e.nodeType === N.ELEMENT_NODE; e = e.parentNode) {
      const v = e.getAttributeNS(XML_NS, "space");
      if (v === "preserve") return true;
      if (v === "default") return false;
    }
    return false;
  }

  // How an element is drawn: 'empty' <a/>, 'inline' <a>short text</a>, 'block',
  // or 'raw': whitespace-preserving content shown exactly as it is, on the tag's line.
  function layout(el) {
    if (!el.firstChild) return { kind: "empty" };
    if (spacePreserved(el)) {
      const k = el.firstChild;
      if (!k.nextSibling && (k.nodeType === N.TEXT_NODE || k.nodeType === N.CDATA_SECTION_NODE)) {
        if (!/[\r\n]/.test(k.data) && k.data.length <= INLINE_MAX) return { kind: "inline", node: k, text: k.data, exact: true };
      }
      return { kind: "raw" };
    }
    const kids = kidsOf(el);
    if (kids.length === 0) return { kind: "inline", node: null, text: "" };
    if (kids.length === 1) {
      const k = kids[0];
      if (k.nodeType === N.TEXT_NODE || k.nodeType === N.CDATA_SECTION_NODE) {
        const text = k.nodeType === N.TEXT_NODE ? k.data.trim() : k.data;
        if (!text.includes("\n") && text.length <= INLINE_MAX) return { kind: "inline", node: k, text };
      }
    }
    return { kind: "block", kids };
  }

  // Remove the indentation that the lines of multi-line text or comments share.
  // (The first line is left out when it starts right after the tag.)
  function reindent(s) {
    const lines = s.replace(/\r\n?/g, "\n").split("\n");
    const skipFirst = !/^[ \t]*\n/.test(s.replace(/\r\n?/g, "\n"));
    const indents = lines.filter((l, i) => (i > 0 || !skipFirst) && /\S/.test(l)).map((l) => l.match(/^[ \t]*/)[0].length);
    const cut = indents.length ? Math.min(...indents) : 0;
    return lines.map((l, i) => (i === 0 && skipFirst ? l : l.slice(cut)));
  }
  function textLines(s) {
    const lines = reindent(s).map((l) => l.trimEnd());
    while (lines.length && !lines[0]) lines.shift();
    while (lines.length && !lines[lines.length - 1]) lines.pop();
    if (lines.length) lines[0] = lines[0].trimStart();
    return lines;
  }

  const wrapsAttrs = (el) =>
    el.attributes.length > 1 &&
    el.nodeName.length + 1 + Array.from(el.attributes).reduce((n, a) => n + a.name.length + escAttr(a.value).length + 4, 0) >
      WRAP_ATTRS_AT;
  const piText = (n) => `<?${n.target}${n.data ? " " + n.data : ""}?>`;
  const doctypeText = (n) =>
    `<!DOCTYPE ${n.name}` +
    (n.publicId ? ` PUBLIC "${n.publicId}"` : n.systemId ? " SYSTEM" : "") +
    (n.systemId ? ` "${n.systemId}"` : "") +
    ">";

  // ===== 3. Copy as formatted text ==========================================

  const attrsText = (el) => Array.from(el.attributes).map((a) => ` ${a.name}="${escAttr(a.value)}"`).join("");
  // Content of a whitespace-preserving element, exactly as it is (no indentation added).
  function exactText(node) {
    switch (node.nodeType) {
      case N.ELEMENT_NODE: {
        const inner = Array.from(node.childNodes).map(exactText).join("");
        const open = `<${node.nodeName}${attrsText(node)}`;
        return node.firstChild ? `${open}>${inner}</${node.nodeName}>` : `${open}/>`;
      }
      case N.TEXT_NODE:
        return escExact(node.data);
      case N.CDATA_SECTION_NODE:
        return `<![CDATA[${node.data}]]>`;
      case N.COMMENT_NODE:
        return `<!--${node.data}-->`;
      case N.PROCESSING_INSTRUCTION_NODE:
        return piText(node);
    }
    return "";
  }

  function toText(node, depth, out) {
    const pad = COPY_INDENT.repeat(depth);
    switch (node.nodeType) {
      case N.ELEMENT_NODE: {
        const name = node.nodeName;
        const attrs = Array.from(node.attributes).map((a) => `${a.name}="${escAttr(a.value)}"`);
        const open = wrapsAttrs(node)
          ? `<${name}\n` + attrs.map((a) => pad + COPY_INDENT + a).join("\n")
          : `<${name}` + attrs.map((a) => " " + a).join("");
        const lay = layout(node);
        if (lay.kind === "empty") out.push(pad + open + "/>");
        else if (lay.kind === "raw") {
          out.push(`${pad}${open}>${Array.from(node.childNodes).map(exactText).join("")}</${name}>`);
        } else if (lay.kind === "inline") {
          const esc = lay.exact ? escExact : escText;
          const inner = !lay.node ? "" : lay.node.nodeType === N.TEXT_NODE ? esc(lay.text) : `<![CDATA[${lay.text}]]>`;
          out.push(`${pad}${open}>${inner}</${name}>`);
        } else {
          out.push(pad + open + ">");
          for (const k of lay.kids) toText(k, depth + 1, out);
          out.push(`${pad}</${name}>`);
        }
        break;
      }
      case N.TEXT_NODE:
        for (const l of textLines(node.data)) out.push(pad + escText(l));
        break;
      case N.CDATA_SECTION_NODE:
        out.push(`${pad}<![CDATA[${node.data}]]>`);
        break;
      case N.COMMENT_NODE:
        out.push(pad + "<!--" + reindent(node.data).join("\n" + pad) + "-->");
        break;
      case N.PROCESSING_INSTRUCTION_NODE:
        out.push(pad + piText(node));
        break;
      case N.DOCUMENT_TYPE_NODE:
        out.push(pad + doctypeText(node));
        break;
    }
    return out;
  }
  const formatted = (nodes, decl) => (decl ? [decl] : []).concat(...nodes.map((n) => toText(n, 0, []))).join("\n") + "\n";

  // ===== 4. Build the view ==================================================

  function h(tag, cls, text) {
    const e = document.createElementNS(XHTML, tag); // this is an XML page: HTML elements need the namespace
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  const tok = (parent, cls, text) => parent.appendChild(h("span", cls, text));

  // Text that is already escaped; entity references like &amp; get their own colour.
  function withEntities(parent, cls, escaped) {
    for (const part of escaped.split(/(&#?\w+;)/)) {
      if (part) tok(parent, part[0] === "&" ? "xb-ent" : cls, part);
    }
  }
  function nameTok(parent, name, cls) {
    const i = name.indexOf(":");
    if (i > 0) {
      tok(parent, "xb-prefix", name.slice(0, i + 1));
      tok(parent, cls, name.slice(i + 1));
    } else tok(parent, cls, name);
  }
  function openTag(line, el, selfClose, noWrap) {
    tok(line, "xb-p", "<");
    nameTok(line, el.nodeName, "xb-tag");
    const wrap = !noWrap && wrapsAttrs(el);
    let last = line;
    for (const a of el.attributes) {
      last = wrap ? line.appendChild(h("span", "xb-attrline")) : line;
      if (!wrap) tok(last, null, " ");
      if (isNsAttr(a)) tok(last, "xb-attr xb-ns", a.name);
      else nameTok(last, a.name, "xb-attr");
      tok(last, "xb-p", "=");
      tok(last, "xb-val", '"');
      withEntities(last, "xb-val", escAttr(a.value));
      tok(last, "xb-val", '"');
    }
    tok(last, "xb-p", selfClose ? "/>" : ">");
  }
  function closeTag(parent, el) {
    const s = parent.appendChild(h("span", "xb-endtag"));
    tok(s, "xb-p", "</");
    nameTok(s, el.nodeName, "xb-tag");
    tok(s, "xb-p", ">");
  }

  // Whitespace-preserving content: highlighted, but with every character kept where it is.
  function renderExact(parent, node) {
    switch (node.nodeType) {
      case N.ELEMENT_NODE:
        openTag(parent, node, !node.firstChild, true);
        if (node.firstChild) {
          for (const k of node.childNodes) renderExact(parent, k);
          closeTag(parent, node);
        }
        break;
      case N.TEXT_NODE:
        withEntities(parent, "xb-txt", escExact(node.data));
        break;
      case N.CDATA_SECTION_NODE:
        tok(parent, "xb-cdata", "<![CDATA[");
        tok(parent, "xb-txt", node.data);
        tok(parent, "xb-cdata", "]]>");
        break;
      case N.COMMENT_NODE:
        tok(parent, "xb-comment", `<!--${node.data}-->`);
        break;
      case N.PROCESSING_INSTRUCTION_NODE:
        tok(parent, "xb-pi", piText(node));
        break;
    }
  }

  const nodeOf = new WeakMap(); // view block -> XML element
  const kidsBox = (block) => block.children[1];

  function renderNode(node, depth) {
    switch (node.nodeType) {
      case N.ELEMENT_NODE:
        return renderElement(node, depth);
      case N.TEXT_NODE: {
        const d = h("div", "xb-line xb-text");
        withEntities(d, "xb-txt", textLines(node.data).map(escText).join("\n"));
        return d;
      }
      case N.CDATA_SECTION_NODE: {
        const d = h("div", "xb-line");
        tok(d, "xb-cdata", "<![CDATA[");
        tok(d, "xb-txt", node.data);
        tok(d, "xb-cdata", "]]>");
        return d;
      }
      case N.COMMENT_NODE:
        return h("div", "xb-line xb-comment", "<!--" + reindent(node.data).join("\n") + "-->");
      case N.PROCESSING_INSTRUCTION_NODE:
        return h("div", "xb-line xb-pi", piText(node));
      case N.DOCUMENT_TYPE_NODE:
        return h("div", "xb-line xb-pi", doctypeText(node));
    }
    return null;
  }

  function renderElement(el, depth) {
    const block = h("div", "xb-el");
    nodeOf.set(block, el);
    const lay = layout(el);
    const open = block.appendChild(h("div", "xb-line xb-open"));

    if (lay.kind === "raw") {
      block.classList.add("xb-leaf", "xb-exact");
      open.title = 'xml:space="preserve": whitespace inside is shown exactly as in the file';
      renderExact(open, el);
      return block;
    }
    if (lay.kind !== "block") {
      block.classList.add("xb-leaf");
      openTag(open, el, lay.kind === "empty");
      if (lay.kind === "inline") {
        if (lay.node && lay.node.nodeType === N.TEXT_NODE) withEntities(open, "xb-txt", (lay.exact ? escExact : escText)(lay.text));
        else if (lay.node) {
          tok(open, "xb-cdata", "<![CDATA[");
          tok(open, "xb-txt", lay.text);
          tok(open, "xb-cdata", "]]>");
        }
        closeTag(open, el);
      }
      return block;
    }

    block.classList.add("xb-folded");
    block.dataset.depth = depth;
    open.appendChild(h("span", "xb-fold")).title = "Fold / unfold (Alt+click: everything inside too)";
    openTag(open, el, false);
    const nEls = lay.kids.filter((k) => k.nodeType === N.ELEMENT_NODE).length;
    tok(open, "xb-more", "…").title =
      `${nEls} child element${nEls === 1 ? "" : "s"}` +
      (lay.kids.length > nEls ? `, ${lay.kids.length - nEls} other node${lay.kids.length - nEls === 1 ? "" : "s"}` : "") +
      " (click to unfold)";
    closeTag(open.appendChild(h("span", "xb-inclose")), el);
    const kids = block.appendChild(h("div", "xb-kids xb-g" + (depth % 6)));
    kids.dataset.pending = "1"; // children are drawn the first time this is unfolded
    closeTag(block.appendChild(h("div", "xb-line xb-close")), el);
    return block;
  }

  function ensureKids(block) {
    const box = kidsBox(block);
    if (!box.dataset.pending) return;
    delete box.dataset.pending;
    const depth = +block.dataset.depth + 1;
    const frag = document.createDocumentFragment();
    for (const k of kidsOf(nodeOf.get(block))) {
      const v = renderNode(k, depth);
      if (v) frag.appendChild(v);
    }
    box.appendChild(frag);
  }

  const foldable = (parent) => Array.from(parent.children).filter((c) => c.matches(".xb-el:not(.xb-leaf)"));

  function setFolded(block, folded, deep) {
    if (!folded) ensureKids(block);
    block.classList.toggle("xb-folded", folded);
    if (deep && !kidsBox(block).dataset.pending) foldable(kidsBox(block)).forEach((b) => setFolded(b, folded, true));
  }

  // Show `level` levels: elements shallower than that are unfolded, the rest folded.
  function setLevel(container, level) {
    const walk = (block, depth) => {
      if (depth < level) {
        setFolded(block, false);
        foldable(kidsBox(block)).forEach((b) => walk(b, depth + 1));
      } else {
        setFolded(block, true, true);
      }
    };
    foldable(container).forEach((b) => walk(b, 0));
  }

  // On opening: unfold whole levels while the number of visible lines stays
  // under `budget` (the top level is always unfolded). Keeps big files fast.
  function openLevels(budget) {
    let level = foldable(doc),
      first = true;
    while (level.length) {
      const cost = level.reduce((n, b) => n + kidsOf(nodeOf.get(b)).length, 0);
      if (!first && cost > budget) break;
      budget -= cost;
      first = false;
      level.forEach((b) => setFolded(b, false));
      level = level.flatMap((b) => foldable(kidsBox(b)));
    }
  }

  // ===== 5. Page ===========================================================

  const src = readSource();
  const fileName = decodeURIComponent(location.pathname.split("/").pop());

  let elementCount = 0,
    maxDepth = 0;
  (function count(list, d) {
    for (const n of list) {
      if (n.nodeType !== N.ELEMENT_NODE) continue;
      elementCount++;
      if (d + 1 > maxDepth) maxDepth = d + 1;
      count(n.children, d + 1);
    }
  })(src.nodes, 0);

  const html = h("html", "xb-root");
  const head = html.appendChild(h("head"));
  head.appendChild(h("title", null, fileName));
  const body = html.appendChild(h("body"));
  document.appendChild(html);

  // Toolbar
  const bar = body.appendChild(h("div", "xb-bar"));
  bar.appendChild(h("span", "xb-file", fileName));
  bar.appendChild(
    h("span", "xb-stats", `${elementCount.toLocaleString()} element${elementCount === 1 ? "" : "s"} · depth ${maxDepth}`),
  );

  function button(parent, label, title, onClick) {
    const b = parent.appendChild(h("button", "xb-btn", label));
    b.type = "button";
    if (title) b.title = title;
    b.addEventListener("click", onClick);
    return b;
  }

  const viewSeg = bar.appendChild(h("span", "xb-seg"));
  const btnPretty = button(viewSeg, "Beautified", "Highlighted, indented view", () => showSource(false));
  const btnSource = button(viewSeg, "Source", "The XML as Edge read it, unformatted", () => showSource(true));

  const foldSeg = bar.appendChild(h("span", "xb-seg xb-foldctl"));
  button(foldSeg, "Expand all", null, () => setLevel(doc, Infinity));
  button(foldSeg, "Collapse all", null, () => setLevel(doc, 0));
  const levelSeg = bar.appendChild(h("span", "xb-seg xb-foldctl"));
  levelSeg.appendChild(h("span", "xb-label", "Levels"));
  for (const n of [1, 2, 3, 4, 5]) button(levelSeg, String(n), `Show ${n} level${n > 1 ? "s" : ""}`, () => setLevel(doc, n));

  const btnWrap = button(bar, "Wrap", "Wrap long lines", () => {
    const on = body.classList.toggle("xb-nowrap");
    btnWrap.setAttribute("aria-pressed", String(!on));
  });
  btnWrap.setAttribute("aria-pressed", "true");

  const btnCopy = button(bar, "Copy", "Copy the whole file (formatted, or as-is in Source view)", () =>
    copy(sourceMode ? sourceText() : formatted(src.nodes, src.decl), btnCopy),
  );

  // Error banner
  if (src.error) {
    const e = body.appendChild(h("div", "xb-error"));
    const where = src.error.line ? `Line ${src.error.line}, column ${src.error.col}: ` : "";
    e.appendChild(h("strong", null, "This file is not well-formed XML. "));
    e.appendChild(h("span", null, where + src.error.text));
    const lines = src.raw ? src.raw.split(/\r\n?|\n/) : null;
    if (lines && src.error.line && lines[src.error.line - 1] != null) {
      const ln = String(src.error.line);
      e.appendChild(
        h(
          "pre",
          null,
          `${ln} | ${lines[src.error.line - 1]}\n${" ".repeat(ln.length)} | ${" ".repeat(Math.max(0, src.error.col - 1))}^`,
        ),
      );
    }
    e.appendChild(
      h(
        "div",
        "xb-note",
        src.nodes.length
          ? "Edge stops reading at the first error, so only the part before it is shown below."
          : "Nothing before the error could be read.",
      ),
    );
    if (src.nodes.length) {
      button(e, "Jump to where reading stopped", null, () => {
        showSource(false);
        if (stopMarker) stopMarker.scrollIntoView({ block: "center" });
      });
    }
  }

  // Beautified view
  const doc = body.appendChild(h("div", "xb-doc"));
  if (src.decl) doc.appendChild(h("div", "xb-line xb-pi", src.decl));
  for (const n of src.nodes) {
    const v = renderNode(n, 0);
    if (v) doc.appendChild(v);
  }
  openLevels(START_LINES);

  let stopMarker = null;
  if (src.error) {
    // Unfold the last branch so the end of what was read is visible, and mark
    // its closing tags: Edge stopped reading inside this branch, so they may
    // not exist in the file.
    const unsure = "Edge stopped reading near here, so this closing tag may be missing from the file";
    let b = foldable(doc).pop(),
      box = doc;
    while (b) {
      setFolded(b, false);
      b.classList.add("xb-unsure");
      b.lastElementChild.title = unsure;
      box = kidsBox(b);
      const last = box.lastElementChild;
      if (last && last.matches(".xb-leaf")) {
        last.classList.add("xb-unsure");
        last.title = unsure;
      }
      b = last && last.matches(".xb-el:not(.xb-leaf)") ? last : null;
    }
    stopMarker = box.appendChild(
      h(
        "div",
        "xb-line xb-stop",
        "⚠ Last content Edge could read is above" +
          (src.error.line ? ` — the error is at line ${src.error.line}, column ${src.error.col}` : ""),
      ),
    );
  }

  // Source view (built the first time it is opened)
  let sourceMode = false,
    sourcePre = null;
  const sourceText = () =>
    src.raw != null
      ? src.raw
      : (src.decl ? src.decl + "\n" : "") + src.nodes.map((n) => new XMLSerializer().serializeToString(n)).join("\n");
  function showSource(on) {
    sourceMode = on;
    if (on && !sourcePre) {
      sourcePre = body.insertBefore(h("pre", "xb-source", sourceText()), status);
      if (src.raw == null)
        sourcePre.title = "Rebuilt from what Edge parsed: quoting and entities may differ slightly from the file";
    }
    doc.classList.toggle("xb-hidden", on);
    if (sourcePre) sourcePre.classList.toggle("xb-hidden", !on);
    bar.classList.toggle("xb-in-source", on);
    btnPretty.setAttribute("aria-pressed", String(!on));
    btnSource.setAttribute("aria-pressed", String(on));
  }

  // Status bar: path of the hovered / selected element
  const status = body.appendChild(h("div", "xb-status"));
  const crumbs = status.appendChild(h("span", "xb-crumbs"));
  const btnCopyEl = button(
    status,
    "Copy element",
    "Copy the selected element, formatted",
    () => selected && copy(toText(nodeOf.get(selected), 0, []).join("\n") + "\n", btnCopyEl),
  );
  const parentBlock = (b) => b.parentElement && b.parentElement.closest(".xb-el");
  function pathOf(block) {
    const p = [];
    for (let b = block; b; b = parentBlock(b)) p.unshift(b);
    return p;
  }
  function crumbLabel(block) {
    const el = nodeOf.get(block);
    let label = el.nodeName;
    const parent = parentBlock(block) && nodeOf.get(parentBlock(block));
    if (parent) {
      const same = Array.from(parent.children).filter((c) => c.nodeName === el.nodeName);
      if (same.length > 1) label += `[${same.indexOf(el) + 1}]`;
    }
    return label;
  }
  function showPath(block) {
    crumbs.replaceChildren();
    if (!block) {
      crumbs.appendChild(
        h(
          "span",
          "xb-hint",
          "Hover a line to see where it sits · click a tag to select it · Alt+click an arrow to fold everything inside",
        ),
      );
    } else {
      pathOf(block).forEach((b, i) => {
        if (i) crumbs.appendChild(h("span", "xb-sep", "›"));
        const c = crumbs.appendChild(h("span", "xb-crumb", crumbLabel(b)));
        const id = nodeOf.get(b).getAttribute("id") || nodeOf.get(b).getAttribute("name");
        if (id) c.appendChild(h("span", "xb-crumb-id", ` ${id}`));
        c.addEventListener("click", () => {
          select(b);
          reveal(b);
        });
      });
    }
    btnCopyEl.disabled = !selected;
  }

  let hovered = null,
    selected = null;
  function setHover(block) {
    if (block === hovered) return;
    if (hovered) hovered.classList.remove("xb-hl");
    hovered = block;
    if (hovered) hovered.classList.add("xb-hl");
    showPath(hovered || selected);
  }
  function select(block) {
    if (selected) selected.classList.remove("xb-sel");
    selected = block;
    if (selected) selected.classList.add("xb-sel");
    showPath(hovered || selected);
  }
  function reveal(block) {
    for (let b = parentBlock(block); b; b = parentBlock(b)) setFolded(b, false);
    block.scrollIntoView({ block: "center" });
  }

  doc.addEventListener("mouseover", (e) => setHover(e.target.closest(".xb-el")));
  doc.addEventListener("mouseleave", () => setHover(null));
  doc.addEventListener("click", (e) => {
    const t = e.target;
    const block = t.closest(".xb-el");
    if (!block) return;
    if (t.closest(".xb-fold")) {
      setFolded(block, !block.classList.contains("xb-folded"), e.altKey);
    } else if (t.closest(".xb-more")) {
      setFolded(block, false, e.altKey);
    } else if (t.closest(".xb-open, .xb-close") && window.getSelection().isCollapsed) {
      select(selected === block ? null : block);
    }
  });
  showSource(false);
  showPath(null);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") select(null);
  });

  async function copy(text, btn) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = body.appendChild(h("textarea"));
      ta.value = text;
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    const label = btn.textContent;
    btn.textContent = "Copied ✓";
    setTimeout(() => {
      btn.textContent = label;
    }, 1200);
  }
})();
