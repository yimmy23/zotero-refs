panel-api-fail = Über Web-APIs wurden keine Literaturverweise gefunden
panel-copy-all-done = Alle Literaturverweise kopiert
panel-parsing = PDF wird ausgelesen…
panel-requesting = Literaturverweise werden abgerufen…

related-manual = In Zotero verknüpft
related-source-rank = { $source } #{ $rank }

menu-references =
    .label = Literaturverweise
menu-fetch-refs =
    .label = Literaturverweise abrufen und zwischenspeichern
menu-import-refs =
    .label = Alle Literaturverweise importieren
menu-copy-refs =
    .label = Literaturverweise kopieren

import-confirm = { $count } Literaturverweise in Ihre Bibliothek importieren und mit diesem Eintrag verknüpfen? Anhänge werden gemäß Ihren Zotero-Einstellungen heruntergeladen. Klicken Sie auf das Fortschrittsfenster, um abzubrechen.
import-cancel-hint = Zum Abbrechen hier klicken
import-stopping = Wird angehalten – die aktuelle Referenz wird noch abgeschlossen …
import-cancelled = Abgebrochen — { $ok } importiert, { $left } unverändert
import-finished = Importiert und verknüpft: { $ok }
import-failed = Nicht importiert: { $count }
import-failed-more = … und { $count } weitere

retracted-badge = ZURÜCKGEZOGEN
retracted-tip = Von OpenAlex / PubMed als zurückgezogen markiert
retracted-import-confirm = Diese Arbeit ist als ZURÜCKGEZOGEN markiert. Trotzdem importieren?

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = Zitationshäufigkeit ({ $source })
tag-refcount-tip = Anzahl der Literaturverweise ({ $source })

# progress-window headlines / lines
progress-refs = Literaturverweise
progress-refs-done = [Fertig] Literaturverweise
panel-requesting-source = Literaturverweise werden von { $source } abgerufen…
importer-search-doi = DOI wird gesucht
importer-importing = Import läuft
importer-create = Eintrag wird erstellt
parser-read-text = Text lesen
parser-analyze = Layout analysieren
parser-review = Grenzen der Literaturverweise werden geprüft…
parser-done = Fertig

panel-partial = Unvollständige Ergebnisse
popup-detail-label = Details zum Literaturverweis
popup-abstract-label = Zusammenfassung
popup-citation-label = Originalzitation
popup-copy = Kopieren
popup-translate = Übersetzen
popup-original = Original
popup-corresponding-authors-label = Korrespondenzautorschaft
popup-link-pdf = Volltext
popup-link-doi = Artikelseite
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-last-listed-author-label = Zuletzt genannt
popup-cofirst-authors-label = Geteilte Erstautorschaft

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
row-cited = { $count }-mal zitiert
row-unnamed = Titel nicht erkannt, wie gedruckt angezeigt
row-online-only = Nur online gefunden, nicht im PDF: { $count }
row-working = Wird bearbeitet…
row-held = In Ihrer Bibliothek
row-link = Mit dieser Arbeit verknüpfen
row-copy = Literaturangabe kopieren
row-more = Weitere Aktionen
row-edit = Diese Literaturangabe korrigieren
row-edit-hint = Enter speichert, Esc bricht ab
row-mentions = In dieser Arbeit { $count }-mal erwähnt
row-within = Von { $count } Arbeiten in Ihrer Bibliothek zitiert
reading-unread = Ungelesen
reading-to-read = Zu lesen
reading-reading = Wird gelesen
reading-read = Gelesen
reading-not-reading = Wird nicht gelesen

# what can be done
do-add =
    { $count ->
        [1] Zur Bibliothek hinzufügen
       *[other] { $count } Arbeiten zur Bibliothek hinzufügen
    }
do-add-linked =
    { $count ->
        [1] Zur Bibliothek hinzufügen und verknüpfen
       *[other] { $count } Arbeiten hinzufügen und verknüpfen
    }
do-collection = Zur Sammlung hinzufügen
do-open-pdf = PDF öffnen
do-read-pdf = PDF auslesen
do-reveal = In der Bibliothek zeigen
do-unlink =
    { $count ->
        [1] Verknüpfung entfernen
       *[other] { $count } Verknüpfungen entfernen
    }
do-follow = Ihren Zitationen folgen
do-find-entry = Nr. { $number } im PDF zeigen
do-open-page = Webseite öffnen
do-copy =
    { $count ->
        [1] Literaturangabe kopieren
       *[other] { $count } Literaturangaben kopieren
    }
do-copy-words = Ausgewählten Text kopieren
do-correct = Diese Literaturangabe korrigieren…

