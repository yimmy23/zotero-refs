# Using Refs

[简体中文](guide.zh-CN.md) · **English** · [Back to the project page](../README.md#english)

This guide is for Refs 2.0 on Zotero 10 or 11. To install it, see the [README](../README.md#install).

## Contents

1. [Where to start](#start)
2. [Reading the references](#references)
3. [Who cites it](#cited-by)
4. [Recommended papers](#related)
5. [Cited within your library](#within)
6. [The citation trail page](#trail)
7. [Adding, relating and copying](#actions)
8. [Correcting a citation](#correct)
9. [With Zest](#zest)
10. [Settings, online services and keys](#settings)
11. [Files and backup](#files)
12. [Questions](#faq)

<a id="start"></a>

## 1. Where to start

Select a paper in your library. The side pane has a section called **Citation trail**, also while a PDF is open. It has three tabs:

- **References**: what the paper builds on.
- **Cited by**: who took it up afterwards.
- **Recommended**: other papers that go with it.

Every row is one paper, with the number it has in the text. The small marks after the title say whether you have it, how often it was cited, how often this paper mentions it and how many papers in your library cite it.

| Action                            | Result                                                |
| --------------------------------- | ----------------------------------------------------- |
| Click, or <kbd>Space</kbd>        | Details: title, authors, abstract, links, translation |
| Double-click, or <kbd>Enter</kbd> | Opens the PDF if you have it, otherwise the web page  |
| Right-click                       | Everything you can do                                 |
| <kbd>/</kbd>                      | Search                                                |
| <kbd>F2</kbd>                     | Correct the selected citation                         |
| <kbd>Ctrl/⌘</kbd> + <kbd>C</kbd>  | Copy the selected citations                           |
| Rest the pointer on a row         | Shows a hover card                                    |

Three buttons are beside the section title. **Citation trail** opens the [citation trail page](#trail). **Read again** reads the current list anew. **More** holds sorting, copying, adding all papers and so on. A title takes one line. To see whole titles, turn off **Compact list** under **More**.

<a id="references"></a>

## 2. Reading the references

The list loads when you select a paper. Refs reads the list printed at the end of the PDF first, which sets the order and the numbers. Online sources then add DOIs, authors and venues.

- **The PDF need not be open.** If the list did not load by itself, choose **Read PDF**.
- **Without a PDF**, the online list is used if the item has a DOI, PMID or arXiv ID.
- **Offline**, only the PDF is used.
- Books, letters, notes and theses don't load by themselves. Choose **Read now**. The settings say which types are skipped.
- If every chapter of a thesis has its own list, open the PDF, go to the last page of that list and choose **More → Read backwards from the current PDF page**.
- A scanned PDF has no text and can't be read.

The button beside the search sorts and filters: as printed, most mentioned here first, most cited first, or only papers not in the library. Sorting by mentions works where Refs recognizes the citations in the text.

When Refs is unsure where entries begin, a line above the list asks you to compare them with the PDF. An online model can help with that: see [AI review](ai-review.md#ai-review), off by default.

To look up many papers, select them in the library, right-click and choose **References → Fetch & cache references**. This asks the online sources only and doesn't read PDFs.

<a id="cited-by"></a>

## 3. Who cites it

**Cited by** lists the papers in your library that cite this one, then those found online, page by page. The paper needs a DOI, PMID or arXiv ID.

- The button at the end of the list loads the next page. Its size is in the settings.
- Search looks through all citing papers, not just those shown.
- Sort by newest or most cited, or show **Only reviews**.

The data come from OpenAlex, or from Semantic Scholar where OpenAlex has none. The numbers differ from those of Google Scholar.

<a id="related"></a>

## 4. Recommended papers

Items that you related in Zotero come first, then the recommendations of OpenAlex and Semantic Scholar. What both recommend is at the top. The order is no measure of similarity or quality.

<a id="within"></a>

## 5. Cited within your library

This number counts only papers **whose list Refs has read**. The more it has read, the better the number. It is low at first. Look up the papers of a collection together to fill it.

Every library is counted by itself, group libraries too. To see which papers they are, choose the entry on the [citation trail page](#trail): they are listed on the right.

<a id="trail"></a>

## 6. The citation trail page

Choose the **Citation trail** button beside the section title. The page shows in one picture what this paper cites, who cites it and what is recommended. A filled dot is a paper in your library. At the top right you choose between two views, and Refs remembers which:

- **Star map** (the default): years run from left to right, and the more a paper is cited, the higher it is. Larger dots are cited by more of the papers in the picture. Papers without a known count are in a row of their own, marked "?".
- **Arcs**: the papers stand in a row by year, and each arc is one citation. It shows which of them cite each other.

Who cites whom among them comes from OpenAlex and from the lists already read in your library. With automatic reading turned off nothing is asked; a button below the picture does it then.

In the picture:

- Click a dot to select it in the table below and to see its details on the right.
- Point at a dot to highlight what it cites and who cites it. Double-click opens it. Right-click to add or copy it.
- Drag across the picture to see only some years. **Show all years** brings the rest back.
- Right-click and choose **Follow its citations** to go on from there. The button at the top left leads back.
- Papers without a known year are in the table only.

With Zest 2.0 this is a page of the Zest workbench, without it a window of its own.

<a id="actions"></a>

## 7. Adding, relating and copying

Right-click one paper or several:

- **Add to library and relate** puts the new item into the collections of this paper and relates the two. Zotero's settings decide about PDFs. You can **undo** it.
- **Add to collection** lets you choose the collection.
- **Relate to this paper** and **Remove relation** are for papers you have.
- **Show in the PDF** leads to the printed entry.
- **Copy citation** copies the entry. **More → Copy the whole list** offers plain text, Markdown and CSV.

**More → Add all to library** first says how many papers there are and where they go. You can stop it, and what was added stays. Retracted papers are marked in red and ask again before they are added.

Most Chinese papers have no DOI. Refs looks for them by title, first author and year, and adds none that it can't tell for sure. It asks CNKI first. Where CNKI leaves something out, the one paper that you look at, open or add is also looked up at [NCPSSD (国家哲学社会科学文献中心)](https://www.ncpssd.cn/), which adds the abstract, issue and pages. NCPSSD mostly holds journals of the social sciences, and its full texts need an account there. It isn't asked when you add several papers at once, or about an entry marked as a book, thesis, newspaper or the like.

CNKI sometimes asks for verification. Refs then says so and leaves it alone for about ten minutes. For a single paper that you add, **Retry** asks once more.

<a id="correct"></a>

## 8. Correcting a citation

Right-click and choose **Correct this citation…**. <kbd>Enter</kbd> saves, <kbd>Esc</kbd> cancels.

Corrections are kept apart from the lists, so they survive reading a list again. One that finds no entry in the new list waits under **More**. You can use it for the selected entry or delete it.

<a id="zest"></a>

## 9. With Zest

Refs works on its own. With [Zest](https://github.com/yimmy23/zotero-zest) 2.0:

- Lists in Refs show the reading status and journal rank of papers you have.
- The item list of Zest can show a **Cited here** column. Its number leads back to Refs.
- The citation trail is a page of the Zest workbench, and Zest's Foundational Works start from the lists that Refs has read.
- The two stay within the limits of each online service together.

Use version 2.0 or later of both. If you switch one of them off, the other works as before.

<a id="settings"></a>

## 10. Settings, online services and keys

In Zotero, open **Settings → Refs**:

| Group       | What it holds                                                                                                                                                                                                                                              |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| References  | Whether lists load by themselves, which types are skipped, how many pages are read from the end, how many citing papers load at a time; <kbd>Alt</kbd> (<kbd>Option</kbd> on a Mac) and a click open a citation in a split view; how long answers are kept |
| Hover cards | Whether they are shown, their delays, translation                                                                                                                                                                                                          |
| AI review   | Whether a model checks where entries begin: see the [guide](ai-review.md#ai-review)                                                                                                                                                                        |
| Accounts    | Keys, an email address and a CNKI account                                                                                                                                                                                                                  |

No key is required:

- **OpenAlex** allows little per day without a key. If you look up many papers, get a free one at [openalex.org](https://openalex.org/). Zest uses the same key: enter or remove it in either.
- **Semantic Scholar**: a key avoids rate limits.
- **Email**: sent to Crossref, which then allows more requests.
- **Unpaywall** is off. Enter an email address and tick its box, and Refs asks it for a link to a free full text when OpenAlex doesn't answer. It gets the address as well.
- **CNKI**: only for the reference lists of Chinese papers.

Keys and passwords are in Zotero's login manager, never in the settings file. When a service asks Refs to wait, it waits, however often you choose Read again.

**Translations** are in the hover card and need no other plugin:

- **Titles** are translated when the pointer has rested for a moment. The translation stands below the title, which stays as it is. Microsoft Translator is asked first, with the title in view and up to 24 that follow in the list. If it fails, the title in view goes to Google in Translate for Zotero, if you have that plugin. Both are free. The service you chose in Translate for Zotero can cost money, so it is never used by itself, unless you set **Translate for Zotero only**; if the free ones fail, **Translate with …** sends the title there. This happens by itself only if Zotero runs in Chinese, Japanese or Korean, or if Translate for Zotero is installed. Titles in your language are left alone. If the Extra field of the item has a `titleTranslation`, that one is shown. <kbd>Ctrl</kbd> (<kbd>⌘</kbd> on a Mac) and a click on the title hide or show the translation.
- **Abstracts** are sent only when you choose **Translate**: first to the service you chose in Translate for Zotero, or to Microsoft Translator and then Google in Translate for Zotero if that is missing or fails. The card says when it had to switch.
- **Progress**: while you wait, the card names the service and counts the seconds. Text from language models shows as they write it. You can **Stop** at any time, and after 8 seconds without anything new switch to Microsoft.
- To keep to one service, or to switch off the translation of titles, see **Settings → Refs → Hover cards**.

<a id="files"></a>

## 11. Files and backup

Refs doesn't change your items. Its files are in Zotero's data directory:

- `refs-corrections.json` holds your corrections. Keep it in your backup.
- `refs-translations.json` holds translations. If you delete it, they are asked for again.
- `refs-cache` and `refs-answers` hold lists and online answers. If you delete them, they are fetched again.

A backup of the whole data directory includes them. They don't sync to other computers.

<a id="faq"></a>

## 12. Questions

**The online sources can't be reached.** What the PDF has is shown meanwhile. Check the connection and choose **Try again**. In a company or university network, make sure that `api.crossref.org`, `api.openalex.org` and `api.semanticscholar.org` are allowed, and `edge.microsoft.com` and `translate.googleapis.com` for translations.

**The list is incomplete, or two entries run together.** Choose **Read again**. If that doesn't help, read backwards from the current PDF page, or correct the entry.

**Cited by is empty.** See whether the item has a DOI. For a recent paper, the sources may not know citing papers yet.

**There is no section.** Zotero must be 10 or 11, and the selected item a paper, not an attachment or a note. **Citation trail** has an icon at the edge of the side pane.

**You use Zotero 7 to 9.** Stay on [Refs 1.5.1](https://github.com/yimmy23/zotero-refs/releases/tag/v1.5.1).

If it still doesn't work, tell us in [Issues](https://github.com/yimmy23/zotero-refs/issues). Name your versions of Zotero and Refs and the DOI of the paper.
