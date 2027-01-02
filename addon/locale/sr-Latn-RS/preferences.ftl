pref-autoRefresh =
    .label = Preuzmi reference čim se stavka prikaže
pref-notAutoRefreshItemTypes = Izuzete vrste stavki
pref-preLoadingPageNum = Broj poslednjih strana PDF-a za učitavanje unapred
pref-savePDFReferences =
    .label = Čuvaj u kešu reference pročitane iz PDF-a
pref-saveAPIReferences =
    .label = Čuvaj u kešu reference preuzete s mreže

pref-showPopup =
    .label = Prikaži karticu kad je pokazivač iznad reference
pref-popupDelay = Odlaganje prikaza (ms)
pref-popupRemoveDelay = Odlaganje skrivanja (ms)
pref-ctrlClickTranslate =
    .label = Ponudi u kartici prevod naslova i sažetaka
pref-translateTitles =
    .label = Prevedi naslov kada se pokazivač zaustavi
pref-translateService = Usluga za prevođenje
pref-translate-auto = Automatski
pref-translate-plugin = Samo Translate for Zotero
pref-translate-microsoft = Samo Microsoft Translator
pref-translate-hint = Automatski: naslovi idu usluzi Microsoft Translator, a ako ona ne uspe, usluzi Google u dodatku Translate for Zotero. Obe su besplatne; usluga koja može da košta koristi se samo na klik. Sažeci idu usluzi izabranoj u dodatku Translate for Zotero; ako ona nedostaje ili ne uspe, Microsoftu, pa Googleu. Naslovi se prevode sami ako je instaliran Translate for Zotero ili ako je Zotero na kineskom, japanskom ili korejskom. Tada se Microsoftu šalju prikazani naslov i do 24 naredna sa spiska, a prikazani Googleu ako Microsoft ne uspe. Sažeci se šalju samo na klik. Prevodi se čuvaju na ovom računaru.

pref-group-reader = Veze u PDF čitaču
pref-clickLink =
    .label = Alt / Option+klik na citat ili unutrašnju vezu otvara odredište u podeljenom prikazu
pref-clickLinkCmd = Smer podele
pref-split-horizontally =
    .label = Vodoravno
pref-split-vertically =
    .label = Uspravno

pref-citationsPageSize = Citata po strani

pref-email = E-adresa za kontakt
pref-s2ApiKey = API ključ za Semantic Scholar (neobavezno)
pref-cacheTTLHours = Trajanje mrežnog keša (u satima)

pref-group-cnki = CNKI 知网研学 (samo za spiskove referenci s CNKI-ja)
pref-cnki-username = Korisničko ime
pref-cnki-password = Lozinka

pref-help = { $name } { $version }
    .title = { $time }

pref-navigation =
    .aria-label = Grupe podešavanja
pref-nav-list = Reference
pref-nav-review = AI provera
pref-nav-popup = Lebdeće kartice
pref-nav-accounts = Nalozi
pref-types-hint = Upišite Zoterove nazive vrsta, na primer: book, letter, note, thesis.
pref-reader-intro = Običan klik vodi na drugo mesto u PDF-u. Ako pri kliku držite Alt / Option, odredište se otvara u podeljenom prikazu, a vi ostajete na mestu gde čitate. Pregled citata pod pokazivačem i dalje prikazuje sam Zotero.
pref-group-cache = Lokalni keš
pref-cache-hint = Važi za mrežne odgovore u ovoj sesiji. Vrednost 0 isključuje taj keš; sačuvani spiskovi referenci su odvojeni.
pref-email-hint = Šalje se samo servisu Crossref, koji brže odgovara kada zna adresu. Ostavite prazno da se ne šalje ništa.
pref-key-hint = Neobavezno. Uz ključ za Semantic Scholar može biti dozvoljeno više zahteva.
pref-cnki-hint = Koristi se samo za spiskove referenci s CNKI-ja. Lozinka se čuva među prijavama u Zoteru, a ne u datoteci s podešavanjima. Izmena bilo kog od ova dva polja odjavljuje sačuvanu sesiju.

pref-openAlexApiKey = API ključ za OpenAlex (neobavezno)
pref-openalex-hint = Bez ključa je dnevna kvota mala. Besplatan ključ je povećava.

