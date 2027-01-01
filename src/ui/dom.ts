export type Child = Node | string | false | null | undefined;

/** One element with its class and content. Text stays text, never markup. */
export function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  className = "",
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = doc.createElement(tag) as HTMLElementTagNameMap[K];
  if (className) element.className = className;
  for (const child of children) if (child) element.append(child);
  return element;
}

/** Name an element for pointers and for screen readers alike. */
export function name(element: Element, label: string, tip = label) {
  element.setAttribute("aria-label", label);
  element.setAttribute("title", tip);
}

let ids = 0;

/** An id nothing else in the window uses. */
export function freshID(kind: string): string {
  return `refs-${kind}-${++ids}`;
}

/** The words that are selected inside an element. */
export function selectedIn(element: Element): string {
  const selection = element.ownerDocument?.defaultView?.getSelection();
  return selection?.anchorNode && element.contains(selection.anchorNode)
    ? selection.toString().trim()
    : "";
}

/** ⌘ on a Mac, Ctrl everywhere else, and nothing else held down with it. */
export function isCommand(event: KeyboardEvent | MouseEvent): boolean {
  return Zotero.isMac
    ? event.metaKey && !event.ctrlKey
    : event.ctrlKey && !event.metaKey;
}

/** Do what a key means here and keep it from Zotero's own shortcuts. */
export function take(event: Event) {
  event.preventDefault();
  event.stopPropagation();
}
