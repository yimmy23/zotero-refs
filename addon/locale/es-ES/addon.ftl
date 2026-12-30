panel-api-fail = No se encontraron referencias en las API web
panel-copy-all-done = Todas las referencias copiadas
panel-parsing = Analizando el PDF…
panel-requesting = Solicitando referencias…

related-manual = Vinculado en Zotero
related-source-rank = { $source } #{ $rank }

menu-references =
    .label = Referencias
menu-fetch-refs =
    .label = Obtener y guardar referencias en caché
menu-import-refs =
    .label = Importar todas las referencias
menu-copy-refs =
    .label = Copiar referencias

import-confirm = ¿Importar { $count } referencias a tu biblioteca y relacionarlas con este elemento? Los adjuntos se descargan según tu configuración de Zotero. Haz clic en la ventana de progreso para detener la importación.
import-cancel-hint = Haz clic aquí para detener
import-stopping = Deteniendo: se termina la referencia actual…
import-cancelled = Detenido: { $ok } importadas, { $left } sin tocar
import-finished = Importadas y relacionadas: { $ok }
import-failed = No se pudieron importar: { $count }
import-failed-more = … y { $count } más

retracted-badge = RETRACTADO
retracted-tip = Marcado como retractado por OpenAlex / PubMed
retracted-import-confirm = Este trabajo está marcado como RETRACTADO. ¿Importarlo de todos modos?

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = Veces citado ({ $source })
tag-refcount-tip = Número de referencias ({ $source })

# progress-window headlines / lines
progress-refs = Referencias
progress-refs-done = [Listo] Referencias
panel-requesting-source = Solicitando referencias de { $source }…
importer-search-doi = Buscando DOI
importer-importing = Importando
importer-create = Creando elemento
parser-read-text = Leer texto
parser-analyze = Analizar diseño
parser-review = Revisando los límites de las referencias…
parser-done = Listo

panel-partial = Resultados parciales
popup-detail-label = Detalles de la referencia
popup-translate-failed = Error al traducir
popup-abstract-label = Resumen
popup-citation-label = Cita original
popup-copy = Copiar
popup-translate = Traducir
popup-translating = Traduciendo…
popup-original = Original
popup-corresponding-authors-label = Autor de correspondencia
popup-link-pdf = Texto completo
popup-link-doi = Página del artículo
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-last-listed-author-label = Último de la lista
popup-cofirst-authors-label = Primeros autores conjuntos

api-pending = Pendiente de guardar
api-saved = Guardado
api-unsaved = Sin guardar
api-unverified = Sin verificar
api-testing = Verificando…
api-passed = Verificado
api-invalid = Clave no válida o acceso denegado
api-limited = Límite de solicitudes o de cuota alcanzado
api-configuration = Comprueba el modelo y el punto de acceso
api-network = Error de conexión. Inténtalo más tarde.
api-unexpected = Respuesta inesperada. Comprueba la configuración y el formato de salida.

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
tab-related = Related
search = Search
sort = Sort and filter
close = Close
settings = Settings…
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
note-kept = Your corrections do not match the new result, so the list was kept as it was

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
blank-references-hint = The PDF is read first if it is open, then the online sources.
blank-offline = Online sources cannot be reached
blank-offline-hint = Check your connection and try again.
blank-offline-pdf = It works offline, too: open the PDF, and they are read from the paper.
blank-nowhere = No references found
blank-nowhere-hint = Neither the PDF nor the web has them. If every chapter has its own list, go to the last page of one first.
blank-not-online = No online source has its references
blank-open-pdf = Open the PDF, and they are read from the paper.
blank-add-pdf = Add the PDF and open it, and they are read from the paper.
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
card-translate-tip = { $key } + click to translate the title
card-cited =
    { $count ->
        [one] citation
       *[other] citations
    }
card-references =
    { $count ->
        [one] reference
       *[other] references
    }
card-asking = Looking for the abstract…
card-from = From { $source }
card-link = Relate
card-page = Page { $page }
