/**
 * The settings of websites: on which of them responses are formatted without a click.
 *
 * @packageDocumentation
 */
import { m } from "../paraglide/messages";
import { type AllowedSites, EVERY_SITE, loadAllowedSites, patternOf, readSite } from "../shared/sites";
import { getLog } from "../log/logging";
import { ACTION, CHOICE_ROW } from "../view/actions";
import { CLASS } from "../view/classes";
import type { Component } from "../view/component";
import { createButton, createElement } from "../view/dom";
import { createChoiceRow, createGroup, createRow } from "./controls";

/** The logger of the settings of websites. */
const log = getLog("options", "websites");

/** The choices of where responses are formatted without a click. */
const PLACES = ["allowed", "everywhere"] as const;

/**
 * The group of settings for websites.
 *
 * @remarks
 * The browser's permissions are what is set here, not a setting of the extension. So the group
 * shows what the browser says, also after a change in the browser's own settings.
 */
export class WebsitesGroup implements Component {
  readonly element = createElement("div", CLASS.websites);
  /** Tells the page that something was done, such as Saved. */
  readonly #confirm: (text: string) => void;
  readonly #field: HTMLInputElement;
  readonly #allow: HTMLButtonElement;

  /**
   * Creates the group. It stays empty until {@link WebsitesGroup.refresh} is called.
   *
   * @param confirm - Tells the page that something was done.
   */
  constructor(confirm: (text: string) => void) {
    this.#confirm = confirm;
    this.#field = this.#createField();
    this.#allow = createButton({ label: m.allowSite(), action: ACTION.allowSite, variant: "outline" });
    this.#allow.type = "submit";
  }

  /** Shows which websites the browser allows now. The focus stays on the same control. */
  async refresh(): Promise<void> {
    const allowed = await loadAllowedSites();
    // Not `:focus`, which matches nothing while the browser's question has the focus
    const active = document.activeElement;
    const focused =
      active instanceof HTMLElement && this.element.contains(active) ? active.dataset["action"] : undefined;
    this.element.replaceChildren(
      createGroup(m.groupWebsites(), [this.#createPlaceRow(allowed), this.#createSitesRow(allowed)]),
    );
    if (focused === undefined) return;
    // The website that was removed has no button any more
    const next = this.element.querySelector<HTMLElement>(`[data-action="${focused}"]`) ?? this.#field;
    next.focus({ preventScroll: true });
  }

  /**
   * Offers to allow a website: fills in its name and brings the button in front of the user. The
   * browser asks only after a click, so nothing is allowed yet.
   *
   * @param text - The website, as another page names it.
   */
  offer(text: string): void {
    this.#field.value = readSite(text) ?? "";
    this.element.scrollIntoView({ block: "center" });
    this.#allow.focus();
  }

  /**
   * Creates the row that chooses between the allowed websites and every website.
   *
   * @param allowed - What the browser allows now.
   * @returns The row.
   */
  #createPlaceRow(allowed: AllowedSites): HTMLElement {
    return createChoiceRow(m.formatResponses(), m.formatResponsesDescription(), {
      action: CHOICE_ROW.formatResponses,
      choices: PLACES,
      labelOf: (place) => (place === "allowed" ? m.onAllowedSites() : m.onEverySite()),
      current: allowed.isEverywhere ? "everywhere" : "allowed",
      onChoose: (place) => {
        if (place === "everywhere") this.#request(EVERY_SITE);
        else this.#remove([EVERY_SITE], allowed);
      },
    });
  }

  /**
   * Creates the row with the allowed websites and the field to allow another one.
   *
   * @param allowed - What the browser allows now.
   * @returns The row.
   */
  #createSitesRow(allowed: AllowedSites): HTMLElement {
    const { sites } = allowed;
    const form = createElement("form", CLASS.optionButtons);
    form.noValidate = true;
    form.append(this.#field, this.#allow);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      this.#allowTyped();
    });
    const row = createRow(m.allowedSites(), m.allowedSitesDescription(), form);
    if (sites.size === 0) return row;
    const list = createElement("ul", CLASS.siteList);
    for (const [site, patterns] of sites) list.appendChild(this.#createSite(site, patterns, allowed));
    row.appendChild(list);
    return row;
  }

