item-section-references-head-text =
    .label = Riferimenti
item-section-references-sidenav-tooltip =
    .tooltiptext = Riferimenti
item-section-citations-head-text =
    .label = Citato da
item-section-citations-sidenav-tooltip =
    .tooltiptext = Lavori che citano questo elemento
item-section-related-head-text =
    .label = Articoli consigliati
item-section-related-sidenav-tooltip =
    .tooltiptext = Articoli consigliati
item-section-graph-head-text =
    .label = Grafo delle citazioni
item-section-graph-sidenav-tooltip =
    .tooltiptext = Grafo delle citazioni di questo elemento

panel-count-suffix = riferimenti
panel-no-source = Nessuna fonte per i riferimenti: apra un PDF nel lettore o aggiunga un DOI / arXiv / PMID all'elemento
panel-api-fail = Nessun riferimento trovato dalle API web
panel-copy-all-done = Tutti i riferimenti copiati
panel-copy-all-tip = Doppio clic per copiare tutti i riferimenti
panel-refresh-tip = Clic: aggiorna · Pressione lunga: recupera senza cache · Ctrl+clic: analizza dalla pagina corrente (tesi)
panel-parsing = Analisi del PDF…
panel-requesting = Recupero dei riferimenti…
panel-copied = Copiato
popup-source-local = Locale (ricavato dal testo della citazione)
panel-import-all = Importa tutti
panel-import-all-tip = Importa nella biblioteca tutti i riferimenti (o quelli filtrati) e li collega come elementi correlati
panel-export-tip = Copia l'elenco — clic: testo semplice · Ctrl+clic: Markdown · Maiusc+clic: CSV
panel-export-done = Riferimenti copiati
panel-search-placeholder = Filtra i riferimenti…
panel-cached = Cache
row-api-only-tip = Trovato solo online: non corrisponde ad alcuna voce stampata nel PDF

citations-count-suffix = citazioni ricevute
citations-load-more = Carica altro
citations-load = Carica gli articoli citanti

related-count-suffix = articoli correlati
related-refresh = Aggiorna
related-search-placeholder = Filtra gli articoli correlati…
related-refresh-tip = Recupera nuovi suggerimenti
related-manual = Collegato in Zotero
related-manual-tip = Relazione manuale esistente, non un suggerimento dell'algoritmo.
related-source-rank = { $source } #{ $rank }
related-ranking = Suggerimenti combinati · { $sources }
related-ranking-tip = Combina le posizioni negli elenchi delle fonti con la fusione dei ranghi reciproci. Posizioni e ordine non indicano probabilità di somiglianza né qualità delle prove. Il numero di citazioni non è considerato.
related-loading-more = Caricamento di altre fonti · { $sources }
related-partial = Suggerimenti parziali · { $sources }
related-no-identifier = Aggiungere un DOI, PMID o ID arXiv per vedere i suggerimenti online.

graph-loading = Creazione del grafo delle citazioni…
graph-unavailable = Grafo delle citazioni non disponibile. Controllare il DOI / PMID o riprovare.
graph-rebuild = Ricrea

menu-references =
    .label = Riferimenti
menu-fetch-refs =
    .label = Recupera i riferimenti e salva nella cache
menu-import-refs =
    .label = Importa tutti i riferimenti
menu-copy-refs =
    .label = Copia i riferimenti

graph-legend-origin = Questo articolo
graph-legend-reference = Riferimento
graph-legend-citation = Lo cita
graph-legend-related = Consigliato da OpenAlex
graph-legend-hint = Pieno: nella biblioteca · Freccia: citazione
graph-legend-edge-tip = Nodo pieno: nella biblioteca. Freccia: chi cita → citato. Linea tratteggiata: suggerimento di OpenAlex (non una citazione verificata). Linea sottile: accoppiamento bibliografico (riferimenti in comune).

import-confirm = Importare { $count } riferimenti nella biblioteca e collegarli a questo elemento? Gli allegati vengono scaricati secondo le impostazioni di Zotero. Per interrompere, fare clic sulla finestra di avanzamento.
import-cancel-hint = Fare clic qui per interrompere
import-stopping = Interruzione in corso: completamento del riferimento attuale…
import-cancelled = Interrotto: { $ok } importati, { $left } non elaborati
import-finished = Importati e collegati: { $ok }
import-failed = Non importati: { $count }
import-failed-more = … e altri { $count }

