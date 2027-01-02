pref-autoRefresh =
    .label = Literaturverweise beim Anzeigen eines Eintrags automatisch abrufen
pref-notAutoRefreshItemTypes = Diese Eintragsarten überspringen
pref-preLoadingPageNum = Anzahl der letzten PDF-Seiten zum Vorladen
pref-savePDFReferences =
    .label = Aus PDFs ausgelesene Literaturverweise zwischenspeichern
pref-saveAPIReferences =
    .label = Über Web-APIs abgerufene Literaturverweise zwischenspeichern

pref-showPopup =
    .label = Beim Zeigen auf einen Literaturverweis eine schwebende Karte einblenden
pref-popupDelay = Einblendverzögerung (ms)
pref-popupRemoveDelay = Ausblendverzögerung (ms)
pref-ctrlClickTranslate =
    .label = In der Karte Übersetzungen von Titeln und Zusammenfassungen anbieten
pref-translateTitles =
    .label = Titel übersetzen, solange der Zeiger ruht
pref-translateService = Übersetzungsdienst
pref-translate-auto = Automatisch
pref-translate-plugin = Nur Translate for Zotero
pref-translate-microsoft = Nur Microsoft Translator
pref-translate-hint = Automatisch: Titel gehen an Microsoft Translator und, wenn das nicht klappt, an Google in Translate for Zotero. Beide sind kostenlos; ein Dienst, der Geld kosten kann, wird nur nach einem Klick benutzt. Zusammenfassungen gehen an den Dienst, den Sie in Translate for Zotero gewählt haben; fehlt er oder liefert er nichts, an Microsoft und dann an Google. Titel werden von selbst übersetzt, wenn Translate for Zotero installiert ist oder Zotero auf Chinesisch, Japanisch oder Koreanisch läuft. Dann werden der angezeigte und bis zu 24 folgende der Liste an Microsoft gesendet und der angezeigte an Google, wenn das nicht klappt. Zusammenfassungen werden nur nach einem Klick gesendet. Übersetzungen bleiben auf diesem Computer gespeichert.

pref-group-reader = Links im PDF-Reader
pref-clickLink =
    .label = Alt / Option+Klick auf eine Zitation oder einen internen Link öffnet das Ziel in geteilter Ansicht
pref-clickLinkCmd = Teilungsrichtung
pref-split-horizontally =
    .label = Horizontal
pref-split-vertically =
    .label = Vertikal

pref-citationsPageSize = Zitationen pro Seite

pref-email = Kontakt-E-Mail
pref-s2ApiKey = Semantic-Scholar-API-Schlüssel (optional)
pref-cacheTTLHours = Gültigkeit des Netzwerk-Caches (Stunden)

pref-group-cnki = CNKI 知网研学 (nur für CNKI-Literaturlisten)
pref-cnki-username = Benutzername
pref-cnki-password = Passwort

pref-help = { $name } { $version }
    .title = { $time }

pref-navigation =
    .aria-label = Einstellungskategorien
pref-nav-list = Literaturverweise
pref-nav-review = KI-Prüfung
pref-nav-popup = Vorschaukarten
pref-nav-accounts = Konten
pref-types-hint = Verwenden Sie die Zotero-Typnamen, zum Beispiel: book, letter, note, thesis.
pref-reader-intro = Ein normaler Klick springt innerhalb des PDFs. Halten Sie beim Klicken Alt / Option gedrückt, um Ihre Leseposition zu behalten und das Ziel in geteilter Ansicht zu öffnen. Die Zitationsvorschau beim Zeigen bleibt die von Zotero.
pref-group-cache = Lokaler Cache
pref-cache-hint = Gilt für Netzwerkantworten in dieser Sitzung. 0 deaktiviert diesen Cache; gespeicherte Literaturlisten sind davon unabhängig.
pref-email-hint = Nur an Crossref gesendet, das mit einer Adresse schneller antwortet. Ohne Eintrag wird keine gesendet.
pref-key-hint = Optional. Ein Semantic-Scholar-Schlüssel kann das Anfragelimit erhöhen.
pref-cnki-hint = Nur für CNKI-Literaturlisten. Das Passwort liegt im Anmeldespeicher von Zotero, nicht in der Einstellungsdatei. Eine Änderung in einem der Felder meldet die gespeicherte Sitzung ab.

pref-openAlexApiKey = OpenAlex-API-Schlüssel (optional)
pref-openalex-hint = Ohne Schlüssel ist das Tageskontingent klein. Ein kostenloser Schlüssel erhöht es.

