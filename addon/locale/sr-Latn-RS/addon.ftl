item-section-references-head-text =
    .label = Reference
item-section-references-sidenav-tooltip =
    .tooltiptext = Reference
item-section-citations-head-text =
    .label = Citiraju ovaj rad
item-section-citations-sidenav-tooltip =
    .tooltiptext = Radovi koji navode ovu stavku
item-section-related-head-text =
    .label = Preporučeni radovi
item-section-related-sidenav-tooltip =
    .tooltiptext = Preporučeni radovi
item-section-graph-head-text =
    .label = Mreža citata
item-section-graph-sidenav-tooltip =
    .tooltiptext = Mreža citata za ovu stavku

panel-count-suffix = referenci
panel-no-source = Nema odakle da se učitaju reference. Otvorite PDF u čitaču ili upišite DOI, arXiv ili PMID u stavku
panel-api-fail = Mrežni servisi nisu vratili nijednu referencu
panel-copy-all-done = Ceo spisak referenci je kopiran
panel-copy-all-tip = Dvaput kliknite da kopirate ceo spisak
panel-refresh-tip = Klik: osveži · Dug pritisak: učitaj ponovo bez keša · Ctrl+klik: čitaj od trenutne strane (za disertacije)
panel-parsing = Čitanje PDF-a…
panel-requesting = Traženje referenci…
panel-copied = Kopirano
popup-source-local = Lokalno (izdvojeno iz teksta navoda)
panel-import-all = Uvezi sve
panel-import-all-tip = Uvozi sve reference, ili samo filtrirane, u biblioteku i povezuje ih s ovom stavkom
panel-export-tip = Kopiraj spisak. Klik: običan tekst · Ctrl+klik: Markdown · Shift+klik: CSV
panel-export-done = Spisak referenci je kopiran
panel-search-placeholder = Pretraži reference…
panel-cached = iz keša
row-api-only-tip = Postoji samo na mreži; u PDF-u nema odgovarajuće stavke spiska

citations-count-suffix = citata
citations-load-more = Učitaj još
citations-load = Učitaj radove koji citiraju

related-count-suffix = srodnih radova
related-refresh = Osveži
related-search-placeholder = Pretraži srodne radove…
related-refresh-tip = Preuzmi nove preporuke
related-manual = Povezano u Zoteru
related-manual-tip = Vezu ste napravili vi u Zoteru; nije je predložio algoritam.
related-source-rank = { $source }, { $rank }. mesto
related-ranking = Objedinjene preporuke · { $sources }
related-ranking-tip = Redosled nastaje spajanjem mesta na spiskovima pojedinih izvora (reciprocal rank fusion). Ni ta mesta ni konačni redosled ne govore o verovatnoći sličnosti ni o kvalitetu dokaza. Broj citata se ne uzima u obzir.
related-loading-more = Čekaju se ostali izvori · { $sources }
related-partial = Nepotpune preporuke · { $sources }
related-no-identifier = Za preporuke s mreže upišite DOI, PMID ili arXiv oznaku.

graph-loading = Izrada mreže citata…
graph-unavailable = Mreža citata nije dostupna. Proverite DOI ili PMID, pa pokušajte ponovo.
graph-rebuild = Izradi ponovo

menu-references =
    .label = Reference
menu-fetch-refs =
    .label = Preuzmi reference i sačuvaj ih u kešu
menu-import-refs =
    .label = Uvezi sve reference
menu-copy-refs =
    .label = Kopiraj reference

graph-legend-origin = ovaj rad
graph-legend-reference = reference
graph-legend-citation = radovi koji ga citiraju
graph-legend-related = preporuke OpenAlex-a
graph-legend-hint = Pun krug: u biblioteci · Strelica: citira
graph-legend-edge-tip = Pun krug označava rad iz vaše biblioteke. Strelica ide od rada koji citira ka citiranom radu. Isprekidane linije su preporuke OpenAlex-a, a ne potvrđeni citati. Tanke linije povezuju radove sa zajedničkim referencama (bibliografsko sparivanje).

import-confirm = Uvesti { $count } referenci u biblioteku i povezati ih s ovom stavkom? Prilozi se preuzimaju prema podešavanjima Zotera. Uvoz možete prekinuti klikom na prozor s napretkom.
import-cancel-hint = Kliknite ovde za prekid
import-stopping = Prekidanje čim se završi tekuća referenca…
import-cancelled = Prekinuto. Uvezeno: { $ok }, preostalo: { $left }
import-finished = Uvezeno i povezano: { $ok }
import-failed = Nije uvezeno: { $count }
import-failed-more = … i još { $count }

