item-section-references-head-text =
    .label = Reference
item-section-references-sidenav-tooltip =
    .tooltiptext = Reference
item-section-citations-head-text =
    .label = Radovi koji citiraju
item-section-citations-sidenav-tooltip =
    .tooltiptext = Radovi koji citiraju ovu stavku
item-section-related-head-text =
    .label = Preporučeni radovi
item-section-related-sidenav-tooltip =
    .tooltiptext = Preporučeni radovi
item-section-graph-head-text =
    .label = Graf citata
item-section-graph-sidenav-tooltip =
    .tooltiptext = Graf citata ove stavke

panel-count-suffix = referenci
panel-no-source = Nema dostupnog izvora referenci — otvori PDF u čitaču ili dodaj DOI, arXiv ID ili PMID stavci
panel-api-fail = Reference nisu pronađene preko veb-servisa
panel-copy-all-done = Sve reference su kopirane
panel-copy-all-tip = Dvoklik za kopiranje svih referenci
panel-refresh-tip = Klik: osveži · Dugo držanje: preskoči keš i ponovo preuzmi · Ctrl + klik: izdvoj reference sa tekuće stranice (teze)
panel-parsing = Čitanje PDF-a…
panel-requesting = Zahtev za reference…
panel-copied = Kopirano
popup-source-local = Lokalno (izdvojeno iz citata)
panel-import-all = Uvezi sve
panel-import-all-tip = Uvezi sve ili filtrirane reference u biblioteku i poveži ih kao srodne stavke
panel-export-tip = Kopiraj spisak — klik: običan tekst · Ctrl + klik: Markdown · Shift + klik: CSV
panel-export-done = Reference su kopirane
panel-search-placeholder = Filtriraj reference…
panel-cached = u kešu
row-api-only-tip = Pronađeno samo na mreži — ne odgovara zapisu odštampanom u PDF-u

citations-count-suffix = radova koji citiraju
citations-load-more = Učitaj još
citations-load = Učitaj radove koji citiraju

related-count-suffix = srodnih radova
related-refresh = Ažuriraj
related-search-placeholder = Filtriraj srodne radove…
related-refresh-tip = Preuzmi nove preporuke
related-manual = Povezano u Zoteru
related-manual-tip = Postojeća ručno dodata veza, a ne algoritamska preporuka.
related-source-rank = { $source } #{ $rank }
related-ranking = Objedinjene preporuke · { $sources }
related-ranking-tip = Objedinjuje redosled iz izvornih spiskova metodom uzajamnog ranga. Redosled nije verovatnoća sličnosti niti mera kvaliteta dokaza. Broj citata ne utiče na rang.
related-loading-more = Učitavanje drugih izvora · { $sources }
related-partial = Delimične preporuke · { $sources }
related-no-identifier = Dodaj DOI, PMID ili arXiv ID za preporuke sa mreže.

graph-loading = Pravljenje grafa citata…
graph-unavailable = Graf citata nije dostupan. Proveri DOI ili PMID, pa pokušaj ponovo.
graph-rebuild = Napravi ponovo

menu-references =
    .label = Reference
menu-fetch-refs =
    .label = Preuzmi reference i sačuvaj ih u keš
menu-import-refs =
    .label = Uvezi sve reference
menu-copy-refs =
    .label = Kopiraj reference

graph-legend-origin = ovaj rad
graph-legend-reference = reference
graph-legend-citation = radovi koji citiraju
graph-legend-related = preporuke iz OpenAlex-a
graph-legend-hint = Puni čvorovi: u biblioteci · Strelice: citira
graph-legend-edge-tip = Puni čvorovi: u tvojoj biblioteci. Strelice: rad koji citira → citirani rad. Isprekidane linije: preporuke iz OpenAlex-a, ne potvrđeni citati. Tanke linije: bibliografska povezanost (zajedničke reference).

import-confirm = Uvesti { $count } referenci u tvoju biblioteku i povezati ih sa ovom stavkom? Prilozi se preuzimaju prema podešavanjima Zotera. Klikni na prozor napretka da prekineš uvoz.
import-cancel-hint = Klikni ovde za prekid
import-stopping = Zaustavljanje — završava se tekuća referenca…
import-cancelled = Prekinuto — uvezeno: { $ok }; nedirnuto: { $left }
import-finished = Uvezeno i povezano: { $ok }
import-failed = Nije uvezeno: { $count }
import-failed-more = … i još { $count }

