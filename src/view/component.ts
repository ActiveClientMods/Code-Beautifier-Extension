/** A part of the page that owns one element and everything inside it. */
export interface Component {
  /** The element that holds the component. Its owner adds it to the page. */
  readonly element: HTMLElement;
}