row-tip = Klik: kopiraj · Dug pritisak: izmeni · Ctrl/⌘+klik: prikaži u biblioteci ili otvori na mreži · Zadržite pokazivač: detalji
row-tip-readonly = Klik: kopiraj · Ctrl/⌘+klik: prikaži u biblioteci ili otvori na mreži · Zadržite pokazivač: detalji
row-import-tip = Uvezi u biblioteku i poveži s ovom stavkom · Ctrl/⌘+klik: izaberi kolekciju
row-relate-tip = Poveži sa stavkom koja već postoji u biblioteci · Ctrl/⌘+klik: izaberi kolekciju
row-unlink-tip = Ukloni vezu (stavka ostaje u biblioteci)
row-details = Detalji
row-details-tip = Otvori detalje · Alt+Enter dok je navod izabran · Escape za povratak
retracted-badge = POVUČEN RAD
retracted-tip = OpenAlex ili PubMed navodi da je rad povučen
retracted-import-confirm = Ovaj rad je označen kao POVUČEN. Želite li ipak da ga uvezete?
citations-filter-placeholder = Pretraži radove koji citiraju…
graph-menu-import = Uvezi u biblioteku i poveži
graph-menu-locate = Prikaži u biblioteci
graph-menu-open-doi = Otvori DOI
graph-menu-pubmed = Otvori na PubMed-u
graph-menu-scholar = Potraži na Google Scholar-u
graph-menu-copy = Kopiraj navod
graph-menu-recenter = Postavi ovaj rad u središte mreže
graph-back-home = nazad na ovu stavku
graph-centered-on = U središtu mreže:
popup-import = + Uvezi

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = Koliko puta je citiran ({ $source })
tag-refcount-tip = Koliko referenci navodi ({ $source })
tag-download-tip = Broj preuzimanja na CNKI-ju
tag-oa-tip = Otvoren pristup ({ $status })
tag-oa-pdf-tip = Ceo tekst u PDF-u, u otvorenom pristupu
tag-scholar-tip = Potraži ovaj naslov na Google Scholar-u
tag-pubmed-search-tip = Potraži ovaj naslov na PubMed-u
popup-untitled = Referenca

# source-badge tooltips
source-tip-pdf = Pročitano iz tekstualnog sloja PDF-a
source-tip-crossref = Crossref — podaci zvanične agencije za registraciju DOI oznaka
source-tip-semanticscholar = Semantic Scholar — pretraga naučnih radova uz pomoć veštačke inteligencije, Allen Institute for AI
source-tip-openalex = OpenAlex — potpuno otvoren katalog naučnih radova
source-tip-pubmed = PubMed — biomedicinska literatura, NLM
source-tip-unpaywall = Unpaywall — podaci o otvorenom pristupu
source-tip-readpaper = ReadPaper — platforma za čitanje radova
source-tip-connectedpapers = Connected Papers — vizuelno istraživanje naučnih radova
source-tip-cnki = CNKI — kineska nacionalna infrastruktura znanja
source-tip-arxiv = arXiv — arhiva preprinta u otvorenom pristupu
source-tip-zotero = Ovu referencu već imate u Zotero biblioteci

# progress-window headlines / lines
progress-refs = Reference
progress-refs-local = [Lokalno] Reference
progress-refs-pending = [Na čekanju] Reference
progress-refs-done = [Gotovo] Reference
progress-refs-fail = [Neuspešno] Reference
progress-searching-url = Traženje adrese
progress-no-url = Adresa nije pronađena
progress-importing = Uvoz reference
progress-import-done = [Gotovo] Uvoz
progress-import-fail = [Neuspešno] Uvoz
progress-unlinking = Uklanjanje veze
progress-unlinked = Uklonjeno
panel-requesting-source = Traženje referenci: { $source }…
importer-search-doi = Traženje DOI oznake
importer-importing = Uvoz
importer-create = Pravljenje stavke
parser-read-text = Čitanje teksta
parser-analyze = Analiza rasporeda strane
parser-review = Provera granica između referenci…
parser-done = Gotovo
graph-status-lookup = Traženje rada u OpenAlex-u…
graph-status-refs = Učitavanje referenci: { $count }…
graph-status-citing = Učitavanje radova koji citiraju…
graph-status-related = Učitavanje srodnih radova…
graph-status-match = Poređenje s vašom bibliotekom…
graph-status-edges = Povezivanje čvorova…
graph-status-ready = Mreža je gotova. Čvorova: { $nodes }, veza: { $edges }

