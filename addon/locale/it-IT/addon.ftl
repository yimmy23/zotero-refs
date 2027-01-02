panel-api-fail = Nessun riferimento trovato dalle API web
panel-copy-all-done = Tutti i riferimenti copiati
panel-parsing = Analisi del PDF…
panel-requesting = Recupero dei riferimenti…

related-manual = Collegato in Zotero
related-source-rank = { $source } #{ $rank }

menu-references =
    .label = Riferimenti
menu-fetch-refs =
    .label = Recupera i riferimenti e salva nella cache
menu-import-refs =
    .label = Importa tutti i riferimenti
menu-copy-refs =
    .label = Copia i riferimenti

import-confirm = Importare { $count } riferimenti nella biblioteca e collegarli a questo elemento? Gli allegati vengono scaricati secondo le impostazioni di Zotero. Per interrompere, fare clic sulla finestra di avanzamento.
import-cancel-hint = Fare clic qui per interrompere
import-stopping = Interruzione in corso: completamento del riferimento attuale…
import-cancelled = Interrotto: { $ok } importati, { $left } non elaborati
import-finished = Importati e collegati: { $ok }
import-failed = Non importati: { $count }
import-failed-more = … e altri { $count }

retracted-badge = Ritirato
retracted-tip = Segnalato come ritirato in OpenAlex / PubMed
retracted-import-confirm = Questo lavoro è segnalato come ritirato. Importarlo comunque?

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = Numero di citazioni ({ $source })
tag-refcount-tip = Numero di riferimenti ({ $source })

# progress-window headlines / lines
progress-refs = Riferimenti
progress-refs-done = [Completato] Riferimenti
panel-requesting-source = Recupero dei riferimenti da { $source }…
importer-search-doi = Ricerca del DOI
importer-importing = Importazione
importer-create = Creazione dell'elemento
parser-read-text = Lettura del testo
parser-analyze = Analisi dell'impaginazione
parser-review = Revisione dei confini tra riferimenti…
parser-done = Completato

panel-partial = Risultati parziali
popup-detail-label = Dettagli del riferimento
popup-abstract-label = Abstract
popup-citation-label = Citazione originale
popup-copy = Copia
popup-translate = Traduci
popup-original = Originale
popup-corresponding-authors-label = Autore corrispondente
popup-link-pdf = Testo completo
popup-link-doi = Pagina dell'articolo
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-last-listed-author-label = Ultimo autore elencato
popup-cofirst-authors-label = Primi autori a pari merito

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
row-cited = Citato { $count } volte
row-unnamed = Titolo non riconosciuto, mostrato come stampato
row-online-only = Trovati solo online, non nel PDF: { $count }
row-working = In corso…
row-held = Nella biblioteca
row-link = Collega a questo articolo
row-copy = Copia la citazione
row-more = Altre azioni
row-edit = Correggi questa citazione
row-edit-hint = Invio per salvare, Esc per annullare
row-mentions = Menzionato { $count } volte in questo articolo
row-within = Citato da { $count } articoli della biblioteca
reading-unread = Non letto
reading-to-read = Da leggere
reading-reading = In lettura
reading-read = Letto
reading-not-reading = Da non leggere

# what can be done
do-add =
    { $count ->
        [1] Aggiungi alla biblioteca
       *[other] Aggiungi { $count } articoli alla biblioteca
    }
do-add-linked =
    { $count ->
        [1] Aggiungi alla biblioteca e collega
       *[other] Aggiungi { $count } articoli e collegali
    }
do-collection = Aggiungi a una collezione
do-open-pdf = Apri il PDF
do-read-pdf = Leggi il PDF
do-reveal = Mostra nella biblioteca
do-unlink =
    { $count ->
        [1] Rimuovi il collegamento
       *[other] Rimuovi { $count } collegamenti
    }
do-follow = Segui le sue citazioni
do-find-entry = Mostra il n. { $number } nel PDF
do-open-page = Apri la pagina web
do-copy =
    { $count ->
        [1] Copia la citazione
       *[other] Copia { $count } citazioni
    }
do-copy-words = Copia il testo selezionato
do-correct = Correggi questa citazione…

