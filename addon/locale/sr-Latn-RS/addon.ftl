panel-api-fail = Mrežni servisi nisu vratili nijednu referencu
panel-copy-all-done = Ceo spisak referenci je kopiran
panel-parsing = Čitanje PDF-a…
panel-requesting = Traženje referenci…

related-manual = Povezano u Zoteru
related-source-rank = { $source }, { $rank }. mesto

menu-references =
    .label = Reference
menu-fetch-refs =
    .label = Preuzmi reference i sačuvaj ih u kešu
menu-import-refs =
    .label = Uvezi sve reference
menu-copy-refs =
    .label = Kopiraj reference

import-confirm = Uvesti { $count } referenci u biblioteku i povezati ih s ovom stavkom? Prilozi se preuzimaju prema podešavanjima Zotera. Uvoz možete prekinuti klikom na prozor s napretkom.
import-cancel-hint = Kliknite ovde za prekid
import-stopping = Prekidanje čim se završi tekuća referenca…
import-cancelled = Prekinuto. Uvezeno: { $ok }, preostalo: { $left }
import-finished = Uvezeno i povezano: { $ok }
import-failed = Nije uvezeno: { $count }
import-failed-more = … i još { $count }

retracted-badge = POVUČEN RAD
retracted-tip = OpenAlex ili PubMed navodi da je rad povučen
retracted-import-confirm = Ovaj rad je označen kao POVUČEN. Želite li ipak da ga uvezete?

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = Koliko puta je citiran ({ $source })
tag-refcount-tip = Koliko referenci navodi ({ $source })

# progress-window headlines / lines
progress-refs = Reference
progress-refs-done = [Gotovo] Reference
panel-requesting-source = Traženje referenci: { $source }…
importer-search-doi = Traženje DOI oznake
importer-importing = Uvoz
importer-create = Pravljenje stavke
parser-read-text = Čitanje teksta
parser-analyze = Analiza rasporeda strane
parser-review = Provera granica između referenci…
parser-done = Gotovo

panel-partial = Nepotpun rezultat
popup-detail-label = Detalji reference
popup-abstract-label = Sažetak
popup-citation-label = Navod u izvornom obliku
popup-copy = Kopiraj
popup-translate = Prevedi
popup-original = Original
popup-corresponding-authors-label = Autor za korespondenciju
popup-link-pdf = Ceo tekst
popup-link-doi = Stranica rada
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-last-listed-author-label = Poslednji na spisku
popup-cofirst-authors-label = Ravnopravni prvi autori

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
row-cited = Citiran: { $count }
row-unnamed = Naslov nije prepoznat, prikazan je kako je odštampan
row-online-only = Nađeno samo na mreži, ne i u PDF-u: { $count }
row-working = U toku…
row-held = U vašoj biblioteci
row-link = Poveži s ovim radom
row-copy = Kopiraj navod
row-more = Još radnji
row-edit = Ispravi ovaj navod
row-edit-hint = Enter čuva, Esc otkazuje
row-mentions = Pominjanja u ovom radu: { $count }
row-within = Citiraju ga u vašoj biblioteci: { $count }
reading-unread = Nepročitano
reading-to-read = Za čitanje
reading-reading = Čitam
reading-read = Pročitano
reading-not-reading = Neću čitati

# what can be done
do-add =
    { $count ->
        [1] Dodaj u biblioteku
       *[other] Dodaj radove u biblioteku ({ $count })
    }
do-add-linked =
    { $count ->
        [1] Dodaj u biblioteku i poveži
       *[other] Dodaj radove i poveži ih ({ $count })
    }
do-collection = Dodaj u kolekciju
do-open-pdf = Otvori PDF
do-read-pdf = Pročitaj PDF
do-reveal = Prikaži u biblioteci
do-unlink =
    { $count ->
        [1] Ukloni vezu
       *[other] Ukloni veze ({ $count })
    }
do-follow = Prati njegove citate
do-find-entry = Prikaži br. { $number } u PDF-u
do-open-page = Otvori veb-stranicu
do-copy =
    { $count ->
        [1] Kopiraj navod
       *[other] Kopiraj navode ({ $count })
    }
