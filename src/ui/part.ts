import type { Child } from "./dom";

/**
 * A place whose content depends on a few facts. It is drawn again only when
 * those have changed, so what the user has selected or focused there stays.
 */
export class Part {
  private drawn?: string;

  constructor(readonly element: HTMLElement) {
    element.hidden = true;
  }

  show(facts: unknown, draw: () => Child[]) {
    const now = JSON.stringify(facts);
    if (now === this.drawn) return;
    this.drawn = now;
    const { element } = this;
    const focused = element.ownerDocument!.activeElement as HTMLElement | null;
    const key = element.contains(focused) ? focused?.dataset.key : undefined;
    const content = draw().filter((child) => !!child) as (Node | string)[];
    element.replaceChildren(...content);
    element.hidden = !content.length;
    if (!key) return;
    // Whoever came here with the keys goes on from the same button, or from
    // what is around it when that button has done its work.
    const again = element.querySelector<HTMLElement>(
      `[data-key="${key}"]:not(:disabled)`,
    );
    const around = element.closest("[tabindex]") as HTMLElement | null;
    (again ?? around)?.focus({ preventScroll: true });
  }
}
