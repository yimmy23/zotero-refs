import { DATA, disk } from "./disk.mjs";

/**
 * A stand-in for the parts of Zotero that the screens of Refs talk to: a
 * library with items, links and collections, notifications, menus and
 * dialogs. It runs in any window, so tests and previews share it. What the
 * plugin asks Zotero to do is kept in `asked`.
 */
export function stage(window, options = {}) {
  const { document, setTimeout, clearTimeout, setInterval, clearInterval } =
    window;
  const asked = {
    urls: [],
    opened: [],
    selected: [],
    copied: [],
    questions: [],
    windows: [],
    requests: [],
    settings: [],
    logged: [],
  };

  // ---------- notifications ----------
  const observers = new Map();
  const Notifier = {
    registerObserver(observer, types, name, priority = 100) {
      const id = `observer-${observers.size}`;
      observers.set(id, { observer, types, priority });
      return id;
    },
    unregisterObserver: (id) => observers.delete(id),
    trigger(event, type, ids) {
      const inOrder = [...observers.values()].sort(
        (a, b) => a.priority - b.priority,
      );
      for (const { observer, types } of inOrder)
        if (types.includes(type)) observer.notify(event, type, ids, {});
    },
  };

  // ---------- the library ----------
  const items = new Map();
  let nextID = 1;
  class Item {
    constructor(type = "journalArticle") {
      this.id = nextID++;
      this.key = `KEY${String(this.id).padStart(5, "0")}`;
      this.itemType = type;
      this.libraryID = 1;
      this.fields = {};
      this.creators = [];
      this.tags = [];
      this.collections = [];
      this.relatedItems = [];
      this.deleted = false;
      items.set(this.id, this);
    }
    get itemTypeID() {
      return this.itemType;
    }
    get parentID() {
      return this.parentItemID;
    }
    get parentItem() {
      return items.get(this.parentItemID);
    }
    isRegularItem = () => !["attachment", "note"].includes(this.itemType);
    isPDFAttachment = () => this.itemType === "attachment";
    get attachmentReaderType() {
      return this.isPDFAttachment() ? "pdf" : undefined;
    }
    getField(name) {
      if (name === "year")
        return String(this.fields.date ?? "").match(/\d{4}/)?.[0] ?? "";
      return this.fields[name] ?? "";
    }
    getDisplayTitle = () => this.fields.title ?? "";
    setField(name, value) {
      this.fields[name] = value;
    }
    getCreators = () => this.creators;
    getCreatorsJSON = () => this.creators;
    setCreators(creators) {
      this.creators = creators;
    }
    getTags = () => this.tags;
    getAttachments = () =>
      [...items.values()]
        .filter((item) => item.parentItemID === this.id)
        .map((item) => item.id);
    getBestAttachments = async () =>
      this.getAttachments().map((id) => items.get(id));
    getBestAttachment = async () =>
      (await this.getBestAttachments())[0] ?? false;
    /** The file is not on this computer. */
    getFilePathAsync = async () => false;
    getCollections = () => [...this.collections];
    addToCollection(id) {
      if (!this.collections.includes(id)) this.collections.push(id);
    }
    removeFromCollection(id) {
      this.collections = this.collections.filter((known) => known !== id);
    }
    addRelatedItem(other) {
      if (!this.relatedItems.includes(other.key))
        this.relatedItems.push(other.key);
    }
    async removeRelatedItem(other) {
      this.relatedItems = this.relatedItems.filter((key) => key !== other.key);
    }
    getRelations = () => ({ "dc:relation": [...this.relatedItems] });
    setRelations(relations) {
      this.relatedItems = [...(relations["dc:relation"] ?? [])];
    }
    async reload() {}
    async save() {
      Notifier.trigger("modify", "item", [this.id]);
      return this.id;
    }
    saveTx = () => this.save();
  }

  /** A paper of the library, with a PDF unless told otherwise. */
  const paper = (fields, { authors = ["Smith"], pdf = true, ...rest } = {}) => {
    const item = new Item();
    Object.assign(item, rest);
    item.fields = { ...fields };
    item.creators = authors.map((author) => {
      const [lastName, firstName = ""] = author.split(", ");
      return { creatorType: "author", firstName, lastName };
    });
    if (pdf) new Item("attachment").parentItemID = item.id;
    return item;
  };

  /** Zotero keeps a link on both items. */
  const relate = (one, other) => {
    one.addRelatedItem(other);
    other.addRelatedItem(one);
  };

  class Collection {
    constructor(id, name, parentID) {
      Object.assign(this, { id, name, parentID, libraryID: 1 });
    }
    getChildCollections = () =>
      collections.filter(({ parentID }) => parentID === this.id);
  }
  const collections = (options.collections ?? []).map(
    ([id, name, parentID]) => new Collection(id, name, parentID),
  );
  const library = {
    libraryID: 1,
    name: "My Library",
    editable: true,
    async waitForDataLoad() {},
  };
  const files = options.files ?? disk();

  // ---------- preferences ----------
  const prefix = "extensions.zotero.";
  const prefs = new Map(Object.entries(options.prefs ?? {}));
  const prefObservers = new Map();
  const full = (name, global) => (global ? name : prefix + name);
  const shipped = new Map(prefs);
  const Prefs = {
    get: (name, global) => prefs.get(full(name, global)),
    set(name, value, global) {
      prefs.set(full(name, global), value);
      for (const { key, run } of [...prefObservers.values()])
        if (key === full(name, global)) run(value);
    },
    clear: (name, global) => prefs.delete(full(name, global)),
    prefHasUserValue: (name, global) =>
      prefs.get(full(name, global)) !== shipped.get(full(name, global)),
    registerObserver(name, run, global) {
      const id = {};
      prefObservers.set(id, { key: full(name, global), run });
      return id;
    },
    unregisterObserver: (id) => prefObservers.delete(id),
  };

  // ---------- the side pane ----------
  const sections = new Map();
  const ItemPaneManager = {
    registerSection: (section) => {
      sections.set(section.paneID, section);
      return section.paneID;
    },
    unregisterSection: (id) => sections.delete(id),
    customSectionData: {
      get options() {
        return [...sections.values()];
      },
    },
  };
  /**
   * The side pane of a tab with the sections that are registered by now. As
   * in Zotero, a section keeps its body while items come and go, and draws
   * nothing for as long as it is closed.
   */
  const sidePane = () => {
    const make = (tag, name = "", ...children) => {
      const element = document.createElement(tag);
      element.className = name;
      element.append(...children);
      return element;
    };
    const field = make("input");
    field.setAttribute("fieldname", "DOI");
    const view = make("div", "zotero-view-item", make("info-box", "", field));
    const element = make("item-details", "", view);
    element.scrollToPane = (id) => (element.scrolledTo = id);
    const shown = [...sections.values()].map((section) => {
      const body = make("div", "body");
      const summary = make("span", "summary");
      const head = make("div", "head", make("span", "title"), summary);
      const box = make("collapsible-section", "", head, body);
      box.open = true;
      view.append(make("item-pane-custom-section", "", box));
      const status = {};
      let item;
      let drawn;
      const props = () => ({
        paneID: section.paneID,
        doc: document,
        body,
        item,
        editable: true,
        tabType: "library",
        setEnabled: (enabled) => (box.hidden = !enabled),
        setL10nArgs() {},
        setSectionSummary: (text) => (summary.textContent = text),
        setSectionButtonStatus: (type, change) =>
          (status[type] = { ...status[type], ...change }),
      });
      const draw = async () => {
        if (box.hidden || !box.open || drawn === item) return;
        drawn = item;
        section.onRender(props());
        await section.onAsyncRender?.(props());
      };
      for (const { type, onClick } of section.sectionButtons ?? []) {
        const press = make("toolbarbutton", type);
        press.addEventListener("click", (event) =>
          onClick({ ...props(), event }),
        );
        head.append(press);
      }
      section.onInit?.(props());
      return {
        paneID: section.paneID,
        box,
        body,
        summary,
        status,
        press: (type) => head.querySelector(`.${type}`).click(),
        async show(next) {
          item = next;
          section.onItemChange?.(props());
          await draw();
        },
        async toggle(open = !box.open) {
          box.open = open;
          section.onToggle?.({ ...props(), event: {} });
          await draw();
        },
        destroy: () => section.onDestroy?.(props()),
      };
    });
    const destroy = (gone) => {
      for (const section of shown.splice(0, shown.length)) {
        if (!gone(section)) {
          shown.push(section);
          continue;
        }
        section.destroy();
        section.box.parentElement.remove();
      }
    };
    element.initialized = true;
    element.renderCustomSections = () =>
      destroy(({ paneID }) => !sections.has(paneID));
    return {
      element,
      field,
      sections: shown,
      async show(item) {
        for (const section of shown) await section.show(item);
      },
      destroy() {
        destroy(() => true);
        element.remove();
      },
    };
  };

  /** The menus that plugins add to those of Zotero. */
  const menus = new Map();

  // ---------- what comes from outside ----------
  const answer = options.http ?? (async () => ({ status: 404 }));
  const online = {
    /** Builds the item for identifiers; may wait, fail or find nothing. */
    translate: async (identifiers) =>
      paper({ title: Object.values(identifiers)[0], ...identifiers }),
  };

  const pane = {
    selectItem: async (id) => {
      asked.selected.push(id);
      return true;
    },
    viewAttachment: async (id) => void asked.opened.push({ id }),
  };
  const Zotero = {
    isMac: true,
    isWin: false,
    locale: options.locale ?? "zh-CN",
    platformMajorVersion: 140,
    version: "10.0",
    Item,
    Items: {
      get: (id) =>
        Array.isArray(id)
          ? id.map((one) => items.get(one)).filter(Boolean)
          : (items.get(id) ?? false),
      getAll: async (libraryID) =>
        [...items.values()].filter(
          (item) =>
            item.libraryID === libraryID && !item.parentItemID && !item.deleted,
        ),
      getByLibraryAndKey: (libraryID, key) =>
        [...items.values()].find(
          (item) => item.libraryID === libraryID && item.key === key,
        ) ?? false,
      getIDFromLibraryAndKey(libraryID, key) {
        return this.getByLibraryAndKey(libraryID, key).id ?? false;
      },
      trashTx: async (ids) => {
        for (const id of [ids].flat()) items.get(id).deleted = true;
        Notifier.trigger("trash", "item", [ids].flat());
      },
    },
    ItemFields: {
      getID: (name) => name,
      isValidForType: () => true,
      getFieldIDFromTypeAndBase: (_type, base) => base,
    },
    CreatorTypes: { getID: () => 1 },
    Libraries: { userLibraryID: 1, get: () => library },
    Collections: {
      get: (id) => collections.find((one) => one.id === id) ?? false,
      getByLibrary: () => collections.filter(({ parentID }) => !parentID),
    },
    Tags: { getColor: (_libraryID, tag) => options.tagColors?.[tag] ?? false },
    Relations: { register() {}, unregister() {} },
    DB: { executeTransaction: (run) => run() },
    Notifier,
    Prefs,
    ItemPaneManager,
    PreferencePanes: {
      pluginPanes: [{ id: "refs-settings", pluginID: "refs@zotero-refs.app" }],
      register: async () => "refs-settings",
    },
    MenuManager: {
      registerMenu(menu) {
        menus.set(menu.menuID, menu);
        return menu.menuID;
      },
      unregisterMenu: (id) => menus.delete(id),
    },
    Utilities: {
      Internal: {
        openPreferences: (id) => void asked.settings.push(id),
      },
    },
    Promise: { delay: (ms) => new Promise((done) => setTimeout(done, ms)) },
    HTTP: {
      request: async (method, url, settings) => {
        asked.requests.push(url);
        return answer(url, settings);
      },
    },
    Translate: {
      Search: class {
        setIdentifier(identifiers) {
          this.identifiers = { ...identifiers };
        }
        getTranslators = async () => [{}];
        setTranslator() {}
        async translate({ libraryID, collections: filing }) {
          const item = await online.translate(this.identifiers);
          if (!item) return [];
          item.libraryID = libraryID;
          for (const id of filing) item.addToCollection(id);
          Notifier.trigger("add", "item", [item.id]);
          return [item];
        }
      },
    },
    Reader: {
      getByTabID: () => undefined,
      _readers: [],
      open: async (id, location) => void asked.opened.push({ id, location }),
    },
    DataDirectory: { dir: DATA },
    getMainWindow: () => window,
    getMainWindows: () => [window],
    getActiveZoteroPane: () => pane,
    launchURL: (url) => void asked.urls.push(url),
    logError: (error) => void asked.logged.push(error),
    debug() {},
  };

  // ---------- Gecko and the plugin's own globals ----------
  /** Answers for the next questions; without one, "yes". */
  const answers = [];
  const question = (kind, title, text, yes) => {
    asked.questions.push({ kind, title, text, yes });
    return answers.length ? answers.shift() : true;
  };
  const Services = {
    logins: { searchLoginsAsync: async () => [] },
    prompt: {
      BUTTON_POS_0: 1,
      BUTTON_POS_1: 256,
      BUTTON_TITLE_IS_STRING: 127,
      BUTTON_TITLE_CANCEL: 2,
      confirm: (_window, title, text) => question("confirm", title, text),
      confirmEx: (_window, title, text, _flags, yes) =>
        question("confirmEx", title, text, yes) ? 0 : 1,
    },
  };
  const ztoolkit = {
    log: (...parts) => void asked.logged.push(parts),
    unregisterAll() {},
    getGlobal: (name) => window[name],
    getDOMParser: () => new window.DOMParser(),
    ProgressWindow: class {
      constructor(title) {
        this.lines = [];
        asked.windows.push({ title, lines: this.lines });
      }
      createLine(line) {
        this.lines.push(line);
        return this;
      }
      changeLine = () => this;
      show = () => this;
      close() {}
    },
    Clipboard: class {
      addText(text) {
        this.text = text;
        return this;
      }
      copy() {
        asked.copied.push(this.text);
      }
    },
  };
  const addon = { data: { alive: true, config: {} }, hooks: {} };

  document.createXULElement = (name) => {
    // Not XUL here: outside Gecko such an element could not be styled.
    const element = document.createElement(name);
    if (name !== "menupopup") return element;
    // Lines are put in when a menu opens, as in Gecko.
    const open = (how) => {
      element.state = "open";
      element.anchor = how;
      element.dispatchEvent(
        new window.Event("popupshowing", { bubbles: true }),
      );
    };
    return Object.assign(element, {
      state: "closed",
      openPopup: (anchor) => open(anchor),
      openPopupAtScreen: (x, y) => open({ x, y }),
      hidePopup() {
        if (element.state === "closed") return;
        element.state = "closed";
        element.dispatchEvent(new window.Event("popuphidden"));
      },
    });
  };

  const lasting = { AbortController: window.AbortController };
  Object.assign(window, {
    Zotero,
    ZoteroPane: pane,
    Services,
    ztoolkit,
    addon,
    rootURI: "/",
    MozXULElement: { insertFTLIfNeeded() {} },
    Components: {
      utils: {
        isDeadWrapper: () => false,
        cloneInto: (value) => value,
        // What is there without any window, see src/kit/lasting.ts.
        getGlobalForObject: () => lasting,
      },
    },
    ChromeUtils: {
      importESModule: () => ({
        setTimeout,
        clearTimeout,
        setInterval,
        clearInterval,
      }),
    },
    PathUtils: files.PathUtils,
    IOUtils: files.IOUtils,
  });

  return {
    asked,
    items,
    paper,
    relate,
    collections,
    library,
    prefs,
    answers,
    Notifier,
    /** Who still listens, and which menus are still there. */
    observers,
    menus,
    addon,
    online,
    files,
    sidePane,
  };
}
