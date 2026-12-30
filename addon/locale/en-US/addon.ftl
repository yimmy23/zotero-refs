item-section-references-head-text =
    .label = References
item-section-references-sidenav-tooltip =
    .tooltiptext = References
item-section-citations-head-text =
    .label = Cited By
item-section-citations-sidenav-tooltip =
    .tooltiptext = Works citing this item
item-section-related-head-text =
    .label = Recommended Papers
item-section-related-sidenav-tooltip =
    .tooltiptext = Recommended papers
item-section-graph-head-text =
    .label = Citation Graph
item-section-graph-sidenav-tooltip =
    .tooltiptext = Citation graph of this item

panel-count-suffix = references
panel-no-source = No reference source available — open the PDF in the reader, or add a DOI / arXiv / PMID to the item
panel-api-fail = No references found from web APIs
panel-copy-all-done = All references copied
panel-copy-all-tip = Double-click to copy all references
panel-refresh-tip = Click: refresh · Long press: bypass cache and re-fetch · Ctrl+click: parse from the current page (theses)
panel-parsing = Parsing PDF…
panel-requesting = Requesting references…
panel-copied = Copied
popup-source-local = Local (parsed from the citation)
panel-import-all = Import All
panel-import-all-tip = Import all (or filtered) references into the library and link them as related items
panel-export-tip = Copy list — click: plain text · Ctrl+click: Markdown · Shift+click: CSV
panel-export-done = References copied
panel-search-placeholder = Filter references…
panel-cached = cached
row-api-only-tip = Found online only — not matched to an entry printed in the PDF

citations-count-suffix = citations
citations-load-more = Load more
citations-load = Load citing papers

related-count-suffix = related papers
related-refresh = Update
related-search-placeholder = Filter related papers…
related-refresh-tip = Fetch fresh recommendations
related-manual = Linked in Zotero
related-manual-tip = An existing manual relation, not an algorithmic recommendation.
related-source-rank = { $source } #{ $rank }
related-ranking = Combined recommendations · { $sources }
related-ranking-tip = Combines source-list positions using reciprocal rank fusion. These positions and the resulting order are not similarity probabilities or evidence quality. No citation-count weighting.
related-loading-more = Loading other sources · { $sources }
related-partial = Partial recommendations · { $sources }
related-no-identifier = Add a DOI, PMID or arXiv ID to get online recommendations.

graph-loading = Building citation graph…
graph-unavailable = Citation graph unavailable. Check the DOI / PMID or try again.
graph-rebuild = Rebuild

menu-references =
    .label = References
menu-fetch-refs =
    .label = Fetch & cache references
menu-import-refs =
    .label = Import all references
menu-copy-refs =
    .label = Copy references

graph-legend-origin = this paper
graph-legend-reference = references
graph-legend-citation = citing works
graph-legend-related = OpenAlex recommendations
graph-legend-hint = Solid nodes: in library · Arrows: cites
graph-legend-edge-tip = Solid nodes: in your library. Arrows: citing work → cited work. Dashed lines: OpenAlex recommendations, not confirmed citations. Thin lines: bibliographic coupling (shared references).

import-confirm = Import { $count } references into your library and relate them to this item? Attachments are downloaded per your Zotero settings. Click the progress window to stop midway.
import-cancel-hint = Click here to stop
import-stopping = Stopping — finishing the current reference…
import-cancelled = Stopped — { $ok } imported, { $left } left untouched
import-finished = Imported and related: { $ok }
import-failed = Could not import: { $count }
import-failed-more = … and { $count } more

row-tip = Click: copy · Hold: edit · Ctrl/⌘+click: locate in library or open online · Hover: details
row-tip-readonly = Click: copy · Ctrl/⌘+click: locate in library or open online · Hover: details
row-import-tip = Import into library and relate to this item · Ctrl/⌘+click: choose collection
row-relate-tip = Relate the existing library item · Ctrl/⌘+click: choose collection
row-unlink-tip = Remove the relation (the item stays in your library)
row-details = Details
row-details-tip = Open details · Alt+Enter from the citation · Escape to return
retracted-badge = RETRACTED
retracted-tip = Flagged as retracted by OpenAlex / PubMed
retracted-import-confirm = This work is flagged as RETRACTED. Import it anyway?
citations-filter-placeholder = Filter citing works…
graph-menu-import = Import into library and relate
graph-menu-locate = Show in library
graph-menu-open-doi = Open DOI
graph-menu-pubmed = Open in PubMed
graph-menu-scholar = Search on Google Scholar
graph-menu-copy = Copy citation
graph-menu-recenter = Re-centre graph on this work
graph-back-home = back to this item
graph-centered-on = Graph centred on
popup-import = + Import

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = Times cited ({ $source })
tag-refcount-tip = Reference count ({ $source })
tag-download-tip = CNKI download count
tag-oa-tip = Open access ({ $status })
tag-oa-pdf-tip = Open-access PDF full text
tag-scholar-tip = Search this title on Google Scholar
tag-pubmed-search-tip = Search this title on PubMed
popup-untitled = Reference

