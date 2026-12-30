item-section-references-head-text =
    .label = Literaturverweise
item-section-references-sidenav-tooltip =
    .tooltiptext = Literaturverweise
item-section-citations-head-text =
    .label = Zitiert von
item-section-citations-sidenav-tooltip =
    .tooltiptext = Arbeiten, die diesen Eintrag zitieren
item-section-related-head-text =
    .label = Empfohlene Artikel
item-section-related-sidenav-tooltip =
    .tooltiptext = Empfohlene Artikel
item-section-graph-head-text =
    .label = Zitationsgraph
item-section-graph-sidenav-tooltip =
    .tooltiptext = Zitationsgraph dieses Eintrags

panel-count-suffix = Literaturverweise
panel-no-source = Keine Quelle für Literaturverweise verfügbar — öffnen Sie das PDF im Reader oder ergänzen Sie DOI / arXiv / PMID im Eintrag
panel-api-fail = Über Web-APIs wurden keine Literaturverweise gefunden
panel-copy-all-done = Alle Literaturverweise kopiert
panel-copy-all-tip = Doppelklick kopiert alle Literaturverweise
panel-refresh-tip = Klick: aktualisieren · Lange drücken: Cache umgehen und neu abrufen · Strg+Klick: ab der aktuellen Seite auslesen (Abschlussarbeiten)
panel-parsing = PDF wird ausgelesen…
panel-requesting = Literaturverweise werden abgerufen…
panel-copied = Kopiert
popup-source-local = Lokal (aus der Zitation ausgelesen)
panel-import-all = Alle importieren
panel-import-all-tip = Alle (oder gefilterte) Literaturverweise in die Bibliothek importieren und als zugehörige Einträge verknüpfen
panel-export-tip = Liste kopieren — Klick: reiner Text · Strg+Klick: Markdown · Umschalt+Klick: CSV
panel-export-done = Literaturverweise kopiert
panel-search-placeholder = Literaturverweise filtern…
panel-cached = im Cache
row-api-only-tip = Nur online gefunden — keinem im PDF gedruckten Eintrag zugeordnet

citations-count-suffix = Zitationen
citations-load-more = Mehr laden
citations-load = Zitierende Artikel laden

related-count-suffix = verwandte Artikel
related-refresh = Aktualisieren
related-search-placeholder = Verwandte Artikel filtern…
related-refresh-tip = Neue Empfehlungen abrufen
related-manual = In Zotero verknüpft
related-manual-tip = Eine bestehende manuelle Verknüpfung, keine algorithmische Empfehlung.
related-source-rank = { $source } #{ $rank }
related-ranking = Kombinierte Empfehlungen · { $sources }
related-ranking-tip = Kombiniert die Positionen aus den Quelllisten per Reciprocal Rank Fusion. Positionen und Reihenfolge sind weder Ähnlichkeitswahrscheinlichkeiten noch ein Maß für Evidenzqualität. Zitationszahlen fließen nicht ein.
related-loading-more = Weitere Quellen werden geladen · { $sources }
related-partial = Unvollständige Empfehlungen · { $sources }
related-no-identifier = Ergänzen Sie DOI, PMID oder arXiv-ID, um Online-Empfehlungen zu erhalten.

graph-loading = Zitationsgraph wird erstellt…
graph-unavailable = Zitationsgraph nicht verfügbar. Prüfen Sie DOI / PMID oder versuchen Sie es erneut.
graph-rebuild = Neu erstellen

menu-references =
    .label = Literaturverweise
menu-fetch-refs =
    .label = Literaturverweise abrufen und zwischenspeichern
menu-import-refs =
    .label = Alle Literaturverweise importieren
menu-copy-refs =
    .label = Literaturverweise kopieren

graph-legend-origin = dieser Artikel
graph-legend-reference = Literaturverweise
graph-legend-citation = zitierende Arbeiten
graph-legend-related = Empfehlungen von OpenAlex
graph-legend-hint = Gefüllte Knoten: in der Bibliothek · Pfeile: zitiert
graph-legend-edge-tip = Gefüllte Knoten: in Ihrer Bibliothek. Pfeile: zitierende Arbeit → zitierte Arbeit. Gestrichelte Linien: Empfehlungen von OpenAlex, keine bestätigten Zitationen. Dünne Linien: bibliografische Kopplung (gemeinsame Literaturverweise).

import-confirm = { $count } Literaturverweise in Ihre Bibliothek importieren und mit diesem Eintrag verknüpfen? Anhänge werden gemäß Ihren Zotero-Einstellungen heruntergeladen. Klicken Sie auf das Fortschrittsfenster, um abzubrechen.
import-cancel-hint = Zum Abbrechen hier klicken
import-stopping = Wird angehalten – die aktuelle Referenz wird noch abgeschlossen …
import-cancelled = Abgebrochen — { $ok } importiert, { $left } unverändert
import-finished = Importiert und verknüpft: { $ok }
import-failed = Nicht importiert: { $count }
import-failed-more = … und { $count } weitere

