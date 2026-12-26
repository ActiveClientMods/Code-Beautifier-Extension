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
 * Bun has no `DecompressionStream` before 1.3.3, so one made of `node:zlib` takes its place. It
 * is built on Bun's own streams, as the ones of happy-dom are incomplete.
 *
 * @packageDocumentation
 */
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { inflateSync } from "node:zlib";

const BunTransformStream = TransformStream;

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

/** Inflates zlib data. It gives everything at the end, where a browser gives it piece by piece. */
class Inflater extends BunTransformStream<Uint8Array, Uint8Array> {
  /** Creates a stream that inflates what is written to it. */
  constructor() {
    const chunks: Uint8Array[] = [];
    super({
      transform: (chunk) => {
        chunks.push(chunk);
      },
      flush: (controller) => {
        controller.enqueue(new Uint8Array(inflateSync(Buffer.concat(chunks))));
      },
    });
  }
}
Object.assign(globalThis, { DecompressionStream: Inflater });
