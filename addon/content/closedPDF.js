// Only a page can load modules, the code of a plugin can't.
globalThis.load = (url) => import(url);