row-tip = Clic: copia · Pressione lunga: modifica · Ctrl/⌘+clic: mostra nella biblioteca o apri online · Passaggio del mouse: dettagli
row-tip-readonly = Clic: copia · Ctrl/⌘+clic: mostra nella biblioteca o apri online · Passaggio del mouse: dettagli
row-import-tip = Importa nella biblioteca e collega a questo elemento · Ctrl/⌘+clic: scegli le collezioni
row-relate-tip = Collega l'elemento già presente nella biblioteca · Ctrl/⌘+clic: scegli le collezioni
row-unlink-tip = Rimuovi il collegamento (l'elemento resta nella biblioteca)
row-details = Dettagli
row-details-tip = Apri i dettagli · Alt+Enter sulla citazione · Escape per tornare
retracted-badge = Ritirato
retracted-tip = Segnalato come ritirato in OpenAlex / PubMed
retracted-import-confirm = Questo lavoro è segnalato come ritirato. Importarlo comunque?
citations-filter-placeholder = Filtra i lavori che citano…
graph-menu-import = Importa e collega nella biblioteca
graph-menu-locate = Mostra nella biblioteca
graph-menu-open-doi = Apri DOI
graph-menu-pubmed = Apri in PubMed
graph-menu-scholar = Cerca in Google Scholar
graph-menu-copy = Copia la citazione
graph-menu-recenter = Ricentra il grafo su questo lavoro
graph-back-home = Torna a questo elemento
graph-centered-on = Grafo centrato su:
popup-import = + Importa

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = Numero di citazioni ({ $source })
tag-refcount-tip = Numero di riferimenti ({ $source })
tag-download-tip = Download da CNKI
tag-oa-tip = Accesso aperto ({ $status })
tag-oa-pdf-tip = Testo completo PDF ad accesso aperto
tag-scholar-tip = Cerca questo titolo in Google Scholar
tag-pubmed-search-tip = Cerca questo titolo in PubMed
popup-untitled = Riferimento

# source-badge tooltips
source-tip-pdf = Ricavato dal livello di testo del PDF
source-tip-crossref = Crossref — metadati dell'agenzia ufficiale di registrazione dei DOI
source-tip-semanticscholar = Semantic Scholar — strumento di ricerca basato su IA dell'Allen Institute for AI
source-tip-openalex = OpenAlex — catalogo completamente aperto della letteratura scientifica
source-tip-pubmed = PubMed — letteratura biomedica della NLM
source-tip-unpaywall = Unpaywall — stato di accesso aperto
source-tip-readpaper = ReadPaper — piattaforma di lettura di articoli
source-tip-connectedpapers = Connected Papers — esplorazione visiva degli articoli accademici
source-tip-cnki = CNKI — infrastruttura nazionale cinese della conoscenza
source-tip-arxiv = arXiv — archivio di preprint ad accesso aperto
source-tip-zotero = Questo riferimento è nella biblioteca di Zotero

# progress-window headlines / lines
progress-refs = Riferimenti
progress-refs-local = [Locale] Riferimenti
progress-refs-pending = [In attesa] Riferimenti
progress-refs-done = [Completato] Riferimenti
progress-refs-fail = [Non riuscito] Riferimenti
progress-searching-url = Ricerca dell'URL
progress-no-url = URL non trovato
progress-importing = Importazione del riferimento…
progress-import-done = [Completato] Importazione
progress-import-fail = [Non riuscito] Importazione
progress-unlinking = Rimozione del collegamento
progress-unlinked = Rimosso
panel-requesting-source = Recupero dei riferimenti da { $source }…
importer-search-doi = Ricerca del DOI
importer-importing = Importazione
importer-create = Creazione dell'elemento
parser-read-text = Lettura del testo
parser-analyze = Analisi dell'impaginazione
parser-review = Revisione dei confini tra riferimenti…
parser-done = Completato
graph-status-lookup = Ricerca del lavoro in OpenAlex…
graph-status-refs = Caricamento di { $count } riferimenti…
graph-status-citing = Caricamento dei lavori che citano…
graph-status-related = Caricamento dei lavori correlati…
graph-status-match = Confronto con la biblioteca…
graph-status-edges = Creazione dei collegamenti…
graph-status-ready = Grafo pronto: { $nodes } nodi, { $edges } collegamenti

panel-clear-search = Azzera il filtro
panel-no-matches = Nessun articolo corrisponde al filtro. Provare con meno parole.
panel-loading = Caricamento dei riferimenti…
panel-ready = Aggiornare per caricare i riferimenti di questo articolo.
panel-empty = Nessun riferimento trovato. Aprire un PDF o controllare DOI, PMID o ID arXiv dell'elemento, poi aggiornare.
panel-not-found = Nessuna fonte online riporta i riferimenti di questo elemento. Controllare gli identificatori, oppure aprire il PDF e aggiornare.
panel-not-found-pdf = Nessun elenco di riferimenti trovato nel PDF né online.
panel-load-failed = Impossibile caricare i risultati. Riprovare.
panel-retry = Riprova
panel-refresh = Aggiorna
panel-check-boundaries = Risultati parziali. Controllare i confini tra i riferimenti.
panel-review-failed = La revisione non è stata completata. I risultati locali sono stati conservati.
panel-edits-preserved = Elenco modificato conservato: dopo l'aggiornamento alcune citazioni non sono state associate
panel-actions = Altre azioni
panel-fetch-fresh = Recupera di nuovo · ignora la cache
panel-from-page = Analizza dalla pagina corrente del PDF
panel-export-text = Copia l'elenco come testo semplice
panel-export-markdown = Copia l'elenco come Markdown
panel-export-csv = Copia l'elenco come CSV
citations-empty = Questa fonte non ha restituito lavori che citano l'elemento.
citations-ready = Usare il pulsante qui sotto per trovare gli articoli che citano questo elemento.
panel-partial = Risultati parziali
panel-pdf-pending = Risultati salvati in precedenza · caricamento del PDF
related-empty = Ancora nessun articolo correlato. Aggiornare per cercare suggerimenti.
related-empty-result = Queste fonti non hanno restituito suggerimenti.
related-partial-empty = Nessun suggerimento dalle fonti che hanno risposto; altre fonti non sono disponibili.
popup-detail-label = Dettagli del riferimento
popup-translate-failed = Traduzione non riuscita
popup-publication-label = Pubblicazione
popup-notes-label = Note
popup-abstract-label = Abstract
popup-citation-label = Citazione originale
popup-copy = Copia
popup-copy-tip = Copia il testo completo
popup-translate = Traduci
popup-translating = Traduzione…
popup-original = Originale
popup-sources-label = Fonti
graph-nodes = Nodi
popup-first-authors-label = Primo autore
popup-corresponding-authors-label = Autore corrispondente
popup-link-pdf = Testo completo
popup-fulltext-tip = Apri il testo completo disponibile
popup-link-doi = Pagina dell'articolo
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-link-zotero = Mostra in Zotero
popup-open-reader = Apri nel lettore di Zotero
popup-cited-count = Citato { $count } volte
popup-reference-count = { $count } riferimenti
popup-first-listed-author-label = Primo autore elencato
popup-last-listed-author-label = Ultimo autore elencato
popup-cofirst-authors-label = Primi autori a pari merito
popup-cocorresponding-authors-label = Autori corrispondenti a pari merito
popup-abstract-source = Abstract da { $source }

popup-rank = Metriche della rivista
panel-help = Guida all'uso
panel-help-close = Chiudi la guida all'uso
panel-help-body = Clic per copiare · Pressione lunga per modificare · Passaggio del mouse per i dettagli
    { $key } + clic per mostrare nella biblioteca o aprire online
api-pending = In attesa di salvataggio
api-saved = Salvato
api-unsaved = Non salvato
api-unverified = Non controllata
api-testing = Controllo…
api-passed = Verificata
api-invalid = Chiave non valida o accesso rifiutato
api-limited = Limite di frequenza o quota raggiunto
api-configuration = Controllare il modello e l'endpoint
api-network = Connessione non riuscita. Riprovare più tardi.
api-unexpected = Risposta imprevista. Controllare le impostazioni e il formato di output.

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