do-copy-words = Kopiraj izabrani tekst
do-correct = Ispravi ovaj navod…

# notices
search-clear = Obriši pretragu
notice-elsewhere = „{ $paper }“: { $text }
busy-adding = Dodavanje u biblioteku { $done } / { $total }
busy-stopping = Zaustavlja se posle ovog rada
busy-undo = Opozivanje
busy-page = Traženje veb-stranice
stop = Zaustavi
undo = Opozovi
retry = Pokušaj ponovo
search-scholar = Pretraži Google Scholar
done-added =
    { $count ->
        [1] Dodato: { $name }
       *[other] Dodato radova: { $count }
    }
done-added-linked =
    { $count ->
        [1] Dodato i povezano: { $name }
       *[other] Dodato i povezano radova: { $count }
    }
done-linked =
    { $count ->
        [1] Povezano: { $name }
       *[other] Povezano radova: { $count }
    }
done-unlinked =
    { $count ->
        [1] Uklonjena veza: { $name }
       *[other] Uklonjeno veza: { $count }
    }
done-partly = Dodato: { $added }, neuspelo: { $failed }
done-stopped = Zaustavljeno. Dodato: { $added }, preostalo: { $left }
show-failed = Prikaži ove ({ $count })
failed-add =
    { $count ->
        [1] Nije dodato: { $name }
       *[other] Nijedan rad nije dodat, od ukupno { $count }
    }
failed-page = Nije nađena veb-stranica: { $name }
failed-action = Nije uspelo. Pokušajte ponovo.
failed-because = { $text }: { $reason }
failed-verification = CNKI traži proveru. Pokušajte ponovo za nekoliko minuta.

# asked before many papers are added at once
confirm-add-title = Dodati radove u biblioteku ({ $count })?
confirm-add-yes = Dodaj ({ $count })
confirm-add =
    { $collections ->
        [0] Ne stavljaju se ni u jednu kolekciju.
        [1] Stavljaju se u „{ $collection }“.
       *[other] Broj kolekcija u koje se stavljaju: { $collections }.
    }
confirm-add-linked =
    { $collections ->
        [0] Povezuju se s ovim radom.
        [1] Stavljaju se u „{ $collection }“ i povezuju s ovim radom.
       *[other] Stavljaju se u sve kolekcije ovog rada ({ $collections }) i povezuju s njim.
    }
confirm-add-files = PDF-ovi se preuzimaju prema podešavanjima Zotera. Možete prekinuti u svakom trenutku; ono što je dodato ostaje.
confirm-add-retracted = Povučenih među njima: { $count }.

# the section “Citation Trail” in the side pane
item-section-trail-head-text =
    .label = Trag citata
item-section-trail-sidenav-tooltip =
    .tooltiptext = Trag citata
section-refresh =
    .tooltiptext = Pročitaj ponovo
section-more =
    .tooltiptext = Još
trail = Trag citata
tab-references = Reference
tab-citations = Citiraju ga
tab-related = Preporuke
search = Pretraga
sort = Redosled i filter
close = Zatvori
settings = Podešavanja…
compact = Zbijen spisak
loose = Ispravke bez stavke ({ $count })
loose-use =
    { $number ->
        [0] Primeni na izabranu stavku
       *[other] Primeni na stavku { $number }
    }
loose-delete = Obriši ovu ispravku
how-to = Kako se koristi
how-to-text = Klik za detalje, dvoklik za otvaranje, desni klik za sve ostalo. Na tastaturi: razmaknica za detalje, Enter za otvaranje, / za pretragu.

# sort and filter
order-printed = Kako je odštampano
order-usual = Uobičajen redosled
order-mentioned = Prvo najviše pominjani ovde
order-cited = Prvo najcitiraniji
order-newest = Prvo najnoviji
only-absent = Samo radovi kojih nema u biblioteci
only-held = Samo radovi iz biblioteke
only-reviews = Samo pregledni radovi
clear-filter = Ukloni filter
search-list = Traži među ovima ({ $count })
search-citations = Traži među svima ({ $count })
search-papers = Traži u naslovima i sažecima

