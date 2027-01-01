pref-title = Impostazioni di Refs

pref-group-refresh = Elenco dei riferimenti
pref-autoRefresh =
    .label = Recupera automaticamente i riferimenti quando si visualizza un elemento
pref-notAutoRefreshItemTypes = Tipi di elemento esclusi
pref-preLoadingPageNum = Pagine finali del PDF da caricare in anticipo
pref-savePDFReferences =
    .label = Conserva nella cache i riferimenti ricavati dai PDF
pref-saveAPIReferences =
    .label = Conserva nella cache i riferimenti ottenuti dalle API web

pref-group-popup = Schede al passaggio del mouse
pref-showPopup =
    .label = Mostra una scheda al passaggio del mouse su un riferimento
pref-popupDelay = Ritardo di visualizzazione (ms)
pref-popupRemoveDelay = Ritardo di chiusura (ms)
pref-ctrlClickTranslate =
    .label = Ctrl / Cmd + clic su titolo/abstract per tradurre (richiede il plugin Translate for Zotero)

pref-group-reader = Collegamenti nel lettore PDF
pref-clickLink =
    .label = Alt / Option + clic su una citazione o un collegamento interno per aprirlo in una vista divisa
pref-clickLinkCmd = Direzione della divisione
pref-split-horizontally =
    .label = Orizzontale
pref-split-vertically =
    .label = Verticale

pref-group-sections = Scoperta della letteratura
pref-citationsPageSize = Citazioni per pagina

pref-group-network = Rete
pref-email = E-mail di contatto
pref-s2ApiKey = Chiave API di Semantic Scholar (facoltativa)
pref-cacheTTLHours = Durata della cache di rete (ore)

pref-group-cnki = CNKI 知网研学 (solo per gli elenchi di riferimenti CNKI)
pref-cnki-username = Nome utente
pref-cnki-password = Password

pref-help = { $name } { $version } · { $time }

pref-intro = Configurare come trovare, visualizzare in anteprima e raccogliere gli articoli.
pref-navigation =
    .aria-label = Categorie delle impostazioni
pref-nav-list = Riferimenti
pref-nav-review = Revisione IA
pref-nav-popup = Schede al passaggio del mouse
pref-nav-reader = Lettore PDF
pref-nav-discovery = Scoperta
pref-nav-cache = Cache
pref-nav-accounts = Account
pref-list-intro = Regolare il caricamento automatico e la leggibilità dell'elenco dei riferimenti.
pref-types-hint = Usare i nomi dei tipi di Zotero, ad esempio book, letter, note, thesis.
pref-popup-intro = Anteprima dei metadati da una riga di riferimento. Tempi in millisecondi.
pref-reader-intro = Un clic normale naviga nel PDF. Tenere premuto Alt / Option e fare clic per mantenere la posizione di lettura e aprire la destinazione in una vista divisa. L'anteprima delle citazioni resta quella di Zotero.
pref-discovery-intro = Scegliere quanti articoli citanti caricare alla volta.
pref-group-cache = Cache locale
pref-cache-intro = Riutilizza i risultati salvati per caricare più velocemente e ridurre le richieste ripetute.
pref-cache-hint = Vale per le risposte di rete di questa sessione; 0 la disattiva. Gli elenchi di riferimenti salvati sono gestiti a parte.
pref-network-intro = Configurare i dati di contatto e le credenziali facoltative per le fonti di metadati.
pref-email-hint = Inviata solo a Crossref, che risponde più in fretta se conosce un indirizzo. Lasciare vuoto per non inviarne.
pref-key-hint = Facoltativa. Una chiave di Semantic Scholar offre un limite di richieste più alto.
pref-cnki-hint = Usato solo per gli elenchi di riferimenti CNKI. La password è conservata nell'archivio delle credenziali di Zotero, non nel file delle preferenze. La modifica di uno dei campi chiude la sessione salvata.
pref-autosave = Le modifiche vengono salvate automaticamente.

pref-openAlexApiKey = Chiave API di OpenAlex (facoltativa)
pref-openalex-hint = Senza chiave la quota giornaliera è ridotta. Una chiave gratuita la aumenta.