pref-review-title = Grenzen von PDF-Literaturverweisen mit KI prüfen
pref-review-intro = Wenn ein Literaturverweis in zwei zerfällt oder zwei Einträge verschmelzen, kann ein Online-Modell helfen, den Anfang der einzelnen Einträge zu erkennen. Standardmäßig trennt Refs die Literaturverweise auf Ihrem Gerät.
pref-review-provider = Prüfdienst
pref-review-off = Aus · nur lokale Auswertung
pref-review-codex = Codex CLI
pref-review-claude = Claude Code CLI
pref-review-openai = OpenAI API
pref-review-anthropic = Anthropic API
pref-review-compatible = OpenAI-kompatible API
pref-review-setup-off = Wenn die Einträge stimmen, lassen Sie die Prüfung ausgeschaltet. Zum Ausprobieren wählen Sie eine CLI, bei der Sie angemeldet sind, oder verwenden Sie Ihren eigenen API-Schlüssel.
pref-review-setup-codex = Führen Sie codex login in einem Terminal aus. Lassen Sie Modell und Pfad zunächst leer. Ein API-Schlüssel ist hier nicht nötig.
pref-review-setup-claude = Führen Sie claude auth login in einem Terminal aus. Lassen Sie Modell und Pfad zunächst leer. Ein API-Schlüssel ist hier nicht nötig.
pref-review-setup-openai = Geben Sie Ihre OpenAI-Modell-ID und den API-Schlüssel ein. Wählen Sie ein Modell, das die Responses API und strukturierte Ausgaben unterstützt.
pref-review-setup-anthropic = Geben Sie Ihre Anthropic-Modell-ID und den API-Schlüssel ein. Wählen Sie ein Modell, das die Messages API und strukturierte Ausgaben unterstützt.
pref-review-setup-compatible = Geben Sie eine Modell-ID und den vollständigen Endpunkt ein, um das Schlüsselfeld zu aktivieren. Der Dienst muss Chat Completions mit JSON Schema unterstützen.
pref-review-trigger = Wählen Sie nach der Wahl eines Dienstes einen Artikel mit PDF. Klicken Sie unter „Literatur“ neben dem Abschnittstitel auf „Neu einlesen“.
pref-review-outcome = „Grenzen der Literaturverweise werden geprüft…“ erscheint nur, wenn Refs eine unsichere Grenze prüfen lässt. Vergleichen Sie das Ergebnis mit dem PDF.
pref-review-model = Modell-ID
pref-review-model-cli = Optional. Leer lassen, um das Standardmodell der CLI zu verwenden.
pref-review-model-api = Erforderlich. Verwenden Sie die vom Anbieter angegebene ID. Prüfen Sie sie nach einem Dienstwechsel erneut.
pref-review-path = Programmdatei der CLI
pref-review-path-hint = Für automatische Erkennung leer lassen. Falls das fehlschlägt, geben Sie den vollständigen Pfad zur Programmdatei ein.
pref-review-endpoint = API-Endpunkt
pref-review-endpoint-hint = Zum Beispiel https://api.example.com/v1/chat/completions
pref-review-endpoint-error = Geben Sie eine vollständige HTTPS-URL ein, die auf /chat/completions endet. Entfernen Sie Zugangsdaten, Abfrageparameter und einen abschließenden Schrägstrich.
pref-review-key = API-Schlüssel
pref-review-key-hint = Wird je Dienst oder Endpunkt getrennt in der Zugangsdatenverwaltung von Zotero gespeichert. Leeren Sie das Feld und drücken Sie Tab, um den Schlüssel zu entfernen.
pref-review-key-error = Zotero konnte diese Änderung nicht speichern. Prüfen Sie den Schlüssel und versuchen Sie es erneut.
pref-review-hint = Die Prüfung sendet nur kodierte Positionen, Wortformen und Satzzeichen. PDF und Zitationstext bleiben auf Ihrem Gerät. Jede Aktualisierung kann bis zu zwei Anfragen auslösen, die Kontingent verbrauchen oder Kosten verursachen. Schlägt die Prüfung fehl, behält Refs die lokalen Ergebnisse.
pref-review-help = Fehlerbehebung und häufige Fragen
pref-review-how-question = Wie verwende ich es?
pref-review-start-question = Warum habe ich keine Prüfmeldung gesehen?
pref-review-start-answer = Automatisch geladene Listen überspringen die KI-Prüfung; nur „Neu einlesen“ startet sie. Auch dann braucht eine klar nummerierte Liste womöglich keine Prüfung.
pref-review-cli-question = Wie finde ich die Programmdatei?
pref-review-cli-answer = Führen Sie unter macOS oder Linux command -v codex oder command -v claude aus. Verwenden Sie unter Windows where.exe codex oder where.exe claude und wählen Sie die passende .exe-Datei.
pref-review-api-question = Was, wenn die Prüfung nicht abgeschlossen wird?
pref-review-api-answer = Prüfen Sie die Anmeldung der CLI. Prüfen Sie bei APIs Modell-ID, Schlüssel, Restkontingent und Unterstützung für JSON Schema. Ein kompatibler Endpunkt braucht den vollständigen Pfad, nicht nur /v1.
pref-review-stop-question = Wie schalte ich die Prüfung aus oder entferne einen Schlüssel?
pref-review-stop-answer = „Aus“ behält Ihre gespeicherten Schlüssel. Um einen zu entfernen, wählen Sie Dienst und Endpunkt, leeren Sie das Schlüsselfeld und drücken Sie Tab, bevor Sie ausschalten.

pref-test-model = Verbindung testen
pref-test-key = Schlüssel überprüfen
pref-test-cost = Tests verwenden ein künstliches Beispiel und können geringe Kosten verursachen. Bibliotheksinhalte werden nicht gesendet.
pref-snow =
    .label = Eine kleine Winterüberraschung (gemeinsam mit Zest)