row-tip = Klick: kopieren · Halten: bearbeiten · Strg/⌘+Klick: in der Bibliothek anzeigen oder online öffnen · Zeigen: Details
row-tip-readonly = Klick: kopieren · Strg/⌘+Klick: in der Bibliothek anzeigen oder online öffnen · Zeigen: Details
row-import-tip = In die Bibliothek importieren und mit diesem Eintrag verknüpfen · Strg/⌘+Klick: Sammlung wählen
row-relate-tip = Vorhandenen Bibliothekseintrag verknüpfen · Strg/⌘+Klick: Sammlung wählen
row-unlink-tip = Verknüpfung entfernen (der Eintrag bleibt in Ihrer Bibliothek)
row-details = Details
row-details-tip = Details öffnen · Alt+Eingabe auf der Zitation · Escape zum Zurückkehren
retracted-badge = ZURÜCKGEZOGEN
retracted-tip = Von OpenAlex / PubMed als zurückgezogen markiert
retracted-import-confirm = Diese Arbeit ist als ZURÜCKGEZOGEN markiert. Trotzdem importieren?
citations-filter-placeholder = Zitierende Arbeiten filtern…
graph-menu-import = In die Bibliothek importieren und verknüpfen
graph-menu-locate = In Bibliothek anzeigen
graph-menu-open-doi = DOI öffnen
graph-menu-pubmed = In PubMed öffnen
graph-menu-scholar = In Google Scholar suchen
graph-menu-copy = Zitation kopieren
graph-menu-recenter = Graph auf diese Arbeit zentrieren
graph-back-home = zurück zu diesem Eintrag
graph-centered-on = Graph zentriert auf
popup-import = + Importieren

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = Zitationshäufigkeit ({ $source })
tag-refcount-tip = Anzahl der Literaturverweise ({ $source })
tag-download-tip = CNKI-Downloads
tag-oa-tip = Open Access ({ $status })
tag-oa-pdf-tip = Open-Access-Volltext als PDF
tag-scholar-tip = Diesen Titel in Google Scholar suchen
tag-pubmed-search-tip = Diesen Titel in PubMed suchen
popup-untitled = Literaturverweis

# source-badge tooltips
source-tip-pdf = Aus der Textebene des PDFs ausgelesen
source-tip-crossref = Crossref — Metadaten der offiziellen DOI-Registrierungsagentur
source-tip-semanticscholar = Semantic Scholar — KI-gestütztes Recherchewerkzeug des Allen Institute for AI
source-tip-openalex = OpenAlex — vollständig offener Katalog wissenschaftlicher Arbeiten
source-tip-pubmed = PubMed — biomedizinische Literatur der NLM
source-tip-unpaywall = Unpaywall — Open-Access-Status
source-tip-readpaper = ReadPaper — Plattform zum Lesen von Artikeln
source-tip-connectedpapers = Connected Papers — visuelle Erkundung wissenschaftlicher Artikel
source-tip-cnki = CNKI — China National Knowledge Infrastructure
source-tip-arxiv = arXiv — Open-Access-Archiv für Preprints
source-tip-zotero = Dieser Literaturverweis ist in Ihrer Zotero-Bibliothek

# progress-window headlines / lines
progress-refs = Literaturverweise
progress-refs-local = [Lokal] Literaturverweise
progress-refs-pending = [Ausstehend] Literaturverweise
progress-refs-done = [Fertig] Literaturverweise
progress-refs-fail = [Fehler] Literaturverweise
progress-searching-url = URL wird gesucht
progress-no-url = Keine URL gefunden
progress-importing = Literaturverweis wird importiert
progress-import-done = [Fertig] Import
progress-import-fail = [Fehler] Import
progress-unlinking = Verknüpfung wird entfernt
progress-unlinked = Entfernt
panel-requesting-source = Literaturverweise werden von { $source } abgerufen…
importer-search-doi = DOI wird gesucht
importer-importing = Import läuft
importer-create = Eintrag wird erstellt
parser-read-text = Text lesen
parser-analyze = Layout analysieren
parser-review = Grenzen der Literaturverweise werden geprüft…
parser-done = Fertig
graph-status-lookup = Arbeit wird in OpenAlex gesucht…
graph-status-refs = { $count } Literaturverweise werden geladen…
graph-status-citing = Zitierende Arbeiten werden geladen…
graph-status-related = Verwandte Arbeiten werden geladen…
graph-status-match = Abgleich mit Ihrer Bibliothek…
graph-status-edges = Kanten werden erstellt…
graph-status-ready = Graph bereit: { $nodes } Knoten, { $edges } Kanten