# notices
search-clear = Cancella la ricerca
notice-elsewhere = «{ $paper }»: { $text }
busy-adding = Aggiunta alla biblioteca { $done } / { $total }
busy-stopping = Interruzione dopo questo articolo
busy-undo = Annullamento
busy-page = Ricerca della pagina web
stop = Interrompi
undo = Annulla
retry = Riprova
search-scholar = Cerca in Google Scholar
done-added =
    { $count ->
        [1] Aggiunto: { $name }
       *[other] { $count } articoli aggiunti
    }
done-added-linked =
    { $count ->
        [1] Aggiunto e collegato: { $name }
       *[other] { $count } articoli aggiunti e collegati
    }
done-linked =
    { $count ->
        [1] Collegato: { $name }
       *[other] { $count } articoli collegati
    }
done-unlinked =
    { $count ->
        [1] Collegamento con { $name } rimosso
       *[other] { $count } collegamenti rimossi
    }
done-partly = { $added } aggiunti, { $failed } non riusciti
done-stopped = Interrotto: { $added } aggiunti, { $left } rimasti
show-failed = Mostra questi { $count }
failed-add =
    { $count ->
        [1] Impossibile aggiungere { $name }
       *[other] Impossibile aggiungere i { $count } articoli
    }
failed-page = Nessuna pagina web trovata per { $name }
failed-action = Operazione non riuscita. Riprovare.
failed-because = { $text }: { $reason }
failed-verification = CNKI richiede una verifica. Riprovare tra qualche minuto.

# asked before many papers are added at once
confirm-add-title = Aggiungere { $count } articoli alla biblioteca?
confirm-add-yes = Aggiungi { $count } articoli
confirm-add =
    { $collections ->
        [0] Non vengono inseriti in nessuna collezione.
        [1] Vengono inseriti in «{ $collection }».
       *[other] Vengono inseriti in { $collections } collezioni.
    }
confirm-add-linked =
    { $collections ->
        [0] Vengono collegati a questo articolo.
        [1] Vengono inseriti in «{ $collection }» e collegati a questo articolo.
       *[other] Vengono inseriti nelle { $collections } collezioni di questo articolo e collegati a esso.
    }
confirm-add-files = I PDF vengono scaricati secondo le impostazioni di Zotero. È possibile interrompere in qualsiasi momento; ciò che è stato aggiunto resta.
confirm-add-retracted = Di cui ritirati: { $count }.

# the section “Citation Trail” in the side pane
item-section-trail-head-text =
    .label = Percorso delle citazioni
item-section-trail-sidenav-tooltip =
    .tooltiptext = Percorso delle citazioni
section-refresh =
    .tooltiptext = Rileggi
section-more =
    .tooltiptext = Altro
trail = Percorso delle citazioni
tab-references = Riferimenti
tab-citations = Citato da
tab-related = Consigliati
search = Cerca
sort = Ordina e filtra
close = Chiudi
settings = Impostazioni…
compact = Elenco compatto
loose = Correzioni senza voce ({ $count })
loose-use =
    { $number ->
        [0] Usa per la voce selezionata
       *[other] Usa per la voce { $number }
    }
loose-delete = Elimina questa correzione
how-to = Come si usa
how-to-text = Clic per i dettagli, doppio clic per aprire, clic destro per tutto il resto. Da tastiera: Spazio per i dettagli, Invio per aprire, / per cercare.

# sort and filter
order-printed = Come stampato
order-usual = Ordine consueto
order-mentioned = Prima i più menzionati qui
order-cited = Prima i più citati
order-newest = Prima i più recenti
only-absent = Solo articoli non presenti nella biblioteca
only-held = Solo articoli della biblioteca
only-reviews = Solo rassegne
clear-filter = Rimuovi il filtro
search-list = Cerca in questi { $count }
search-citations = Cerca in tutti i { $count }
search-papers = Cerca nei titoli e negli abstract

# what can be done with a whole list
do-add-all =
    { $count ->
        [0] Aggiungi tutto alla biblioteca
       *[other] Aggiungi tutto alla biblioteca ({ $count })…
    }