pref-review-title = AI provera granica između referenci u PDF-u
pref-review-intro = Kad se jedna referenca podeli na dve, ili se dve spoje u jednu, mrežni model može da pomogne da se odredi gde svaka počinje. Refs inače deli reference na vašem uređaju.
pref-review-provider = Servis za proveru
pref-review-off = Isključeno · samo lokalna obrada
pref-review-codex = Codex CLI
pref-review-claude = Claude Code CLI
pref-review-openai = OpenAI API
pref-review-anthropic = Anthropic API
pref-review-compatible = API usklađen s OpenAI-jem
pref-review-setup-off = Ako reference izgledaju ispravno, provera vam ne treba. Da je isprobate, izaberite CLI u koji ste prijavljeni ili upišite svoj API ključ.
pref-review-setup-codex = U terminalu pokrenite codex login. Model i putanju za početak ostavite prazne. API ključ ovde nije potreban.
pref-review-setup-claude = U terminalu pokrenite claude auth login. Model i putanju za početak ostavite prazne. API ključ ovde nije potreban.
pref-review-setup-openai = Upišite ID modela i API ključ za OpenAI. Model mora da podržava Responses API i strukturisane izlaze.
pref-review-setup-anthropic = Upišite ID modela i API ključ za Anthropic. Model mora da podržava Messages API i strukturisane izlaze.
pref-review-setup-compatible = Polje za ključ postaje dostupno kad upišete ID modela i punu adresu. Servis mora da podržava Chat Completions uz JSON Schema.
pref-review-trigger = Kad izaberete servis, izaberite rad sa PDF-om. U delu „Reference“ kliknite na „Pročitaj ponovo“ pored naslova odeljka.
pref-review-outcome = Poruka „Provera granica između referenci…“ vidi se samo kad Refs traži proveru nesigurne granice. Uporedite rezultat s PDF-om.
pref-review-model = ID modela
pref-review-model-cli = Neobavezno. Ako je prazno, koristi se podrazumevani model CLI-ja.
pref-review-model-api = Obavezno. Upišite ID onako kako ga navodi pružalac usluge, i proverite ga kad god promenite servis.
pref-review-path = Izvršna datoteka CLI-ja
pref-review-path-hint = Ostavite prazno da se pronađe automatski. Ako to ne uspe, upišite punu putanju do datoteke.
pref-review-endpoint = Adresa API-ja
pref-review-endpoint-hint = Na primer: https://api.example.com/v1/chat/completions
pref-review-endpoint-error = Upišite punu HTTPS adresu koja se završava sa /chat/completions, bez korisničkih podataka, parametara i kose crte na kraju.
pref-review-key = API ključ
pref-review-key-hint = Za svaki servis ili adresu čuva se zaseban ključ među prijavama u Zoteru. Da ga uklonite, ispraznite polje i pritisnite Tab.
pref-review-key-error = Zotero nije uspeo da sačuva izmenu. Proverite ključ i pokušajte ponovo.
pref-review-hint = Za proveru se šalju samo kodirani položaji, oblici reči i interpunkcija. PDF i tekst navoda ostaju na vašem uređaju. Jedno osvežavanje može da pošalje najviše dva zahteva, koji troše kvotu ili se naplaćuju. Ako provera ne uspe, Refs zadržava lokalni rezultat.
pref-review-help = Rešavanje problema i česta pitanja
pref-review-how-question = Kako se koristi?
pref-review-start-question = Zašto se poruka o proveri nije pojavila?
pref-review-start-answer = Spiskovi koji se sami učitaju preskaču AI proveru; pokreće je samo „Pročitaj ponovo“. Jasno numerisanom spisku provera ni tada možda nije potrebna.
pref-review-cli-question = Kako da pronađem izvršnu datoteku?
pref-review-cli-answer = Na macOS-u i Linux-u pokrenite command -v codex ili command -v claude. Na Windows-u pokrenite where.exe codex ili where.exe claude i izaberite odgovarajuću .exe datoteku.
pref-review-api-question = Šta ako se provera ne završi?
pref-review-api-answer = Proverite da li ste prijavljeni u CLI. Ako koristite API, proverite ID modela, ključ, preostalu kvotu i podršku za JSON Schema. Usklađeni servis traži celu putanju, a ne samo deo do /v1.
pref-review-stop-question = Kako da isključim proveru ili uklonim ključ?
pref-review-stop-answer = Kad izaberete Isključeno, sačuvani ključevi ostaju. Da neki uklonite, pre isključivanja izaberite njegov servis i adresu, ispraznite polje za ključ i pritisnite Tab.

pref-test-model = Proveri vezu
pref-test-key = Proveri ključ
pref-test-cost = Za proveru se koristi jedan izmišljen primer, što može da košta mali iznos. Sadržaj biblioteke se ne šalje.
pref-snow =
    .label = Malo zimsko iznenađenje (zajedničko sa Zest)