# source-badge tooltips
source-tip-pdf = Parsed from the PDF text layer
source-tip-crossref = Crossref — official DOI registration agency metadata
source-tip-semanticscholar = Semantic Scholar — AI-powered research tool by Allen Institute for AI
source-tip-openalex = OpenAlex — fully open catalog of scholarly works
source-tip-pubmed = PubMed — biomedical literature from NLM
source-tip-unpaywall = Unpaywall — open-access status
source-tip-readpaper = ReadPaper — paper reading platform
source-tip-connectedpapers = Connected Papers — visual exploration of academic papers
source-tip-cnki = CNKI — China National Knowledge Infrastructure
source-tip-arxiv = arXiv — open-access preprint archive
source-tip-zotero = This reference is in your Zotero library

# progress-window headlines / lines
progress-refs = References
progress-refs-local = [Local] References
progress-refs-pending = [Pending] References
progress-refs-done = [Done] References
progress-refs-fail = [Fail] References
progress-searching-url = Searching URL
progress-no-url = No URL found
progress-importing = Importing Reference
progress-import-done = [Done] Import
progress-import-fail = [Fail] Import
progress-unlinking = Removing Relation
progress-unlinked = Removed
panel-requesting-source = Requesting { $source } references…
importer-search-doi = Searching DOI
importer-importing = Importing
importer-create = Creating item
parser-read-text = Read text
parser-analyze = Analyze layout
parser-review = Reviewing reference boundaries…
parser-done = Done
graph-status-lookup = Looking up work on OpenAlex…
graph-status-refs = Loading { $count } references…
graph-status-citing = Loading citing works…
graph-status-related = Loading related works…
graph-status-match = Matching against your library…
graph-status-edges = Building edges…
graph-status-ready = Graph ready: { $nodes } nodes, { $edges } edges

panel-clear-search = Clear filter
panel-no-matches = No papers match this filter. Try fewer keywords.
panel-loading = Loading references…
panel-ready = Refresh to load references for this paper.
panel-empty = No references found. Open the PDF or check the item’s DOI, PMID or arXiv ID, then refresh.
panel-not-found = No online source lists this item’s references. Check its identifiers, or open the PDF and refresh.
panel-not-found-pdf = No reference list was found in the PDF or online.
panel-load-failed = Could not load results. Try again.
panel-retry = Try again
panel-refresh = Refresh
panel-check-boundaries = Partial results. Check reference boundaries.
panel-review-failed = Review couldn’t finish. Kept the local results.
panel-edits-preserved = Kept your edited list: some citations could not be matched after refresh
panel-actions = More
panel-fetch-fresh = Fetch again · bypass cache
panel-from-page = Parse from current PDF page
panel-export-text = Copy list as plain text
panel-export-markdown = Copy list as Markdown
panel-export-csv = Copy list as CSV
citations-empty = No citing papers returned by this source.
citations-ready = Use the button below to fetch papers citing this item.
panel-partial = Partial results
panel-pdf-pending = Available results · PDF still loading
related-empty = No related papers yet. Use refresh to find recommendations.
related-empty-result = No recommendations from these sources.
related-partial-empty = The responding source returned no recommendations; other sources are unavailable.
popup-detail-label = Reference details
popup-translate-failed = Translation failed
popup-publication-label = Publication
popup-notes-label = Notes
popup-abstract-label = Abstract
popup-citation-label = Original citation
popup-copy = Copy
popup-copy-tip = Copy the complete text
popup-translate = Translate
popup-translating = Translating…
popup-original = Original
popup-sources-label = Sources
graph-nodes = nodes
popup-first-authors-label = First author
popup-corresponding-authors-label = Corresponding author
popup-link-pdf = Full text
popup-fulltext-tip = Open the available full text
popup-link-doi = Article page
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-link-zotero = View in Zotero
popup-open-reader = Open in Zotero Reader
popup-cited-count = Cited by { $count }
popup-reference-count = { $count } references
popup-first-listed-author-label = First listed
popup-last-listed-author-label = Last listed
popup-cofirst-authors-label = Co-first authors
popup-cocorresponding-authors-label = Co-corresponding
popup-abstract-source = Abstract from { $source }

popup-rank = Journal metrics
panel-help = Quick tips
panel-help-close = Close quick tips
panel-help-body = Click to copy · Hold to edit · Hover for details
    { $key } + click to locate in the library or open online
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
do-correct = Correct this citation…

# notices
search-clear = Clear search
notice-close = Dismiss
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