do-copy-list = Copia tutto l'elenco
do-copy-shown = Copia i { $count } mostrati
copy-text = Testo semplice
copy-markdown = Markdown
copy-csv = CSV
done-copied =
    { $count ->
        [one] 1 citazione copiata
       *[other] { $count } citazioni copiate
    }
do-reread-references = Rileggi il PDF e il web
do-reread-citations = Cerca di nuovo chi lo cita
do-reread-related = Richiedi di nuovo i consigli
do-read-page = Leggi a ritroso dalla pagina attuale del PDF

# the line below a list
foot-shown = { $shown } di { $total } mostrati
show-all = Mostra tutto
foot-seen = { $seen } mostrati
foot-seen-of = { $seen } di { $total } mostrati
foot-all = { $seen } in tutto
foot-seen-some =
    { $total ->
        [0] { $shown } dei { $seen } visti finora
       *[other] { $shown } dei primi { $seen }, { $total } in tutto
    }
show-more = Mostra altri { $count }
show-more-unknown = Mostra altro
busy-more = Caricamento…
foot-no-id = Con un DOI ci saranno anche i consigli
foot-silent = Nessuna risposta da { $source }
related-own = Collegati in Zotero
cited-own = Nella biblioteca ({ $count })
cited-online = Trovati online
related-tip = Ciò che entrambe le fonti consigliano viene prima. L'ordine non dice nulla sulla somiglianza o sulla qualità di un articolo.

# what is going on and what went wrong
busy-pdf = Lettura del PDF; questo è quanto si trova sul web
busy-references = Lettura dei riferimenti
busy-citations = Ricerca di chi cita questo articolo
busy-related = Recupero dei consigli
failed-references = Alcune fonti online non hanno risposto. Questo è quanto si sa finora.
failed-citations = Nessuna connessione. Il resto manca ancora.
failed-related = Le fonti dei consigli non hanno risposto
note-partial = Questo elenco non è ancora completo
note-unsure = Alcune voci potrebbero essere divise male. Confrontarle con il PDF.
note-unreviewed = La verifica con l'IA non è terminata. Queste sono le voci lette su questo computer.
note-loose =
    { $count ->
        [1] Una delle correzioni non corrisponde a nessuna voce di questo elenco. Si trova in «Altro».
       *[other] { $count } delle correzioni non corrispondono a nessuna voce di questo elenco. Si trovano in «Altro».
    }
note-unsaved = La correzione non è stata salvata. Il file { $file } non è scrivibile o proviene da una versione più recente di Refs.

# when there is nothing to show
read-now = Leggi ora
fill-in-doi = Inserisci il DOI
blank-unmatched = Nessun articolo corrispondente
blank-unmatched-words = Nessuno di questi { $count } corrisponde a «{ $words }».
blank-unmatched-citations = Nessun articolo che cita questo corrisponde a «{ $words }».
blank-only-held = Nessuno di questi { $count } è ancora nella biblioteca.
blank-only-absent = Questi { $count } sono tutti nella biblioteca.
blank-only-reviews = Nessuna rassegna trovata tra gli articoli che citano questo.
blank-references = Riferimenti non ancora letti
blank-references-hint = Prima si legge il PDF, poi si interrogano le fonti online.
blank-offline = Fonti online non raggiungibili
blank-offline-hint = Controllare la connessione e riprovare.
blank-nowhere = Nessun riferimento trovato
blank-nowhere-hint = Non sono né nel PDF né sul web. Se ogni capitolo ha un proprio elenco, andare prima all'ultima pagina di uno di essi.
blank-not-online = Nessuna fonte online ha i suoi riferimenti
blank-open-pdf = Aprire il PDF per leggerli dall'articolo.
blank-read-pdf = Si possono leggere dal PDF, senza aprirlo.
blank-add-pdf = Allegare il PDF per leggerli dall'articolo.
blank-no-id-references = I suoi riferimenti non si possono ancora cercare
blank-no-id-or-pdf = Aggiungere un DOI, un PMID o un ID arXiv, oppure allegare il PDF.
blank-no-id = Aggiungere un DOI, un PMID o un ID arXiv per cercarlo.
blank-no-id-citations = Senza DOI non si può sapere chi lo cita
blank-no-id-related = Senza DOI non si può consigliare nulla
blank-citations = Non ancora cercato chi lo cita
blank-citations-hint = Prima si interroga OpenAlex, poi Semantic Scholar se non ha risposta.
blank-offline-citations = Nessuna connessione, non si sa chi lo cita
blank-uncited = Nessun articolo che lo cita
blank-uncited-hint = Secondo i dati di { $source }.
blank-related = Ancora nessun consiglio
blank-related-hint = Provengono da OpenAlex e Semantic Scholar.
blank-offline-related = Nessuna connessione, quindi nessun consiglio
blank-unrelated = Nessun articolo consigliato

