import { m } from "../../paraglide/messages";
import { STANDALONE_HASH } from "../../shared/messages";
import { Menu, type MenuPlace } from "../../view/components/menu";
import { addToGroup, moveGroup, renameGroup, setGroupCollapsed } from "../state/groups";
import { activateTab, closeTab, moveTab, renameTab } from "../state/tabs";
import { groupById, tabById, type Workspace } from "../state/workspace";
import type { TabStripActions } from "../tab-strip/tab-strip";
import { compareMenuEntries, groupMenuEntries, type MenuActions, tabMenuEntries } from "./tab-menus";

/** What the menus and the tab strip may ask of the workspace. */
export interface WorkspaceControl {
  /** Returns the tabs as they are now. */
  readonly current: () => Workspace;
  /** Changes the tabs, given how they are when it is asked. */
  readonly change: (next: (workspace: Workspace) => Workspace) => void;
  /** Starts renaming a tab in the strip. */
  readonly rename: (id: string) => void;
  /** Starts renaming a group in the strip. */
  readonly renameGroup: (groupId: string) => void;
  /** Reads a tab's file again from disk. */
  readonly reload: (id: string) => void;
  /** Lets the user pick files and opens them in new tabs. */
  readonly pickFiles: () => void;
}

/**
 * The menus of the workspace: of a tab, of a group and of the files a tab can be compared with.
 * It also tells the tab strip what its clicks, keys and drags do.
 */
export class WorkspaceMenus {
  readonly #control: WorkspaceControl;
  readonly #menu = new Menu(m.tabMenu());
  readonly #groupMenu = new Menu(m.groupMenu());
  readonly #compareMenu = new Menu(m.compareMenu());

  /**
   * Creates the menus, closed.
   *
   * @param control - What they may ask of the workspace.
   */
  constructor(control: WorkspaceControl) {
    this.#control = control;
  }

  /**
   * The elements of the menus, which the page holds.
   *
   * @returns The elements.
   */
  get elements(): HTMLElement[] {
    return [this.#menu.element, this.#groupMenu.element, this.#compareMenu.element];
  }

  /**
   * Opens the menu of a tab.
   *
   * @param id - The tab's id.
   * @param place - Where the menu opens.
   */
  openTabMenu(id: string, place: MenuPlace): void {
    const workspace = this.#control.current();
    const tab = tabById(workspace, id);
    if (tab) this.#menu.open(tabMenuEntries(workspace, tab, this.#actions(place)), place);
  }

  /**
   * Opens the menu of a group.
   *
   * @param groupId - The group's id.
   * @param place - Where the menu opens.
   */
  openGroupMenu(groupId: string, place: MenuPlace): void {
    const workspace = this.#control.current();
    const group = groupById(workspace, groupId);
    if (group) this.#groupMenu.open(groupMenuEntries(workspace, group, this.#actions(place)), place);
  }

  /**
   * Returns what the tab strip asks the workspace to do.
   *
   * @returns The actions.
   */
  stripActions(): TabStripActions {
    const { change, current } = this.#control;
    return {
      activate: (id) => {
        change((workspace) => activateTab(workspace, id));
      },
      close: (id) => {
        change((workspace) => closeTab(workspace, id));
      },
      move: (id, index) => {
        change((workspace) => moveTab(workspace, id, index));
      },
      rename: (id, label) => {
        change((workspace) => renameTab(workspace, id, label));
      },
      openMenu: (id, place) => {
        this.openTabMenu(id, place);
      },
      add: () => {
        this.#control.pickFiles();
      },
      toggleGroup: (groupId) => {
        const group = groupById(current(), groupId);
        if (group) change((workspace) => setGroupCollapsed(workspace, groupId, !group.collapsed));
      },
      renameGroup: (groupId, name) => {
        change((workspace) => renameGroup(workspace, groupId, name));
      },
      openGroupMenu: (groupId, place) => {
        this.openGroupMenu(groupId, place);
      },
      addToGroup: (tabId, groupId) => {
        change((workspace) => addToGroup(workspace, tabId, groupId));
      },
      moveGroup: (groupId, index) => {
        change((workspace) => moveGroup(workspace, groupId, index));
      },
    };
  }

  /**
   * Returns what the entries of the menus ask the workspace to do.
   *
   * @param place - Where the menu opened, where the menus it opens open too.
   * @returns The actions.
   */
  #actions(place: MenuPlace): MenuActions {
    const control = this.#control;
    return {
      change: control.change,
      rename: control.rename,
      renameGroup: control.renameGroup,
      reload: control.reload,
      openCompareMenu: (tab) => {
        this.#compareMenu.open(compareMenuEntries(this.#control.current(), tab, this.#actions(place)), place);
      },
      openGroupMenu: (groupId) => {
        this.openGroupMenu(groupId, place);
      },
      openInOwnTab: (url) => {
        void chrome.tabs.create({ url: `${url}${STANDALONE_HASH}` });
      },
    };
  }
}