  /**
   * Creates the entry of an allowed website.
   *
   * @param site - Its host.
   * @param patterns - Its patterns.
   * @param allowed - What the browser allows now.
   * @returns The entry.
   */
  #createSite(site: string, patterns: readonly string[], allowed: AllowedSites): HTMLElement {
    const entry = createElement("li", CLASS.site);
    entry.append(
      createElement("span", undefined, site),
      createButton({
        label: m.removeSite({ site }),
        action: ACTION.removeSite,
        icon: "close",
        iconOnly: true,
        onClick: () => {
          this.#remove(patterns, allowed);
        },
      }),
    );
    return entry;
  }

  /**
   * Creates the field for the name of a website.
   *
   * @returns The field.
   */
  #createField(): HTMLInputElement {
    const field = createElement("input", [CLASS.input, CLASS.siteField]);
    field.type = "text";
    field.placeholder = "api.example.com";
    field.spellcheck = false;
    field.autocapitalize = "none";
    field.dataset["action"] = ACTION.siteToAllow;
    field.setAttribute("aria-label", m.siteToAllow());
    field.addEventListener("input", () => {
      field.setCustomValidity("");
    });
    return field;
  }

  /** Asks for the website in the field, or says that it is none. */
  #allowTyped(): void {
    const site = readSite(this.#field.value);
    if (site === undefined) {
      this.#field.setCustomValidity(m.siteNotReadable());
      this.#field.reportValidity();
      return;
    }
    this.#request(patternOf(site), () => {
      this.#field.value = "";
    });
  }

  /**
   * Lets the browser ask the user for access to a website.
   *
   * @remarks
   * Firefox lets an extension ask only while it handles a click, so nothing may be waited for
   * before the request.
   *
   * @param pattern - The pattern of the website.
   * @param onAllowed - Called when the user allowed it.
   */
  #request(pattern: string, onAllowed?: () => void): void {
    void chrome.permissions
      .request({ origins: [pattern] })
      .catch((error: unknown) => {
        log.warning("The browser didn't ask for access {error}", { error });
        return false;
      })
      .then((isAllowed) => {
        log.info("Asked for access to a site, allowed: {isAllowed}", { isAllowed });
        if (isAllowed) onAllowed?.();
        this.#confirm(isAllowed ? m.saved() : m.siteNotAllowed());
        return this.refresh();
      });
  }

  /**
   * Gives up access to websites.
   *
   * @param patterns - Their patterns.
   * @param allowed - What the browser allowed until now.
   */
  #remove(patterns: readonly string[], allowed: AllowedSites): void {
    const others = allowed.patterns.filter((pattern) => !patterns.includes(pattern));
    void removeOnly(patterns, others)
      .catch((error: unknown) => {
        log.warning("The browser kept the access {error}", { error });
        return false;
      })
      .then((isRemoved) => {
        log.info("Gave up access to a site: {isRemoved}", { isRemoved });
        if (isRemoved) this.#confirm(m.saved());
        return this.refresh();
      });
  }
}

/**
 * Gives up access to websites, and keeps it for all others.
 *
 * @remarks
 * Edge and Chrome also take away the websites that a wider pattern covers, such as every single
 * one along with every website. They give these back without a question, as the user allowed them before.
 *
 * @param patterns - The patterns to give up.
 * @param others - The patterns to keep.
 * @returns Whether the browser took the access away.
 */
async function removeOnly(patterns: readonly string[], others: readonly string[]): Promise<boolean> {
  const isRemoved = await chrome.permissions.remove({ origins: patterns });
  const { patterns: left } = await loadAllowedSites();
  const lost = others.filter((pattern) => !left.includes(pattern));
  if (lost.length > 0) await chrome.permissions.request({ origins: lost });
  return isRemoved;
}