panel-clear-search = Filter löschen
panel-no-matches = Kein Artikel entspricht diesem Filter. Versuchen Sie weniger Suchwörter.
panel-loading = Literaturverweise werden geladen…
panel-ready = Aktualisieren Sie, um die Literaturverweise dieses Artikels zu laden.
panel-empty = Keine Literaturverweise gefunden. Öffnen Sie das PDF oder prüfen Sie DOI, PMID oder arXiv-ID des Eintrags und aktualisieren Sie dann.
panel-not-found = Keine Online-Quelle enthält die Literaturverweise dieses Eintrags. Prüfen Sie die Kennungen oder öffnen Sie das PDF und aktualisieren Sie.
panel-not-found-pdf = Weder im PDF noch online wurde ein Literaturverzeichnis gefunden.
panel-load-failed = Ergebnisse konnten nicht geladen werden. Versuchen Sie es erneut.
panel-retry = Erneut versuchen
panel-refresh = Aktualisieren
panel-check-boundaries = Unvollständige Ergebnisse. Prüfen Sie die Grenzen der Literaturverweise.
panel-review-failed = Prüfung nicht abgeschlossen. Die lokalen Ergebnisse wurden behalten.
panel-edits-preserved = Ihre bearbeitete Liste wurde behalten: Einige Zitationen ließen sich nach dem Aktualisieren nicht zuordnen
panel-actions = Mehr
panel-fetch-fresh = Erneut abrufen · Cache umgehen
panel-from-page = Ab der aktuellen PDF-Seite auslesen
panel-export-text = Liste als reinen Text kopieren
panel-export-markdown = Liste als Markdown kopieren
panel-export-csv = Liste als CSV kopieren
citations-empty = Diese Quelle hat keine zitierenden Artikel geliefert.
citations-ready = Mit der Schaltfläche unten rufen Sie Artikel ab, die diesen Eintrag zitieren.
panel-partial = Unvollständige Ergebnisse
panel-pdf-pending = Verfügbare Ergebnisse · PDF wird noch geladen
related-empty = Noch keine verwandten Artikel. Aktualisieren Sie, um Empfehlungen zu finden.
related-empty-result = Keine Empfehlungen von diesen Quellen.
related-partial-empty = Die antwortende Quelle hat keine Empfehlungen geliefert; andere Quellen sind nicht verfügbar.
popup-detail-label = Details zum Literaturverweis
popup-translate-failed = Übersetzung fehlgeschlagen
popup-publication-label = Publikation
popup-notes-label = Notizen
popup-abstract-label = Zusammenfassung
popup-citation-label = Originalzitation
popup-copy = Kopieren
popup-copy-tip = Vollständigen Text kopieren
popup-translate = Übersetzen
popup-translating = Wird übersetzt…
popup-original = Original
popup-sources-label = Quellen
graph-nodes = Knoten
popup-first-authors-label = Erstautorschaft
popup-corresponding-authors-label = Korrespondenzautorschaft
popup-link-pdf = Volltext
popup-fulltext-tip = Verfügbaren Volltext öffnen
popup-link-doi = Artikelseite
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-link-zotero = In Zotero anzeigen
popup-open-reader = Im Zotero-Reader öffnen
popup-cited-count = { $count }-mal zitiert
popup-reference-count = { $count } Literaturverweise
popup-first-listed-author-label = Zuerst genannt
popup-last-listed-author-label = Zuletzt genannt
popup-cofirst-authors-label = Geteilte Erstautorschaft
popup-cocorresponding-authors-label = Geteilte Korrespondenz
popup-abstract-source = Zusammenfassung von { $source }

popup-rank = Zeitschriftenmetriken
panel-help = Kurztipps
panel-help-close = Kurztipps schließen
panel-help-body = Klicken zum Kopieren · Halten zum Bearbeiten · Zeigen für Details
    { $key } + Klick zeigt den Eintrag in der Bibliothek oder öffnet ihn online
api-pending = Speichern steht aus
api-saved = Gespeichert
api-unsaved = Nicht gespeichert
api-unverified = Nicht überprüft
api-testing = Wird überprüft…
api-passed = Überprüft
api-invalid = Ungültiger Schlüssel oder Zugriff verweigert
api-limited = Anfrage- oder Kontingentlimit erreicht
api-configuration = Prüfen Sie Modell und Endpunkt
api-network = Verbindung fehlgeschlagen. Versuchen Sie es später erneut.
api-unexpected = Unerwartete Antwort. Prüfen Sie Einstellungen und Ausgabeformat.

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