# notices
search-clear = Suche leeren
notice-elsewhere = „{ $paper }“: { $text }
busy-adding = Wird zur Bibliothek hinzugefügt: { $done } / { $total }
busy-stopping = Wird nach dieser Arbeit angehalten
busy-undo = Wird rückgängig gemacht
busy-page = Webseite wird gesucht
stop = Anhalten
undo = Rückgängig
retry = Erneut versuchen
search-scholar = In Google Scholar suchen
done-added =
    { $count ->
        [1] { $name } hinzugefügt
       *[other] { $count } Arbeiten hinzugefügt
    }
done-added-linked =
    { $count ->
        [1] { $name } hinzugefügt und verknüpft
       *[other] { $count } Arbeiten hinzugefügt und verknüpft
    }
done-linked =
    { $count ->
        [1] { $name } verknüpft
       *[other] { $count } Arbeiten verknüpft
    }
done-unlinked =
    { $count ->
        [1] Verknüpfung mit { $name } entfernt
       *[other] { $count } Verknüpfungen entfernt
    }
done-partly = { $added } hinzugefügt, { $failed } fehlgeschlagen
done-stopped = Angehalten: { $added } hinzugefügt, { $left } übrig
show-failed = Diese { $count } zeigen
failed-add =
    { $count ->
        [1] { $name } konnte nicht hinzugefügt werden
       *[other] Keine der { $count } Arbeiten konnte hinzugefügt werden
    }
failed-page = Keine Webseite zu { $name } gefunden
failed-action = Das hat nicht geklappt. Bitte versuchen Sie es erneut.
failed-because = { $text }: { $reason }
failed-verification = CNKI verlangt eine Verifizierung. Versuchen Sie es in einigen Minuten noch einmal.

# asked before many papers are added at once
confirm-add-title = { $count } Arbeiten zu Ihrer Bibliothek hinzufügen?
confirm-add-yes = { $count } Arbeiten hinzufügen
confirm-add =
    { $collections ->
        [0] Sie werden in keiner Sammlung abgelegt.
        [1] Sie kommen in „{ $collection }“.
       *[other] Sie kommen in { $collections } Sammlungen.
    }
confirm-add-linked =
    { $collections ->
        [0] Sie werden mit dieser Arbeit verknüpft.
        [1] Sie kommen in „{ $collection }“ und werden mit dieser Arbeit verknüpft.
       *[other] Sie kommen in die { $collections } Sammlungen dieser Arbeit und werden mit ihr verknüpft.
    }
confirm-add-files = PDFs werden gemäß Ihren Zotero-Einstellungen heruntergeladen. Sie können jederzeit anhalten; was hinzugefügt wurde, bleibt.
confirm-add-retracted = Davon zurückgezogen: { $count }.

# the section “Citation Trail” in the side pane
item-section-trail-head-text =
    .label = Zitationsspur
item-section-trail-sidenav-tooltip =
    .tooltiptext = Zitationsspur
section-refresh =
    .tooltiptext = Neu einlesen
section-more =
    .tooltiptext = Mehr
trail = Zitationsspur
tab-references = Literatur
tab-citations = Zitiert von
tab-related = Empfohlen
search = Suchen
sort = Sortieren und filtern
close = Schließen
settings = Einstellungen…
compact = Kompakte Liste
loose = Korrekturen ohne Eintrag ({ $count })
loose-use =
    { $number ->
        [0] Für den ausgewählten Eintrag verwenden
       *[other] Für Eintrag { $number } verwenden
    }
loose-delete = Diese Korrektur löschen
how-to = Bedienung
how-to-text = Klick zeigt Details, Doppelklick öffnet, Rechtsklick bietet alles Weitere. Mit der Tastatur: Leertaste für Details, Enter zum Öffnen, / zum Suchen.

# sort and filter
order-printed = Wie gedruckt
order-usual = Übliche Reihenfolge
order-mentioned = Hier am häufigsten erwähnte zuerst
order-cited = Meistzitierte zuerst
order-newest = Neueste zuerst
only-absent = Nur Arbeiten, die nicht in der Bibliothek sind
only-held = Nur Arbeiten in der Bibliothek
only-reviews = Nur Übersichtsarbeiten
clear-filter = Filter löschen
search-list = In diesen { $count } suchen
search-citations = In allen { $count } suchen
search-papers = Titel und Zusammenfassungen durchsuchen

# what can be done with a whole list
do-add-all =
    { $count ->
        [0] Alle zur Bibliothek hinzufügen
       *[other] Alle zur Bibliothek hinzufügen ({ $count })…
    }
do-copy-list = Ganze Liste kopieren
do-copy-shown = Die { $count } angezeigten kopieren
copy-text = Nur Text
copy-markdown = Markdown
copy-csv = CSV
done-copied =
    { $count ->
        [one] 1 Literaturangabe kopiert
       *[other] { $count } Literaturangaben kopiert
    }
