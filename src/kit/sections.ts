/** More than any pane is high, in px. */
const PLENTY = 1e6;

/** What is used of Zotero's own; each of it may be gone one day. */
type ItemDetails = Element & {
  _minScrollHeight?: unknown;
  _disableScrollHandler?: unknown;
  sidenav?: Element;
  scrollToPane?(id: string, how: string): unknown;
};

/**
 * Keeps the item pane where it is while one of its sections closes.
 *
 * What is below moves up into the room of a closed section. Near the end of
 * the pane there is less below than that, and the whole pane would scroll up:
 * the heading runs away from under the pointer, by hundreds of pixels for a
 * long section. Zotero can keep room free at the end, as it does to bring a
 * short last section to the top. It takes that room back as the user scrolls
 * up, so there is nothing to undo here.
 *
 * For `onToggle`, where nothing has been laid out again yet.
 */
export function stayPut(body: Element | undefined) {
  if (!body || body.closest("collapsible-section")?.hasAttribute("open"))
    return;
  const details = body.closest("item-details") as ItemDetails | null;
  const scroller = body.closest("item-pane-custom-section")?.parentElement;
  // without it, the section closes as any other does
  if (!details || !scroller || typeof details._minScrollHeight !== "number")
    return;
  const kept = details._minScrollHeight;
  // To ask where the pane is lays it out. With room to spare it can't move.
  details._minScrollHeight = PLENTY;
  const { scrollTop, clientHeight } = scroller;
  // a pane that isn't on screen has no height
  details._minScrollHeight = clientHeight
    ? Math.max(kept, scrollTop + clientHeight)
    : kept;
}

/**
 * Keeps what the user looks at where it is while this section, which lies
 * above it, gets longer or shorter: a list that comes late would push it
 * hundreds of pixels down. Zotero turned off what the browser does about that.
 *
 * What the user looks at is the section they pressed last, until they scroll
 * on, or else whatever follows a section that begins above the pane. Inside a
 * section that is in use itself, nothing is moved.
 */
export function keepBelow(body: Element): () => void {
  const section = body.closest("item-pane-custom-section");
  const details = body.closest("item-details") as ItemDetails | null;
  const scroller = section?.parentElement;
  const win = body.ownerDocument?.defaultView;
  if (!section || !details || !scroller || !win?.ResizeObserver)
    return () => undefined;

  let height = 0;
  let owed = 0;
  let travelled = false;
  let frame: number | undefined;
  let pressed: Element | undefined;
  /** the section whose button beside the pane was pressed */
  let wanted: string | undefined;
  const press = (event: Event) => {
    pressed = [...scroller.children].find((one) =>
      one.contains(event.target as Node),
    );
  };
  const doc = section.ownerDocument!;
  const choose = ({ target }: Event) => {
    const button = (target as Element | null)?.closest?.("[data-pane]");
    if (button && details.sidenav?.contains(button))
      wanted = button.getAttribute("data-pane")!;
  };
  const release = () => {
    pressed = wanted = undefined;
  };

  /** Whether the user looks at something that `grown` more px have moved. */
  const moved = (grown: number) => {
    if (pressed === section || section.contains(doc.activeElement))
      return false;
    const view = scroller.getBoundingClientRect();
    const own = section.getBoundingClientRect();
    if (pressed && pressed.parentElement === scroller) {
      const { top, bottom } = pressed.getBoundingClientRect();
      const all = [...scroller.children];
      const below = all.indexOf(pressed) > all.indexOf(section);
      if (below && top - grown < view.bottom && bottom - grown > view.top)
        return true;
    }
    return own.top < view.top && own.bottom - grown < view.bottom;
  };
  const settle = () => {
    frame = undefined;
    // On the way to a section: to move now would stop it halfway. Once it is
    // there, the section may be elsewhere.
    if (details._disableScrollHandler) {
      travelled = true;
      frame = win.requestAnimationFrame(settle);
      return;
    }
    const grown = owed;
    owed = 0;
    if (travelled) {
      travelled = false;
      if (wanted) details.scrollToPane?.(wanted, "instant");
      return;
    }
    if (!grown || !scroller.clientHeight || !moved(grown)) return;
    // Room kept free at the end took up what was added: there has to be more.
    const room = scroller.scrollTop + grown + scroller.clientHeight;
    const { _minScrollHeight: kept } = details;
    if (typeof kept === "number" && kept < room && scroller.scrollHeight < room)
      details._minScrollHeight = room;
    scroller.scrollBy({ top: grown, behavior: "instant" });
  };
  const watcher = new win.ResizeObserver(() => {
    const now = section.getBoundingClientRect().height;
    // It is hidden, or its whole tab is; it comes back as it was.
    if (!now) return;
    if (height) owed += now - height;
    height = now;
    if (owed && frame === undefined) settle();
  });
  watcher.observe(section);
  scroller.addEventListener("mousedown", press, true);
  doc.addEventListener("click", choose, true);
  scroller.addEventListener("wheel", release, { passive: true });
  return () => {
    watcher.disconnect();
    if (frame !== undefined) win.cancelAnimationFrame(frame);
    scroller.removeEventListener("mousedown", press, true);
    doc.removeEventListener("click", choose, true);
    scroller.removeEventListener("wheel", release);
  };
}
