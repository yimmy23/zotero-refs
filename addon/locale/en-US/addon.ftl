panel-api-fail = No references found from web APIs
panel-copy-all-done = All references copied
panel-parsing = Reading the PDF
panel-requesting = Asking the online sources

related-manual = Linked in Zotero
related-source-rank = No. { $rank } on { $source }

menu-references =
    .label = References
menu-fetch-refs =
    .label = Fetch & cache references
menu-import-refs =
    .label = Import all references
menu-copy-refs =
    .label = Copy references

import-confirm = Import { $count } references into your library and relate them to this item? Attachments are downloaded per your Zotero settings. Click the progress window to stop midway.
import-cancel-hint = Click here to stop
import-stopping = Stopping — finishing the current reference…
import-cancelled = Stopped — { $ok } imported, { $left } left untouched
import-finished = Imported and related: { $ok }
import-failed = Could not import: { $count }
import-failed-more = … and { $count } more

retracted-badge = Retracted
retracted-tip = Marked as retracted by OpenAlex or PubMed
retracted-import-confirm = This paper has been retracted. Add it to your library anyway?

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = Times cited, from { $source }
tag-refcount-tip = Number of references, from { $source }

# progress-window headlines / lines
progress-refs = References
progress-refs-done = [Done] References
panel-requesting-source = Asking { $source }
importer-search-doi = Searching DOI
importer-importing = Importing
importer-create = Creating item
parser-read-text = Reading the PDF
parser-analyze = Analyzing the layout
parser-review = Checking the entries with AI
parser-done = Read

panel-partial = Partial results
popup-detail-label = Reference details
popup-abstract-label = Abstract
popup-citation-label = Original citation
popup-copy = Copy
popup-translate = Translate
popup-original = Original
popup-corresponding-authors-label = Corresponding author
popup-link-pdf = Full text
popup-link-doi = Article page
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-last-listed-author-label = Last listed
popup-cofirst-authors-label = Co-first authors

api-pending = Pending save
api-saved = Saved
api-unsaved = Not saved
api-unverified = Not verified
api-testing = Verifying…
api-passed = Verified
api-invalid = Invalid key or access denied
api-limited = Rate or quota limit reached
api-configuration = Check the model and endpoint
api-network = Connection failed. Try again later.
api-unexpected = Unexpected response. Check settings and output format.

# one row of a list
row-cited = Cited by { $count }
row-unnamed = Title not recognized, shown as printed
row-online-only = Found online only, not in the PDF: { $count }
row-working = Working…
row-held = In your library
row-link = Relate to this paper
row-copy = Copy citation
row-more = More actions
row-edit = Correct this citation
row-edit-hint = Enter to save, Esc to cancel
row-mentions = Mentioned { $count } times in this paper
row-within = Cited by { $count } papers in your library
reading-unread = Unread
reading-to-read = To read
reading-reading = Reading
reading-read = Read
reading-not-reading = Not reading

# what can be done
do-add =
    { $count ->
        [1] Add to library
       *[other] Add { $count } papers to library
    }
do-add-linked =
    { $count ->
        [1] Add to library and relate
       *[other] Add { $count } papers and relate them
    }
do-collection = Add to collection
do-open-pdf = Open PDF
do-read-pdf = Read PDF
do-reveal = Show in library
do-unlink =
    { $count ->
        [1] Remove relation
       *[other] Remove { $count } relations
    }
do-follow = Follow its citations
do-find-entry = Show no. { $number } in the PDF
do-open-page = Open web page
do-copy =
    { $count ->
        [1] Copy citation
       *[other] Copy { $count } citations
    }
do-copy-words = Copy selected text
do-correct = Correct this citation…

# notices
search-clear = Clear search
notice-elsewhere = “{ $paper }”: { $text }
busy-adding = Adding to library { $done } / { $total }
busy-stopping = Stopping after this paper
busy-undo = Undoing
busy-page = Looking for its web page
stop = Stop
undo = Undo
retry = Try again
search-scholar = Search Google Scholar
done-added =
    { $count ->
        [1] Added { $name }
       *[other] Added { $count } papers
    }
done-added-linked =
    { $count ->
        [1] Added and related { $name }
       *[other] Added and related { $count } papers
    }
done-linked =
    { $count ->
        [1] Related { $name }
       *[other] Related { $count } papers
    }
done-unlinked =
    { $count ->
        [1] Removed the relation to { $name }
       *[other] Removed { $count } relations
    }