# details of a paper
card-authors = { $names } et al.
card-mentions = { $count }× nel testo
card-within = { $count } in biblioteca
card-first = 1º
card-corresponding = Corr.
card-last = Ultimo
card-translate-title = Traduci il titolo
card-translating-title = Traduzione del titolo…
card-translated-by = Tradotto da { $source }
card-translate-tip = { $key } + clic traduce il titolo e nasconde o mostra la traduzione
card-unfold =
    { $count ->
        [1] Mostra tutto, un'altra riga
       *[other] Mostra tutto, altre { $count } righe
    }
card-fold = Mostra meno
translate-microsoft = Microsoft Translator
translate-waiting = In attesa di { $source }, { $seconds } s
translate-thinking = { $source } prepara la traduzione, { $seconds } s
translate-receiving = { $source } sta traducendo: { $count } caratteri, { $seconds } s
translate-slow = { $source } non ha ancora inviato nulla, { $seconds } s
translate-stalled = { $source } non invia nulla di nuovo da { $seconds } s, caratteri finora: { $count }
translate-swapped = Il primo servizio non ha tradotto nulla, quindi è stato usato { $source }.
translate-same = Il testo è già in questa lingua.
translate-stopped = Traduzione interrotta.
translate-busy = Il servizio di traduzione è occupato. Riprovare più tardi.
translate-failed = Non tradotto. Controllare la connessione o scegliere un altro servizio.
translate-stop = Interrompi
translate-switch = Usa Microsoft Translator
translate-again = Traduci di nuovo
translate-with = Traduci con { $source }
card-notes =
    { $count ->
        [one] 1 annotazione
       *[other] { $count } annotazioni
    }
card-asking = Ricerca dell'abstract…
card-from = Da { $source }
card-link = Collega
trail-back = Torna all'articolo precedente
trail-empty = Ancora nessun articolo
trail-empty-hint = Selezionare un articolo della biblioteca per vedere su che cosa si basa e chi lo cita.
trail-held = Nella biblioteca
trail-absent = Non nella biblioteca
trail-view = Vista
trail-stars = Mappa stellare
trail-arcs = Archi
trail-axis = Citazioni
trail-size-links = Più grande è il punto, più articoli nel grafico lo citano
trail-size-mentions = Più grande è il punto, più spesso è menzionato nel testo
trail-arc = Ogni arco è una citazione
trail-linked = citato da { $count } nel grafico
trail-uncounted = numero di citazioni sconosciuto
trail-ask-links = Cerca le citazioni tra questi articoli
trail-drag = Trascinare per vedere solo alcuni anni
trail-years = Solo { $years } · Mostra tutti gli anni
trail-undated =
    { $count ->
        [one] Un articolo è senza anno ed è solo nella tabella
       *[other] { $count } articoli sono senza anno e sono solo nella tabella
    }
trail-citers =
    { $count ->
        [0] Nessun altro articolo della biblioteca lo cita
        [one] Un articolo della biblioteca lo cita
       *[other] { $count } articoli della biblioteca lo citano
    }
trail-read =
    { $count ->
        [one] 1 elenco letto
       *[other] { $count } elenchi letti
    }
section-trail =
    .tooltiptext = Percorso delle citazioni
blank-years = Nessuno di questi { $count } è degli anni scelti.
snow-wish = Buon anno
snow-hint = Una pacca, per favore
snow-off = Riponi la sorpresa d’inverno
