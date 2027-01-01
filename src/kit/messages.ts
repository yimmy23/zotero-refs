/**
 * What the workbench of Zest and a page of Refs say to each other, in the
 * form that Refs describes in its docs/api.md.
 *
 * A plugin runs outside of every window. So `postMessage` can't tell who
 * sent a message, `source` is null, and the other side has to ignore it. The
 * sender is named here instead, and the message is there at once.
 */
export function post(from: Window, to: Window, message: object) {
  const { MessageEvent } = to as Window & typeof globalThis;
  to.dispatchEvent(
    new MessageEvent("message", {
      data: JSON.stringify(message),
      source: from,
    }),
  );
}