done-partly = { $added } added, { $failed } failed
done-stopped = Stopped: { $added } added, { $left } left
show-failed = Show these { $count }
failed-add =
    { $count ->
        [1] Could not add { $name }
       *[other] Could not add any of the { $count } papers
    }
failed-page = No web page found for { $name }
failed-action = That did not work. Please try again.
failed-because = { $text }: { $reason }
failed-verification = CNKI asks for verification. Try again in a few minutes.

# asked before many papers are added at once
confirm-add-title = Add { $count } papers to your library?
confirm-add-yes = Add { $count } papers
confirm-add =
    { $collections ->
        [0] They are not filed in any collection.
        [1] They go into “{ $collection }”.
       *[other] They go into { $collections } collections.
    }
confirm-add-linked =
    { $collections ->
        [0] They are related to this paper.
        [1] They go into “{ $collection }” and are related to this paper.
       *[other] They go into the { $collections } collections of this paper and are related to it.
    }
confirm-add-files = PDFs are downloaded according to your Zotero settings. You can stop at any time; what was added stays.
confirm-add-retracted = Retracted among them: { $count }.

# the section “Citation Trail” in the side pane
item-section-trail-head-text =
    .label = Citation Trail
item-section-trail-sidenav-tooltip =
    .tooltiptext = Citation trail
section-refresh =
    .tooltiptext = Read again
section-more =
    .tooltiptext = More
trail = Citation trail
tab-references = References
tab-citations = Cited by
tab-related = Recommended
search = Search
sort = Sort and filter
close = Close
settings = Settings…
compact = Compact list
loose = Corrections without an entry ({ $count })
loose-use =
    { $number ->
        [0] Use for the selected entry
       *[other] Use for entry { $number }
    }
loose-delete = Delete this correction
how-to = How to use
how-to-text = Click for details, double-click to open, right-click for everything else. With the keyboard: Space for details, Enter to open, / to search.

# sort and filter
order-printed = As printed
order-usual = Usual order
order-mentioned = Most mentioned here first
order-cited = Most cited first
order-newest = Newest first
only-absent = Only papers not in the library
only-held = Only papers in the library
only-reviews = Only reviews
clear-filter = Clear filter
search-list = Search these { $count }
search-citations = Search all { $count }
search-papers = Search titles and abstracts

# what can be done with a whole list
do-add-all =
    { $count ->
        [0] Add all to library
       *[other] Add all to library ({ $count })…
    }
do-copy-list = Copy the whole list
do-copy-shown = Copy the { $count } shown
copy-text = Plain text
copy-markdown = Markdown
copy-csv = CSV
done-copied =
    { $count ->
        [one] 1 citation copied
       *[other] { $count } citations copied
    }
do-reread-references = Read PDF and web again
do-reread-citations = Look up citing papers again
do-reread-related = Get recommendations again
do-read-page = Read backwards from the current PDF page

# the line below a list
foot-shown = Showing { $shown } of { $total }
show-all = Show all
foot-seen = Showing { $seen }
foot-seen-of = Showing { $seen } of { $total }
foot-all = { $seen } in all
foot-seen-some =
    { $total ->
        [0] { $shown } of the { $seen } seen so far
       *[other] { $shown } of the first { $seen }, { $total } in all
    }
show-more = Show { $count } more
show-more-unknown = Show more
busy-more = Loading…
foot-no-id = Add a DOI to get recommendations, too
foot-silent = No answer from { $source }
related-own = Related in Zotero
cited-own = In your library ({ $count })
cited-online = Found online
related-tip = What both sources recommend comes first. The order says nothing about how similar or how good a paper is.

# what is going on and what went wrong
busy-pdf = Reading the PDF; this is what the web has
busy-references = Reading references
busy-citations = Looking up who cites this paper
busy-related = Getting recommendations
failed-references = Some online sources did not answer. This is what is known so far.
failed-citations = No connection. The rest is still missing.
failed-related = The sources of recommendations did not answer
note-partial = This list is not complete yet
note-unsure = Some entries may be split wrongly. Please compare them with the PDF.
note-unreviewed = The AI check did not finish. These are the entries as read on this computer.
note-loose =
    { $count ->
        [1] One of your corrections fits no entry of this list. Find it under “More”.
       *[other] { $count } of your corrections fit no entry of this list. Find them under “More”.
    }
note-unsaved = Your correction could not be saved. Its file, { $file }, can’t be written or comes from a newer version of Refs.

