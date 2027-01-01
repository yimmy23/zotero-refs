import { FluentBundle, FluentResource } from "@fluent/bundle";

/**
 * The texts of the plugin as Zotero would show them, from the source of an
 * addon.ftl. A missing text or variable is an error here.
 */
export function localization(locale, source) {
  const bundle = new FluentBundle(locale, { useIsolating: false });
  bundle.addResource(new FluentResource(source));
  const format = (pattern, args) => {
    const errors = [];
    const text = bundle.formatPattern(pattern, args, errors);
    if (errors.length) throw errors[0];
    return text;
  };
  return {
    formatMessagesSync: (list) =>
      list.map(({ id, args }) => {
        // The build puts the plugin's name in front of every id.
        const message = bundle.getMessage(id.replace(/^refs-/, ""));
        if (!message) throw new Error(`no text for ${id}`);
        return {
          value: message.value && format(message.value, args),
          attributes: Object.entries(message.attributes).map(
            ([name, pattern]) => ({ name, value: format(pattern, args) }),
          ),
        };
      }),
  };
}
