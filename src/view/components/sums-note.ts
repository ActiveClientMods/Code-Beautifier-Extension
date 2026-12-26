import type { Checks, Finding } from "../../formats/core/syntax";
import { m } from "../../paraglide/messages";
import { ACTION } from "../actions";
import { CLASS } from "../classes";
import { createButton, createElement } from "../dom";
import { createIcon } from "../icons";
import { createStampValue, formatCount, type StampFact } from "./stamp";

/** How many wrong sums the note shows before it folds the others away. */
const SHOWN = 5;

/**
 * Creates the cell of the toolbar's stamp that says whether the sums of a file add up.
 *
 * @param checks - What checking the sums found.
 * @returns The cell. Its tooltip says what was not checked, and that it is no full validation.
 */
export function createSumsFact({ findings, done, skipped }: Checks<object>): StampFact {
  const count = findings.length;
  const text = count > 0 ? m.sumsWrong({ count: formatCount(count) }) : done > 0 ? m.sumsRight() : m.sumsNotChecked();
  const value = createStampValue(CLASS.sums, text);
  value.classList.toggle(CLASS.sumsWrong, count > 0);
  value.title = [...skipped, m.sumsHint()].join("\n");
  return [m.stampSums(), value];
}

/**
 * Creates the note that lists the sums of a file that are wrong.
 *
 * @param checks - What checking the sums found, with at least one wrong sum.
 * @param onGoTo - Goes to the entry of a sum.
 * @returns The note.
 */
export function createSumsNote<N extends object>(
  { findings, skipped }: Checks<N>,
  onGoTo: (node: N) => void,
): HTMLElement {
  const note = createElement("section", CLASS.sumsNote);
  const title = createElement("div", CLASS.errorTitle);
  title.append(createIcon("alert"), createElement("strong", undefined, m.sumsTitle()));
  note.append(title, createList(findings.slice(0, SHOWN), onGoTo));
  const folded = findings.slice(SHOWN);
  if (folded.length > 0) {
    const more = createElement("details");
    const summary = createElement("summary", undefined, m.sumsMore({ count: formatCount(folded.length) }));
    more.append(summary, createList(folded, onGoTo));
    note.appendChild(more);
  }
  note.appendChild(createElement("p", CLASS.errorNote, [...skipped, m.sumsHint()].join(" ")));
  return note;
}

/**
 * Creates the note that says, folded, which lines of an invoice have an unusual amount.
 *
 * @param hints - The lines, at least one.
 * @param onGoTo - Goes to the entry of a line.
 * @returns The note.
 */
export function createSumsHint<N extends object>(hints: readonly Finding<N>[], onGoTo: (node: N) => void): HTMLElement {
  const note = createElement("details", CLASS.sumsHint);
  note.append(createElement("summary", undefined, m.sumsLines({ count: hints.length })), createList(hints, onGoTo));
  return note;
}

/**
 * Creates a list of sums, each a button that goes to its entry.
 *
 * @param findings - The sums.
 * @param onGoTo - Goes to the entry of a sum.
 * @returns The list.
 */
function createList<N extends object>(findings: readonly Finding<N>[], onGoTo: (node: N) => void): HTMLElement {
  const list = createElement("ul", CLASS.sumsList);
  for (const { text, node, rule } of findings) {
    const button = createButton({
      label: text,
      action: ACTION.goToSum,
      title: m.goToSum(),
      onClick: () => {
        onGoTo(node);
      },
    });
    const item = createElement("li");
    item.append(button, ...(rule ? [createElement("span", CLASS.sumsRule, rule)] : []));
    list.appendChild(item);
  }
  return list;
}