row-tip = Klik: kopiraj · Drži: uredi · Ctrl/⌘ + klik: pronađi u biblioteci ili otvori na mreži · Prelazak mišem: detalji
row-tip-readonly = Klik: kopiraj · Ctrl/⌘ + klik: pronađi u biblioteci ili otvori na mreži · Prelazak mišem: detalji
row-import-tip = Uvezi u biblioteku i poveži sa ovom stavkom · Ctrl/⌘ + klik: izaberi zbirku
row-relate-tip = Poveži postojeću stavku iz biblioteke · Ctrl/⌘ + klik: izaberi zbirku
row-unlink-tip = Ukloni vezu (stavka ostaje u tvojoj biblioteci)
row-details = Detalji
row-details-tip = Otvori detalje · Alt + Enter sa citata · Escape za povratak
retracted-badge = POVUČENO
retracted-tip = OpenAlex ili PubMed označio je ovaj rad kao povučen
retracted-import-confirm = Ovaj rad je označen kao POVUČEN. Ipak ga uvesti?
citations-filter-placeholder = Filtriraj radove koji citiraju…
graph-menu-import = Uvezi u biblioteku i poveži
graph-menu-locate = Prikaži u biblioteci
graph-menu-open-doi = Otvori DOI
graph-menu-pubmed = Otvori u PubMed-u
graph-menu-scholar = Pretraži u Google Scholar-u
graph-menu-copy = Kopiraj citat
graph-menu-recenter = Postavi ovaj rad u središte grafa
graph-back-home = nazad na ovu stavku
graph-centered-on = Graf je usredsređen na
popup-import = + Uvezi

# Opisi oznaka — jedan naziv za svaki pojam, bez sirovih naziva API polja
tag-cited-tip = Broj citiranja ({ $source })
tag-refcount-tip = Broj referenci ({ $source })
tag-download-tip = Broj preuzimanja sa CNKI-ja
tag-oa-tip = Otvoreni pristup ({ $status })
tag-oa-pdf-tip = Ceo tekst PDF-a u otvorenom pristupu
tag-scholar-tip = Pretraži ovaj naslov u Google Scholar-u
tag-pubmed-search-tip = Pretraži ovaj naslov u PubMed-u
popup-untitled = Referenca

# Objašnjenja oznaka izvora
source-tip-pdf = Izdvojeno iz tekstualnog sloja PDF-a
source-tip-crossref = Crossref — metapodaci zvanične agencije za registraciju DOI-ja
source-tip-semanticscholar = Semantic Scholar — istraživački alat Allen Institute for AI
source-tip-openalex = OpenAlex — otvoreni katalog naučnih radova
source-tip-pubmed = PubMed — biomedicinska literatura iz NLM-a
source-tip-unpaywall = Unpaywall — status otvorenog pristupa
source-tip-readpaper = ReadPaper — platforma za čitanje radova
source-tip-connectedpapers = Connected Papers — vizuelno istraživanje naučnih radova
source-tip-cnki = CNKI — kineska nacionalna infrastruktura znanja
source-tip-arxiv = arXiv — arhiva preprinta u otvorenom pristupu
source-tip-zotero = Ova referenca je u tvojoj Zotero biblioteci

# Naslovi i redovi prozora napretka
progress-refs = Reference
progress-refs-local = [Lokalno] Reference
progress-refs-pending = [Na čekanju] Reference
progress-refs-done = [Završeno] Reference
progress-refs-fail = [Neuspešno] Reference
progress-searching-url = Traženje URL-a
progress-no-url = URL nije pronađen
progress-importing = Uvoz reference
progress-import-done = [Završeno] Uvoz
progress-import-fail = [Neuspešno] Uvoz
progress-unlinking = Uklanjanje veze
progress-unlinked = Veza je uklonjena
panel-requesting-source = Zahtev za reference iz izvora { $source }…
importer-search-doi = Traženje DOI-ja
importer-importing = Uvoz
importer-create = Pravljenje stavke
parser-read-text = Čitanje teksta
parser-analyze = Analiza rasporeda
parser-review = Provera granica referenci…
parser-done = Završeno
graph-status-lookup = Traženje rada u OpenAlex-u…
graph-status-refs = Učitavanje { $count } referenci…
graph-status-citing = Učitavanje radova koji citiraju…
graph-status-related = Učitavanje srodnih radova…
graph-status-match = Poređenje sa tvojom bibliotekom…
graph-status-edges = Povezivanje čvorova…
graph-status-ready = Graf je spreman: { $nodes } čvorova, { $edges } veza