# what can be done with a whole list
do-add-all =
    { $count ->
        [0] Dodaj sve u biblioteku
       *[other] Dodaj sve u biblioteku ({ $count })…
    }
do-copy-list = Kopiraj ceo spisak
do-copy-shown = Kopiraj prikazano ({ $count })
copy-text = Običan tekst
copy-markdown = Markdown
copy-csv = CSV
done-copied = Kopirano navoda: { $count }
do-reread-references = Ponovo pročitaj PDF i mrežu
do-reread-citations = Ponovo potraži radove koji ga citiraju
do-reread-related = Ponovo preuzmi preporuke
do-read-page = Čitaj unazad od tekuće strane PDF-a

# the line below a list
foot-shown = Prikazano { $shown } od { $total }
show-all = Prikaži sve
foot-seen = Prikazano: { $seen }
foot-seen-of = Prikazano { $seen } od { $total }
foot-all = Ukupno: { $seen }
foot-seen-some =
    { $total ->
        [0] { $shown } od dosad viđenih { $seen }
       *[other] { $shown } od prvih { $seen }, ukupno { $total }
    }
show-more = Prikaži još { $count }
show-more-unknown = Prikaži još
busy-more = Učitavanje…
foot-no-id = Dodajte DOI da biste dobili i preporuke
foot-silent = Nema odgovora: { $source }
related-own = Povezano u Zoteru
cited-own = U vašoj biblioteci ({ $count })
cited-online = Nađeno na mreži
related-tip = Prvo ide ono što preporučuju oba izvora. Redosled ne govori ni o sličnosti ni o kvalitetu rada.

# what is going on and what went wrong
busy-pdf = PDF se čita; ovo je ono što ima na mreži
busy-references = Čitanje referenci
busy-citations = Traženje radova koji citiraju ovaj
busy-related = Preuzimanje preporuka
failed-references = Neki mrežni izvori nisu odgovorili. Ovo je ono što se zasad zna.
failed-citations = Nema veze. Ostatak još nedostaje.
failed-related = Izvori preporuka nisu odgovorili
note-partial = Ovaj spisak još nije potpun
note-unsure = Neke stavke su možda pogrešno razdvojene. Uporedite ih s PDF-om.
note-unreviewed = Provera pomoću VI nije završena. Ovo su stavke pročitane na ovom računaru.
note-loose = Ispravke koje ne odgovaraju nijednoj stavci ovog spiska: { $count }. Nalaze se pod „Još“.
note-unsaved = Ispravka nije sačuvana: u datoteku { $file } ne može da se upiše ili je iz novije verzije Refs-a.

# when there is nothing to show
read-now = Pročitaj sada
fill-in-doi = Upiši DOI
blank-unmatched = Nema odgovarajućih radova
blank-unmatched-words = Među ovima ({ $count }) ništa ne odgovara izrazu „{ $words }“.
blank-unmatched-citations = Nijedan rad koji citira ovaj ne odgovara izrazu „{ $words }“.
blank-only-held = Nijedan od ovih ({ $count }) još nije u vašoj biblioteci.
blank-only-absent = Svi ovi ({ $count }) su u vašoj biblioteci.
blank-only-reviews = Među radovima koji citiraju ovaj nije nađen nijedan pregledni rad.
blank-references = Reference još nisu pročitane
blank-references-hint = Prvo se čita PDF, a zatim se pitaju mrežni izvori.
blank-offline = Mrežni izvori nisu dostupni
blank-offline-hint = Proverite vezu i pokušajte ponovo.
blank-nowhere = Reference nisu nađene
blank-nowhere-hint = Nema ih ni u PDF-u ni na mreži. Ako svako poglavlje ima svoj spisak, prvo idite na poslednju stranu jednog od njih.
blank-not-online = Nijedan mrežni izvor nema njegove reference
blank-open-pdf = Otvorite PDF i biće pročitane iz rada.
blank-read-pdf = Mogu se pročitati iz PDF-a, bez otvaranja.
blank-add-pdf = Priložite PDF i moći će da se pročitaju iz rada.
blank-no-id-references = Njegove reference još ne mogu da se potraže
blank-no-id-or-pdf = Dodajte DOI, PMID ili arXiv ID, ili priložite PDF.
blank-no-id = Dodajte DOI, PMID ili arXiv ID za pretragu.
blank-no-id-citations = Bez DOI oznake ne može se naći ko ga citira
blank-no-id-related = Bez DOI oznake nema preporuka
blank-citations = Radovi koji ga citiraju još nisu traženi
blank-citations-hint = Prvo se pita OpenAlex, a ako nema odgovor, Semantic Scholar.
blank-offline-citations = Nema veze, pa se ne zna ko ga citira
blank-uncited = Nisu nađeni radovi koji ga citiraju
blank-uncited-hint = Prema podacima izvora { $source }.
blank-related = Još nema preporuka
blank-related-hint = Daju ih OpenAlex i Semantic Scholar.
blank-offline-related = Nema veze, pa nema ni preporuka
blank-unrelated = Nema preporučenih radova

