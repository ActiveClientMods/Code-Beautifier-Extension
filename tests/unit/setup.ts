/**
 * Gives the unit tests a DOM. Loaded before every test file, see `bunfig.toml`.
 *
 * @remarks
 * happy-dom parses simple XML faithfully, but not CDATA sections, doctypes, processing
 * instructions or `xml:space`. Tests create those nodes directly, or leave them to the
 * end-to-end test, which runs in a real browser.
 *
 * @packageDocumentation
 */
import { GlobalRegistrator } from "@happy-dom/global-registrator"

GlobalRegistrator.register()