pref-review-title = Revisione IA dei confini tra riferimenti nel PDF
pref-review-intro = Se un riferimento viene diviso in due o due vengono uniti, un modello online può aiutare a decidere dove inizia ciascuno. Per impostazione predefinita Refs divide i riferimenti localmente.
pref-review-provider = Servizio di revisione
pref-review-off = Disattivato · solo locale
pref-review-codex = Codex CLI
pref-review-claude = Claude Code CLI
pref-review-openai = OpenAI API
pref-review-anthropic = Anthropic API
pref-review-compatible = API compatibile con OpenAI
pref-review-guide = Come usare la revisione IA
pref-review-setup-off = Lasciarla disattivata se le voci sono corrette. Per provarla, scegliere una CLI già autenticata o usare la propria chiave API.
pref-review-setup-codex = Eseguire codex login in un terminale. All'inizio lasciare vuoti modello e percorso. Qui non serve una chiave API.
pref-review-setup-claude = Eseguire claude auth login in un terminale. All'inizio lasciare vuoti modello e percorso. Qui non serve una chiave API.
pref-review-setup-openai = Inserire un ID modello di OpenAI e la chiave API. Scegliere un modello che supporti Responses API e output strutturati.
pref-review-setup-anthropic = Inserire un ID modello di Anthropic e la chiave API. Scegliere un modello che supporti Messages API e output strutturati.
pref-review-setup-compatible = Inserire l'ID modello e l'endpoint completo per attivare il campo della chiave. Il servizio deve supportare Chat Completions con JSON Schema.
pref-review-trigger = Dopo aver scelto un servizio, aprire un PDF. In Riferimenti, tenere premuto Aggiorna per un secondo, oppure usare Altre azioni → Recupera di nuovo · ignora la cache.
pref-review-outcome = “Revisione dei confini tra riferimenti…” compare solo quando Refs chiede aiuto su confini incerti. Confrontare il risultato con il PDF.
pref-review-model = ID modello
pref-review-model-cli = Facoltativo. Lasciare vuoto per usare il modello predefinito della CLI.
pref-review-model-api = Obbligatorio. Usare l'ID indicato dal fornitore e ricontrollarlo quando si cambia servizio.
pref-review-path = Eseguibile della CLI
pref-review-path-hint = Lasciare vuoto per il rilevamento automatico. Se non viene trovato, inserire il percorso completo dell'eseguibile.
pref-review-endpoint = Endpoint API
pref-review-endpoint-hint = Esempio: https://api.example.com/v1/chat/completions
pref-review-endpoint-error = Inserire un URL HTTPS completo che termini con /chat/completions. Rimuovere credenziali, parametri di query e la barra finale.
pref-review-key = Chiave API
pref-review-key-hint = Conservata nel gestore delle credenziali di Zotero per ogni servizio o endpoint. Per eliminare una chiave, svuotare il campo e premere Tab.
pref-review-key-error = Zotero non ha potuto salvare questa modifica. Controllare la chiave e riprovare.
pref-review-hint = La revisione invia solo posizioni, forme delle parole e punteggiatura codificate. Il PDF e il testo delle citazioni restano sul dispositivo. Ogni aggiornamento può fare fino a due richieste che consumano quota o comportano costi. Se la revisione non riesce, Refs conserva i risultati locali.
pref-review-help = Risoluzione dei problemi e domande frequenti
pref-review-start-question = Perché non compare alcun messaggio di revisione?
pref-review-start-answer = Gli aggiornamenti automatici, i clic normali e Ctrl / Cmd + clic non usano la revisione IA. Anche senza cache, gli elenchi con numerazione chiara possono non averne bisogno.
pref-review-cli-question = Come trovo l'eseguibile?
pref-review-cli-answer = Eseguire command -v codex o command -v claude su macOS o Linux. Su Windows usare where.exe codex o where.exe claude, poi scegliere il file .exe corrispondente.
pref-review-api-question = Che cosa fare se la revisione non può essere completata?
pref-review-api-answer = Controllare l'accesso alla CLI. Per un'API, controllare ID modello, chiave, quota e supporto di JSON Schema. Gli endpoint compatibili richiedono il percorso completo, compresa la parte dopo /v1.
pref-review-stop-question = Come disattivo la revisione o elimino una chiave?
pref-review-stop-answer = Disattivato conserva la chiave salvata. Per eliminarla, selezionare il servizio e l'endpoint, svuotare il campo della chiave e premere Tab, poi scegliere Disattivato.

pref-test-model = Prova connessione
pref-test-key = Verifica chiave
pref-test-cost = La prova usa un esempio inventato e può comportare un piccolo costo. Non viene inviato alcun contenuto della biblioteca.
pref-snow =
    .label = Una piccola sorpresa d’inverno (condivisa con Zest)