panel-clear-search = Obriši filter
panel-no-matches = Nijedan rad ne odgovara filteru. Pokušajte s manje reči.
panel-loading = Učitavanje referenci…
panel-ready = Osvežite da biste učitali reference ovog rada.
panel-empty = Nema pronađenih referenci. Otvorite PDF ili proverite DOI, PMID odnosno arXiv oznaku stavke, pa osvežite.
panel-not-found = Nijedan mrežni izvor nema spisak referenci za ovu stavku. Proverite njene oznake ili otvorite PDF, pa osvežite.
panel-not-found-pdf = Spisak referenci nije pronađen ni u PDF-u ni na mreži.
panel-load-failed = Učitavanje nije uspelo. Pokušajte ponovo.
panel-retry = Pokušaj ponovo
panel-refresh = Osveži
panel-check-boundaries = Rezultat je nepotpun. Proverite gde počinje svaka referenca.
panel-review-failed = Provera nije završena. Zadržan je lokalni rezultat.
panel-edits-preserved = Zadržan je spisak s vašim izmenama: neki navodi nisu mogli da se upare posle osvežavanja
panel-actions = Još
panel-fetch-fresh = Preuzmi ponovo · bez keša
panel-from-page = Čitaj od trenutne strane PDF-a
panel-export-text = Kopiraj spisak kao običan tekst
panel-export-markdown = Kopiraj spisak kao Markdown
panel-export-csv = Kopiraj spisak kao CSV
citations-empty = Ovaj izvor nije vratio nijedan rad koji citira stavku.
citations-ready = Dugmetom ispod preuzimate radove koji citiraju ovu stavku.
panel-partial = Nepotpun rezultat
panel-pdf-pending = Prikazano je ono što je dostupno · PDF se još učitava
related-empty = Još nema srodnih radova. Osvežite da biste potražili preporuke.
related-empty-result = Ovi izvori nemaju preporuka.
related-partial-empty = Izvor koji je odgovorio nema preporuka, a ostali nisu dostupni.
popup-detail-label = Detalji reference
popup-translate-failed = Prevođenje nije uspelo
popup-publication-label = Publikacija
popup-notes-label = Napomene
popup-abstract-label = Sažetak
popup-citation-label = Navod u izvornom obliku
popup-copy = Kopiraj
popup-copy-tip = Kopiraj ceo tekst
popup-translate = Prevedi
popup-translating = Prevođenje…
popup-original = Original
popup-sources-label = Izvori
graph-nodes = čvorova
popup-first-authors-label = Prvi autor
popup-corresponding-authors-label = Autor za korespondenciju
popup-link-pdf = Ceo tekst
popup-fulltext-tip = Otvori dostupan ceo tekst
popup-link-doi = Stranica rada
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-link-zotero = Prikaži u Zoteru
popup-open-reader = Otvori u Zotero čitaču
popup-cited-count = Citata: { $count }
popup-reference-count = Referenci: { $count }
popup-first-listed-author-label = Prvi na spisku
popup-last-listed-author-label = Poslednji na spisku
popup-cofirst-authors-label = Ravnopravni prvi autori
popup-cocorresponding-authors-label = Autori za korespondenciju
popup-abstract-source = Izvor sažetka: { $source }

popup-rank = Pokazatelji časopisa
panel-help = Kratka uputstva
panel-help-close = Zatvori uputstva
panel-help-body = Kliknite za kopiranje · Držite za izmenu · Zadržite pokazivač za detalje
    { $key } + klik prikazuje rad u biblioteci ili ga otvara na mreži
api-pending = Čeka čuvanje
api-saved = Sačuvano
api-unsaved = Nije sačuvano
api-unverified = Nije provereno
api-testing = Provera…
api-passed = Provereno
api-invalid = Ključ ne važi ili je pristup odbijen
api-limited = Dostignuto je ograničenje broja zahteva ili kvote
api-configuration = Proverite model i adresu servisa
api-network = Povezivanje nije uspelo. Pokušajte kasnije.
api-unexpected = Neočekivan odgovor. Proverite podešavanja i format izlaza.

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
