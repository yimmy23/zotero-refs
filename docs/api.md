# What other plugins can read from Refs

`Zotero.Refs.api` gives other plugins the reference lists that Refs has read.
It only reads: nothing in the library changes, and neither keys nor settings
can be reached through it. It can also turn Refs to a paper on screen. Zest
uses it to count which works the papers of a collection share, and how often a
paper is cited within the library.

## Is it there?

```js
const refs = Zotero.Refs?.api;
if (refs?.version >= 1) {
  // …
}
```

| Situation                                            | `Zotero.Refs` | `Zotero.Refs.api` |
| ---------------------------------------------------- | ------------- | ----------------- |
| Refs is not installed or switched off                | `undefined`   |                   |
| Refs is still starting, or older than this interface | an object     | `undefined`       |
| Refs can answer                                      | an object     | `version` ≥ 1     |

`version` goes up when something is added. What is described here keeps its
name and its meaning. Version 2 added `citedWithin`, `citingItems`, `coverage`
and `show`. Look for the function you need rather than for a number.

Look it up each time instead of keeping it: an update of Refs puts a new object
in its place. One that was kept answers `null` for every paper from then on.

## Lists that Refs already has

```js
const lists = await refs.savedReferences(itemIDs);
```

One answer per ID, in the same order: a list, or `null` when Refs has none.
Nothing is asked online and no PDF is read. There is no limit to the number of
IDs, and Zotero stays responsive while a thousand of them are answered. The ID
of an attachment or a note stands for the paper it belongs to.

`null` also stands for an item that is gone or in the trash, and for one that
was edited into another paper after its list was read.

Refs keeps the lists of up to 5,000 papers. After that the oldest make room.

```ts
interface List {
  /** When it was read, in ms since 1970. */
  at: number;
  /** false: something of the PDF or of an online list could not be read. */
  complete: boolean;
  /** The PDF was read. Otherwise the list is what the online sources say. */
  fromPDF: boolean;
  /** "pdf", "crossref", "openalex", "semanticscholar", "cnki", … */
  sources: string[];
  /** In the order in which the paper prints them. */
  refs: Ref[];
}

interface Ref {
  /** Every name this work goes by, see below. */
  keys: string[];
  /** Lower case, without the address of a resolver. */
  doi?: string;
  /** W… */
  openAlex?: string;
  pmid?: string;
  /** Without the number of the version. */
  arxiv?: string;
  /** The same work in the library the citing paper is in. */
  itemID?: number;
  title?: string;
  /** Empty when no author is known. */
  authors: string[];
  /** There are more authors than `authors` names. */
  moreAuthors?: true;
  year?: number;
  venue?: string;
  issn?: string;
  /** Zotero's name for the kind of work, a guess where no source said. */
  type?: string;
  /** Printed in the PDF. Otherwise only an online source lists it. */
  inPDF: boolean;
  /** The number it has in the printed list. */
  number?: number;
  /** The page of the PDF it is printed on, from 1. */
  page?: number;
  /** The citation as it is printed. */
  text?: string;
  /** How often it is cited, and who counted. */
  citedBy?: number;
  countedBy?: string;
  retracted?: true;
}
```

A field that is not known is left out. An unknown count is never 0. The lists
are copies: changing them changes nothing in Refs.

### Is it the same work?

One paper names a work by its DOI, another only by its title. `keys` holds
every name a work goes by, the most certain one first: `doi:…`, `openalex:…`,
`pmid:…`, `arxiv:…` and `title:…`. Two entries that have one of them in common
are the same work.

```js
const works = new Map(); // key → work
for (const [index, list] of lists.entries())
  for (const ref of list?.refs ?? []) {
    const known = ref.keys.find((key) => works.has(key));
    const work = known ? works.get(known) : { ref, by: new Set() };
    for (const key of ref.keys) if (!works.has(key)) works.set(key, work);
    work.by.add(itemIDs[index]);
  }
```