do-reread-references = PDF und Web erneut auslesen
do-reread-citations = Zitierende Arbeiten erneut suchen
do-reread-related = Empfehlungen erneut abrufen
do-read-page = Ab der aktuellen PDF-Seite rückwärts lesen

# the line below a list
foot-shown = { $shown } von { $total } angezeigt
show-all = Alle zeigen
foot-seen = { $seen } angezeigt
foot-seen-of = { $seen } von { $total } angezeigt
foot-all = { $seen } insgesamt
foot-seen-some =
    { $total ->
        [0] { $shown } der { $seen } bisher gesehenen
       *[other] { $shown } der ersten { $seen }, { $total } insgesamt
    }
show-more = { $count } weitere zeigen
show-more-unknown = Mehr zeigen
busy-more = Wird geladen…
foot-no-id = Mit einer DOI gibt es auch Empfehlungen
foot-silent = Keine Antwort von { $source }
related-own = In Zotero verknüpft
cited-own = In Ihrer Bibliothek ({ $count })
cited-online = Online gefunden
related-tip = Was beide Quellen empfehlen, steht oben. Die Reihenfolge sagt nichts über Ähnlichkeit oder Qualität aus.

# what is going on and what went wrong
busy-pdf = Das PDF wird ausgelesen; dies ist der Stand aus dem Web
busy-references = Literaturverweise werden gelesen
busy-citations = Zitierende Arbeiten werden gesucht
busy-related = Empfehlungen werden abgerufen
failed-references = Einige Onlinequellen haben nicht geantwortet. Dies ist der bisherige Stand.
failed-citations = Keine Verbindung. Der Rest fehlt noch.
failed-related = Die Quellen der Empfehlungen haben nicht geantwortet
note-partial = Diese Liste ist noch nicht vollständig
note-unsure = Einige Einträge sind vielleicht falsch getrennt. Bitte vergleichen Sie sie mit dem PDF.
note-unreviewed = Die KI-Prüfung wurde nicht abgeschlossen. Dies sind die auf diesem Computer gelesenen Einträge.
note-loose =
    { $count ->
        [1] Eine Ihrer Korrekturen passt zu keinem Eintrag dieser Liste. Sie finden sie unter „Mehr“.
       *[other] { $count } Ihrer Korrekturen passen zu keinem Eintrag dieser Liste. Sie finden sie unter „Mehr“.
    }
note-unsaved = Ihre Korrektur wurde nicht gespeichert. Die Datei { $file } ist nicht beschreibbar oder stammt aus einer neueren Version von Refs.

# when there is nothing to show
read-now = Jetzt lesen
fill-in-doi = DOI eintragen
blank-unmatched = Keine passenden Arbeiten
blank-unmatched-words = Keine dieser { $count } passt zu „{ $words }“.
blank-unmatched-citations = Keine Arbeit, die diese zitiert, passt zu „{ $words }“.
blank-only-held = Keine dieser { $count } ist bisher in Ihrer Bibliothek.
blank-only-absent = Alle diese { $count } sind in Ihrer Bibliothek.
blank-only-reviews = Unter den zitierenden Arbeiten wurde keine Übersichtsarbeit gefunden.
blank-references = Literaturverweise noch nicht gelesen
blank-references-hint = Zuerst wird das PDF gelesen, dann werden die Onlinequellen gefragt.
blank-offline = Onlinequellen nicht erreichbar
blank-offline-hint = Prüfen Sie Ihre Verbindung und versuchen Sie es erneut.
blank-nowhere = Keine Literaturverweise gefunden
blank-nowhere-hint = Weder das PDF noch das Web enthält sie. Hat jedes Kapitel eine eigene Liste, gehen Sie zuerst zur letzten Seite einer davon.
blank-not-online = Keine Onlinequelle kennt die Literaturverweise
blank-open-pdf = Öffnen Sie das PDF, dann werden sie aus der Arbeit gelesen.
blank-read-pdf = Sie lassen sich aus dem PDF lesen. Öffnen ist nicht nötig.
blank-add-pdf = Hängen Sie das PDF an, dann lassen sie sich aus der Arbeit lesen.
blank-no-id-references = Die Literaturverweise lassen sich noch nicht nachschlagen
blank-no-id-or-pdf = Tragen Sie eine DOI, PMID oder arXiv-ID ein oder hängen Sie das PDF an.
blank-no-id = Tragen Sie zum Nachschlagen eine DOI, PMID oder arXiv-ID ein.
blank-no-id-citations = Ohne DOI sind zitierende Arbeiten nicht zu finden
blank-no-id-related = Ohne DOI gibt es keine Empfehlungen
blank-citations = Zitierende Arbeiten noch nicht gesucht
blank-citations-hint = Zuerst wird OpenAlex gefragt, dann Semantic Scholar, falls es keine Antwort hat.
blank-offline-citations = Keine Verbindung, zitierende Arbeiten sind daher unbekannt
blank-uncited = Keine zitierenden Arbeiten gefunden
blank-uncited-hint = Nach dem Stand von { $source }.
blank-related = Noch keine Empfehlungen
blank-related-hint = Sie kommen von OpenAlex und Semantic Scholar.
blank-offline-related = Keine Verbindung, daher keine Empfehlungen
blank-unrelated = Nichts empfohlen

