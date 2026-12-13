import type { Accent, Theme } from "../settings/settings";

/**
 * Makes a page light or dark, or lets it follow the system.
 *
 * @remarks
 * Every colour is defined with `light-dark()`, which picks its side by the element's
 * `color-scheme`. The stylesheets set it to `light dark`, so the system decides. A fixed
 * `color-scheme` on the root decides for the whole page.
 *
 * @param root - The page's root element.
 * @param theme - The theme.
 */
export function applyTheme(root: HTMLElement, theme: Theme): void {
  root.style.colorScheme = theme === "system" ? "" : theme;
}

/**
 * Gives a page an accent colour.
 *
 * @remarks
 * `tokens.css` works out every accent token from the hue and the chroma of the colour named in
 * the root's `data-accent`, so text in the accent colour stays readable in light and dark mode.
 *
 * @param root - The page's root element.
 * @param accent - The accent colour.
 */
export function applyAccent(root: HTMLElement, accent: Accent): void {
  root.dataset["accent"] = accent;
}
