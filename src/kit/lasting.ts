/**
 * Where `XMLHttpRequest` and `AbortController` are taken from. One that a
 * window made ends with that window: the request goes on unheard, without an
 * answer, an error or a timeout, and can't be stopped any more. Which window
 * is the main one changes, and any of them can be closed while another stays.
 * This scope is there as long as Zotero runs.
 */
export const lasting = (): any => Components.utils.getGlobalForObject(Services);