# details of a paper
card-authors = { $names } et al.
card-mentions = { $count }× im Text
card-within = { $count } in Bibliothek
card-first = Erstautor
card-corresponding = Korr.
card-last = Letztautor
card-translate-title = Titel übersetzen
card-translating-title = Titel wird übersetzt…
card-translated-by = Übersetzt von { $source }
card-translate-tip = { $key } + Klick übersetzt den Titel und blendet die Übersetzung aus oder ein
card-unfold =
    { $count ->
        [one] Alles zeigen, noch { $count } Zeile
       *[other] Alles zeigen, noch { $count } Zeilen
    }
card-fold = Weniger zeigen
translate-microsoft = Microsoft Translator
translate-waiting = Warten auf { $source }, { $seconds } s
translate-thinking = { $source } bereitet die Übersetzung vor, { $seconds } s
translate-receiving = { $source } übersetzt: bisher { $count } Zeichen, { $seconds } s
translate-slow = { $source } hat noch nichts geschickt, bisher { $seconds } s
translate-stalled = { $source } schickt seit { $seconds } s nichts Neues, bisher { $count } Zeichen
translate-swapped = Der erste Übersetzungsdienst lieferte nichts, daher wurde { $source } gefragt.
translate-same = Der Text ist bereits in dieser Sprache.
translate-stopped = Übersetzung angehalten.
translate-busy = Der Übersetzungsdienst ist ausgelastet. Versuchen Sie es später noch einmal.
translate-failed = Nicht übersetzt. Prüfen Sie die Verbindung oder wählen Sie einen anderen Dienst.
translate-stop = Anhalten
translate-switch = Microsoft Translator verwenden
translate-again = Neu übersetzen
translate-with = Mit { $source } übersetzen
card-notes =
    { $count ->
        [one] 1 Anmerkung
       *[other] { $count } Anmerkungen
    }
card-asking = Zusammenfassung wird gesucht…
card-from = Aus { $source }
card-link = Verknüpfen
trail-back = Zurück zur vorigen Arbeit
trail-empty = Noch keine Arbeit gewählt
trail-empty-hint = Wählen Sie eine Arbeit in Ihrer Bibliothek, um zu sehen, worauf sie aufbaut und wer sie zitiert.
trail-held = In Ihrer Bibliothek
trail-absent = Nicht in Ihrer Bibliothek
trail-view = Ansicht
trail-stars = Sternkarte
trail-arcs = Bögen
trail-axis = Zitationen
trail-size-links = Je größer der Punkt, desto öfter wird die Arbeit hier zitiert
trail-size-mentions = Je größer der Punkt, desto öfter wird die Arbeit im Text erwähnt
trail-arc = Jeder Bogen ist eine Zitation
trail-linked = hier { $count }-mal zitiert
trail-uncounted = Zitationszahl unbekannt
trail-ask-links = Zitationen zwischen diesen Arbeiten abrufen
trail-drag = Ziehen, um nur einige Jahre zu sehen
trail-years = Nur { $years } · Alle Jahre zeigen
trail-undated =
    { $count ->
        [one] Eine Arbeit hat kein Jahr und steht nur in der Tabelle
       *[other] { $count } Arbeiten haben kein Jahr und stehen nur in der Tabelle
    }
trail-citers =
    { $count ->
        [0] Keine andere Arbeit in Ihrer Bibliothek zitiert sie
        [one] Eine Arbeit in Ihrer Bibliothek zitiert sie
       *[other] { $count } Arbeiten in Ihrer Bibliothek zitieren sie
    }
trail-read =
    { $count ->
        [one] 1 Liste gelesen
       *[other] { $count } Listen gelesen
    }
section-trail =
    .tooltiptext = Zitationsspur
blank-years = Keine dieser { $count } stammt aus den gewählten Jahren.
snow-wish = Frohes neues Jahr
snow-hint = Bitte anstupsen
snow-off = Winterüberraschung ausblenden