# details of a paper
card-authors = { $names } i dr.
card-mentions = U tekstu: { $count }
card-within = U biblioteci: { $count }
card-first = 1.
card-corresponding = Koresp.
card-last = Posl.
card-translate-title = Prevedi naslov
card-translating-title = Prevođenje naslova…
card-translated-by = Prevod: { $source }
card-translate-tip = { $key } + klik prevodi naslov i sakriva ili prikazuje prevod
card-unfold = Prikaži sve, još redova: { $count }
card-fold = Prikaži manje
translate-microsoft = Microsoft Translator
translate-waiting = Čeka se { $source }, { $seconds } s
translate-thinking = { $source } priprema prevod, { $seconds } s
translate-receiving = { $source } prevodi: znakova { $count }, { $seconds } s
translate-slow = { $source } još ništa nije poslao, { $seconds } s
translate-stalled = { $source } već { $seconds } s ne šalje ništa novo, znakova do sada: { $count }
translate-swapped = Prva usluga nije dala prevod, pa je upotrebljen { $source }.
translate-same = Tekst je već na ovom jeziku.
translate-stopped = Prevođenje je zaustavljeno.
translate-busy = Usluga za prevođenje je zauzeta. Pokušajte kasnije.
translate-failed = Nije prevedeno. Proverite vezu ili izaberite drugu uslugu.
translate-stop = Zaustavi
translate-switch = Koristi Microsoft Translator
translate-again = Prevedi ponovo
translate-with = Prevedi uz { $source }
card-notes =
    { $count ->
        [one] { $count } beleška
        [few] { $count } beleške
       *[other] { $count } beležaka
    }
card-asking = Traženje sažetka…
card-from = Izvor: { $source }
card-link = Poveži
trail-back = Nazad na prethodni rad
trail-empty = Još nema izabranog rada
trail-empty-hint = Izaberite rad u biblioteci da biste videli na čemu se zasniva i ko ga citira.
trail-held = U vašoj biblioteci
trail-absent = Nije u vašoj biblioteci
trail-view = Prikaz
trail-stars = Zvezdana mapa
trail-arcs = Lukovi
trail-axis = Citati
trail-size-links = Što je tačka veća, to je više radova ovde citira
trail-size-mentions = Što je tačka veća, to se češće pominje u tekstu
trail-arc = Svaki luk je jedan citat
trail-linked = ovde citira: { $count }
trail-uncounted = broj citata nepoznat
trail-ask-links = Potraži ko koga citira
trail-drag = Prevucite da biste videli samo neke godine
trail-years = Samo { $years } · Prikaži sve godine
trail-undated = Bez godine, samo u tabeli: { $count }
trail-citers =
    { $count ->
        [0] Nijedan drugi rad u vašoj biblioteci ga ne citira
       *[other] Citiraju ga u vašoj biblioteci: { $count }
    }
trail-read = Pročitano spiskova: { $count }
section-trail =
    .tooltiptext = Trag citata
blank-years = Nijedan od ovih ({ $count }) nije iz izabranih godina.
snow-wish = Srećna Nova godina
snow-hint = Potapšite me
snow-off = Skloni zimsko iznenađenje
