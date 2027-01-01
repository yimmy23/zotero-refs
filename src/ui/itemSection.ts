import { itemStateKey } from "../core/storage";
import { keepBelow } from "../kit/sections";
import { guard } from "../utils/guard";

type SectionOptions = Parameters<
  typeof Zotero.ItemPaneManager.registerSection
>[0];

/**
 * Register a section that survives a round trip to another item.
 *
 * Zotero reports every item change, but renders a section only when it is
 * open and in view, and never twice in a row for the same item. Going from A
 * to B and back while the section is out of view therefore ends on A's old
 * content, which the change to B has already disposed: no header count, dead
 * buttons. The same happens when A itself was edited. Render it here then.
 *
 * A list that comes late leaves what is below the section in its place.
 */
export function registerItemSection(options: SectionOptions) {
  const { onInit, onItemChange, onAsyncRender, onDestroy } = options;
  const kept = new WeakMap<Element, () => void>();
  const rendered = new WeakMap<
    Element,
    { id: number; key: string; left: boolean }
  >();
  const keyOf = (item?: Zotero.Item) =>
    item?.isRegularItem?.() ? itemStateKey(item) : "";
  const render: NonNullable<SectionOptions["onAsyncRender"]> = async (
    props,
  ) => {
    const { body, item } = props;
    // Also for an item without content, which Zotero remembers as rendered.
    if (item)
      rendered.set(body, { id: item.id, key: keyOf(item), left: false });
    await onAsyncRender?.(props);
  };
  return Zotero.ItemPaneManager.registerSection({
    ...options,
    onInit: guard("section.onInit", (props) => {
      kept.set(props.body, keepBelow(props.body));
      onInit?.(props);
    }),
    onItemChange: guard("section.onItemChange", (props) => {
      const { body, item } = props;
      const last = rendered.get(body);
      const same = !!last && last.id === item?.id;
      if (same && !last.left && last.key === keyOf(item)) return true;
      onItemChange?.(props);
      if (last && !same) last.left = true;
      if (same) void render(props as Parameters<typeof render>[0]);
      return true;
    }),
    onAsyncRender: render,
    onDestroy: guard("section.onDestroy", (props) => {
      kept.get(props.body)?.();
      rendered.delete(props.body);
      onDestroy?.(props);
    }),
  });
}