# when there is nothing to show
read-now = Read now
fill-in-doi = Fill in the DOI
blank-unmatched = No matching papers
blank-unmatched-words = None of these { $count } matches “{ $words }”.
blank-unmatched-citations = No paper that cites this one matches “{ $words }”.
blank-only-held = None of these { $count } is in your library yet.
blank-only-absent = All of these { $count } are in your library.
blank-only-reviews = No review was found among the papers that cite this one.
blank-references = References not read yet
blank-references-hint = The PDF is read first, then the online sources are asked.
blank-offline = Online sources cannot be reached
blank-offline-hint = Check your connection and try again.
blank-nowhere = No references found
blank-nowhere-hint = Neither the PDF nor the web has them. If every chapter has its own list, go to the last page of one first.
blank-not-online = No online source has its references
blank-open-pdf = Open the PDF, and they are read from the paper.
blank-read-pdf = They can be read from the PDF. No need to open it.
blank-add-pdf = Attach the PDF, and they can be read from the paper.
blank-no-id-references = Its references cannot be looked up yet
blank-no-id-or-pdf = Add a DOI, PMID or arXiv ID, or attach the PDF.
blank-no-id = Add a DOI, PMID or arXiv ID to look it up.
blank-no-id-citations = Without a DOI, citing papers cannot be found
blank-no-id-related = Without a DOI, nothing can be recommended
blank-citations = Citing papers not looked up yet
blank-citations-hint = OpenAlex is asked first, then Semantic Scholar if it has no answer.
blank-offline-citations = No connection, so citing papers are unknown
blank-uncited = No citing papers found
blank-uncited-hint = As far as { $source } knows.
blank-related = No recommendations yet
blank-related-hint = They come from OpenAlex and Semantic Scholar.
blank-offline-related = No connection, so no recommendations
blank-unrelated = Nothing recommended

# details of a paper
card-authors = { $names } et al.
card-mentions = { $count }× here
card-within = { $count } in library
card-first = First
card-corresponding = Corr.
card-last = Last
card-translate-title = Translate the title
card-translating-title = Translating the title…
card-translated-by = Translated by { $source }
card-translate-tip = { $key } + click translates the title, and hides or shows the translation
card-unfold =
    { $count ->
        [one] Show all, { $count } more line
       *[other] Show all, { $count } more lines
    }
card-fold = Show less
translate-microsoft = Microsoft Translator
translate-waiting = Waiting for { $source }, { $seconds } s
translate-thinking = { $source } is preparing the translation, { $seconds } s
translate-receiving = { $source } is translating: { $count } characters so far, { $seconds } s
translate-slow = { $source } has sent nothing yet, { $seconds } s so far
translate-stalled = { $source } sent nothing new for { $seconds } s, characters so far: { $count }
translate-swapped = The first translation service gave no translation, so { $source } was asked.
translate-same = The text is in this language already.
translate-stopped = Translation stopped.
translate-busy = The translation service is busy. Try again later.
translate-failed = Not translated. Check the connection, or choose another service.
translate-stop = Stop
translate-switch = Use Microsoft Translator
translate-again = Translate again
translate-with = Translate with { $source }
card-notes =
    { $count ->
        [one] 1 annotation
       *[other] { $count } annotations
    }
card-asking = Looking for the abstract…
card-from = From { $source }
card-link = Relate
trail-back = Back to the paper before
trail-empty = No paper yet
trail-empty-hint = Select a paper in your library to see what it builds on and who cites it.
trail-held = In your library
trail-absent = Not in your library
trail-view = View
trail-stars = Star map
trail-arcs = Arcs
trail-axis = Citations
trail-size-links = Larger dots are cited by more papers here
trail-size-mentions = Larger dots are mentioned more often in the text
trail-arc = Each arc is one citation
trail-linked = cited by { $count } here
trail-uncounted = citation count unknown
trail-ask-links = Look up who cites whom here
trail-drag = Drag to see only some years
trail-years = Only { $years } · Show all years
trail-undated = { $count ->
    [one] One paper has no year and is only in the table
   *[other] { $count } papers have no year and are only in the table
  }
trail-citers = { $count ->
    [0] Nobody else in your library cites it
    [one] One paper in your library cites it
   *[other] { $count } papers in your library cite it
  }
trail-read = { $count ->
    [one] 1 list read
   *[other] { $count } lists read
  }
section-trail =
    .tooltiptext = Citation trail
blank-years = None of these { $count } is from the years you chose.
snow-wish = Happy New Year
snow-hint = Give me a pat
snow-off = Put the Winter Surprise Away