panel-clear-search = Obriši filter
panel-no-matches = Nijedan rad ne odgovara ovom filteru. Pokušaj sa manje ključnih reči.
panel-loading = Učitavanje referenci…
panel-ready = Osveži prikaz da učitaš reference za ovaj rad.
panel-empty = Reference nisu pronađene. Otvori PDF ili proveri DOI, PMID ili arXiv ID stavke, pa osveži prikaz.
panel-not-found = Nijedan izvor na mreži nema reference ove stavke. Proveri identifikatore ili otvori PDF, pa osveži prikaz.
panel-not-found-pdf = Spisak referenci nije pronađen ni u PDF-u ni na mreži.
panel-load-failed = Rezultati nisu mogli da se učitaju. Pokušaj ponovo.
panel-retry = Pokušaj ponovo
panel-refresh = Osveži
panel-check-boundaries = Delimični rezultati. Proveri granice referenci.
panel-review-failed = Provera nije dovršena. Zadržani su lokalni rezultati.
panel-edits-preserved = Tvoj uređeni spisak je sačuvan: neki citati nisu mogli da se povežu posle osvežavanja
panel-actions = Još
panel-fetch-fresh = Preuzmi ponovo · preskoči keš
panel-from-page = Izdvoj reference sa tekuće stranice PDF-a
panel-export-text = Kopiraj spisak kao običan tekst
panel-export-markdown = Kopiraj spisak kao Markdown
panel-export-csv = Kopiraj spisak kao CSV
citations-empty = Ovaj izvor nije vratio radove koji citiraju.
citations-ready = Dugme ispod učitava radove koji citiraju ovu stavku.
panel-partial = Delimični rezultati
panel-pdf-pending = Dostupni rezultati · PDF se još učitava
related-empty = Još nema srodnih radova. Osveži prikaz za preporuke.
related-empty-result = Ovi izvori nisu dali preporuke.
related-partial-empty = Izvor koji je odgovorio nema preporuke; ostali izvori nisu dostupni.
popup-detail-label = Detalji reference
popup-translate-failed = Prevođenje nije uspelo
popup-publication-label = Publikacija
popup-notes-label = Beleške
popup-abstract-label = Sažetak
popup-citation-label = Izvorni citat
popup-copy = Kopiraj
popup-copy-tip = Kopiraj ceo tekst
popup-translate = Prevedi
popup-translating = Prevođenje…
popup-original = Izvorno
popup-sources-label = Izvori
graph-nodes = čvorova
popup-first-authors-label = Prvi autor
popup-corresponding-authors-label = Autor za prepisku
popup-link-pdf = Ceo tekst
popup-fulltext-tip = Otvori dostupni ceo tekst
popup-link-doi = Stranica članka
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-link-zotero = Prikaži u Zoteru
popup-open-reader = Otvori u Zotero čitaču
popup-cited-count = Citirano { $count } puta
popup-reference-count = { $count } referenci
popup-first-listed-author-label = Prvi navedeni
popup-last-listed-author-label = Poslednji navedeni
popup-cofirst-authors-label = Autori sa jednakim prvim doprinosom
popup-cocorresponding-authors-label = Autori sa jednakom odgovornošću za prepisku
popup-abstract-source = Sažetak iz izvora { $source }

popup-rank = Pokazatelji časopisa
panel-help = Kratki saveti
panel-help-close = Zatvori kratke savete
panel-help-body = Klikni za kopiranje · Drži za uređivanje · Pređi mišem za detalje
    { $key } + klik za prikaz u biblioteci ili otvaranje na mreži
api-pending = Čeka na čuvanje
api-saved = Sačuvano
api-unsaved = Nije sačuvano
api-unverified = Nije provereno
api-testing = Provera…
api-passed = Provereno
api-invalid = Ključ nije ispravan ili je pristup odbijen
api-limited = Dostignuto je ograničenje broja zahteva ili kvote
api-configuration = Proveri model i adresu servisa
api-network = Povezivanje nije uspelo. Pokušaj ponovo kasnije.
api-unexpected = Neočekivan odgovor. Proveri podešavanja i format izlaza.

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
