/**
 * Gives the unit tests a DOM. Loaded before every test file, see `bunfig.toml`.
 *
 * @remarks
 * happy-dom parses simple XML faithfully, but not CDATA sections, doctypes, processing
 * instructions or `xml:space`. Tests create those nodes directly, or leave them to the
 * end-to-end test, which runs in a real browser.
 *
 * It has no CSS Custom Highlight API, which every supported browser has, so the page's
 * highlights are kept in a plain map here, as sets of ranges.
 *
 * @packageDocumentation
 */
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();

/** A set of ranges the page highlights, as the CSS Custom Highlight API has it. */
class Highlight extends Set<AbstractRange> {
  /**
   * Creates a highlight.
   *
   * @param ranges - The ranges it starts with.
   */
  constructor(...ranges: AbstractRange[]) {
    super(ranges);
  }
}

// happy-dom makes a new CSS object on every access, so one is kept for the highlights
const css = CSS;
Object.defineProperty(css, "highlights", { value: new Map<string, Highlight>() });
Object.defineProperty(globalThis, "CSS", { value: css, configurable: true, writable: true });
Object.assign(globalThis, { Highlight });
