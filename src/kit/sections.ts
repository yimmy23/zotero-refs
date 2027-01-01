/** More than any pane is high, in px. */
const PLENTY = 1e6;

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
  const details = body.closest("item-details") as
    (Element & { _minScrollHeight?: unknown }) | null;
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