Where only a `title:` key is shared and both have a DOI, they are two
publications of one study, such as a preprint and the paper.

A work that comes from somewhere else gets the same names from

```js
refs.keysOf({ doi, openAlex, pmid, arxiv, title, authors, year });
```

Give what is known, in any spelling. Nothing is looked up. The first four can
also be put together by hand, for example from the `referenced_works` of
OpenAlex. A `title:` key is only for comparing, and its form may change.

An entry without any key is too vague to be told from others. A list can name
one work twice, so count papers and not entries.

## Reading a list now

```js
const lists = await refs.readReferences(itemIDs, { onProgress, signal });
```

The same answers. Papers without a list are read first: from their PDFs, one
after the other, and from the online sources. A PDF doesn't have to be open, but
the file has to be on this computer. What was read is saved and shows in Refs as
well. This takes time and sends requests, so only do it when the user asked for
it, and let them stop it. The optional AI check of Refs is never used here.

`onProgress(done, total)` is called after each paper that had to be read.
`signal` is an
`AbortSignal`, or anything with `aborted`. After it is set, the papers that
were not read yet are `null`.

A list without entries and with `complete: false` means that the sources could
not be reached. Asking again later may help. `null` means that none of them has
a list.

## Who cites a paper within the library

```js
const counts = await refs.citedWithin(itemIDs); // 7, 0 or null
const papers = await refs.citingItems(itemID); // [{ itemID, entry }]
const { read, papers: all } = await refs.coverage(libraryID);
```

These answer from the lists that Refs has read, for papers of one library.
Nothing is asked online. So 7 means "at least 7": say what the number covers,
for example "7 of the 312 papers that were read". `null` means that no paper of
that library has a list yet, which is not 0.

`entry` is the key under which the list of the citing paper has the item. The
first question after Zotero has started goes through all saved lists. That
takes a moment, and Zotero stays responsive.

When a list was read, the counts of the papers it cites are different, not
only those of the paper itself. So ask again for all papers that are on screen.

## Turning to a paper

```js
const done = await refs.show({ itemID, list: "citations", entry });
```

Selects the item in the library and turns the side pane to one of its lists:
`"references"`, `"citations"` or `"related"`. With `entry`, one of the keys of
an entry or several names of one work, that entry is selected as soon as the list is there. Only call it
when the user clicked on something that leads there. `false` means that it was
not possible.

## Pages

```js
const pages = refs.pages(); // [{ id, title, icon, url }]
```

Pages of Refs that can be shown in a frame of a privileged window, such as
`"trail"` (citation trail). Look again after Refs was updated or switched off.
The frame and the page send each other strings, each a JSON object:

| From  | Message                       | Meaning                                       |
| ----- | ----------------------------- | --------------------------------------------- |
| page  | `{"type":"ready"}`            | It listens now.                               |
| frame | `{"type":"paper","itemID":1}` | Look at this paper.                           |
| page  | `{"type":"paper","itemID":1}` | A paper of the library was chosen in the page |
| page  | `{"type":"bye"}`              | Refs stops. Take the frame away.              |

Send them as a `message` event that names its sender. A `postMessage` from the
code of a plugin arrives without one, and the page ignores it:

```js
const page = frame.contentWindow;
page.dispatchEvent(
  new page.MessageEvent("message", {
    data: JSON.stringify({ type: "paper", itemID }),
    source: window, // the window that holds the frame
  }),
);
```

## Being told

```js
const stop = refs.onChange((itemIDs) => {
  // Ask for these papers again.
});
```

Called shortly after lists were read, corrected, completed or removed, with the
IDs of their papers. Reading a hundred papers does not call it a hundred times.
Call `stop()` when nobody looks any more. When Refs is updated or switched off,
the listener is forgotten.

What changes in the library itself is not told, such as papers that were added,
edited or deleted. Zotero's own notifier does that. `itemID` depends on it.
