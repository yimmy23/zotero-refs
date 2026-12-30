item-section-references-head-text =
    .label = Références
item-section-references-sidenav-tooltip =
    .tooltiptext = Références
item-section-citations-head-text =
    .label = Cité par
item-section-citations-sidenav-tooltip =
    .tooltiptext = Travaux citant ce document
item-section-related-head-text =
    .label = Articles recommandés
item-section-related-sidenav-tooltip =
    .tooltiptext = Articles recommandés
item-section-graph-head-text =
    .label = Graphe de citations
item-section-graph-sidenav-tooltip =
    .tooltiptext = Graphe de citations de ce document

panel-count-suffix = références
panel-no-source = Aucune source de références disponible — ouvrez le PDF dans le lecteur ou ajoutez un DOI / arXiv / PMID au document
panel-api-fail = Aucune référence trouvée via les API web
panel-copy-all-done = Toutes les références ont été copiées
panel-copy-all-tip = Double-cliquer pour copier toutes les références
panel-refresh-tip = Clic : actualiser · Appui long : ignorer le cache et récupérer à nouveau · Ctrl+clic : analyser depuis la page actuelle (thèses)
panel-parsing = Analyse du PDF…
panel-requesting = Récupération des références…
panel-copied = Copié
popup-source-local = Local (extrait de la citation)
panel-import-all = Tout importer
panel-import-all-tip = Importer toutes les références (ou celles filtrées) dans la bibliothèque et les lier comme documents connexes
panel-export-tip = Copier la liste — clic : texte brut · Ctrl+clic : Markdown · Maj+clic : CSV
panel-export-done = Références copiées
panel-search-placeholder = Filtrer les références…
panel-cached = en cache
row-api-only-tip = Trouvé uniquement en ligne — sans correspondance avec une entrée imprimée dans le PDF

citations-count-suffix = citations
citations-load-more = Charger plus
citations-load = Charger les articles citants

related-count-suffix = articles connexes
related-refresh = Mettre à jour
related-search-placeholder = Filtrer les articles connexes…
related-refresh-tip = Récupérer de nouvelles recommandations
related-manual = Lié dans Zotero
related-manual-tip = Un lien manuel existant, pas une recommandation algorithmique.
related-source-rank = { $source } #{ $rank }
related-ranking = Recommandations combinées · { $sources }
related-ranking-tip = Combine les positions dans les listes des sources par fusion des rangs réciproques. Ces positions et l'ordre obtenu ne sont ni des probabilités de similarité ni une mesure de la qualité des preuves. Le nombre de citations n'intervient pas.
related-loading-more = Chargement d'autres sources · { $sources }
related-partial = Recommandations partielles · { $sources }
related-no-identifier = Ajoutez un DOI, un PMID ou un identifiant arXiv pour obtenir des recommandations en ligne.

graph-loading = Construction du graphe de citations…
graph-unavailable = Graphe de citations indisponible. Vérifiez le DOI / PMID ou réessayez.
graph-rebuild = Reconstruire

menu-references =
    .label = Références
menu-fetch-refs =
    .label = Récupérer et mettre en cache les références
menu-import-refs =
    .label = Importer toutes les références
menu-copy-refs =
    .label = Copier les références

graph-legend-origin = cet article
graph-legend-reference = références
graph-legend-citation = travaux citants
graph-legend-related = recommandations OpenAlex
graph-legend-hint = Nœuds pleins : dans la bibliothèque · Flèches : cite
graph-legend-edge-tip = Nœuds pleins : dans votre bibliothèque. Flèches : travail citant → travail cité. Tirets : recommandations OpenAlex, citations non confirmées. Lignes fines : couplage bibliographique (références communes).

import-confirm = Importer { $count } références dans votre bibliothèque et les lier à ce document ? Les fichiers joints sont téléchargés selon vos paramètres Zotero. Cliquez sur la fenêtre de progression pour interrompre.
import-cancel-hint = Cliquer ici pour arrêter
import-stopping = Arrêt en cours : fin du traitement de la référence actuelle…
import-cancelled = Arrêté — { $ok } importées, { $left } non traitées
import-finished = Importées et liées : { $ok }
import-failed = Échec de l'importation : { $count }
import-failed-more = … et { $count } de plus

row-tip = Clic : copier · Maintenir : modifier · Ctrl/⌘+clic : localiser dans la bibliothèque ou ouvrir en ligne · Survol : détails
row-tip-readonly = Clic : copier · Ctrl/⌘+clic : localiser dans la bibliothèque ou ouvrir en ligne · Survol : détails
row-import-tip = Importer dans la bibliothèque et lier à ce document · Ctrl/⌘+clic : choisir la collection
row-relate-tip = Lier le document existant de la bibliothèque · Ctrl/⌘+clic : choisir la collection
row-unlink-tip = Supprimer le lien (le document reste dans votre bibliothèque)
row-details = Détails
row-details-tip = Ouvrir les détails · Alt+Entrée depuis la citation · Échap pour revenir
retracted-badge = RÉTRACTÉ
retracted-tip = Signalé comme rétracté par OpenAlex / PubMed
retracted-import-confirm = Ce travail est signalé comme RÉTRACTÉ. L'importer quand même ?
citations-filter-placeholder = Filtrer les travaux citants…
graph-menu-import = Importer dans la bibliothèque et lier
graph-menu-locate = Montrer dans la bibliothèque
graph-menu-open-doi = Ouvrir le DOI
graph-menu-pubmed = Ouvrir dans PubMed
graph-menu-scholar = Rechercher sur Google Scholar
graph-menu-copy = Copier la citation
graph-menu-recenter = Recentrer le graphe sur ce travail
graph-back-home = retour à ce document
graph-centered-on = Graphe centré sur
popup-import = + Importer

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = Nombre de citations ({ $source })
tag-refcount-tip = Nombre de références ({ $source })
tag-download-tip = Nombre de téléchargements CNKI
tag-oa-tip = Libre accès ({ $status })
tag-oa-pdf-tip = Texte intégral PDF en libre accès
tag-scholar-tip = Rechercher ce titre sur Google Scholar
tag-pubmed-search-tip = Rechercher ce titre sur PubMed
popup-untitled = Référence

# source-badge tooltips
source-tip-pdf = Extrait de la couche texte du PDF
source-tip-crossref = Crossref — métadonnées de l'agence officielle d'enregistrement des DOI
source-tip-semanticscholar = Semantic Scholar — outil de recherche fondé sur l'IA de l'Allen Institute for AI
source-tip-openalex = OpenAlex — catalogue entièrement ouvert de travaux scientifiques
source-tip-pubmed = PubMed — littérature biomédicale de la NLM
source-tip-unpaywall = Unpaywall — statut de libre accès
source-tip-readpaper = ReadPaper — plateforme de lecture d'articles
source-tip-connectedpapers = Connected Papers — exploration visuelle d'articles scientifiques
source-tip-cnki = CNKI — infrastructure nationale chinoise du savoir
source-tip-arxiv = arXiv — archive de prépublications en libre accès
source-tip-zotero = Cette référence est dans votre bibliothèque Zotero

# progress-window headlines / lines
progress-refs = Références
progress-refs-local = [Local] Références
progress-refs-pending = [En attente] Références
progress-refs-done = [Terminé] Références
progress-refs-fail = [Échec] Références
progress-searching-url = Recherche de l'URL
progress-no-url = Aucune URL trouvée
progress-importing = Importation de la référence
progress-import-done = [Terminé] Importation
progress-import-fail = [Échec] Importation
progress-unlinking = Suppression du lien
progress-unlinked = Supprimé
panel-requesting-source = Récupération des références depuis { $source }…
importer-search-doi = Recherche du DOI
importer-importing = Importation
importer-create = Création du document
parser-read-text = Lecture du texte
parser-analyze = Analyse de la mise en page
parser-review = Vérification des limites des références…
parser-done = Terminé
graph-status-lookup = Recherche du travail dans OpenAlex…
graph-status-refs = Chargement de { $count } références…
graph-status-citing = Chargement des travaux citants…
graph-status-related = Chargement des travaux connexes…
graph-status-match = Comparaison avec votre bibliothèque…
graph-status-edges = Création des liens…
graph-status-ready = Graphe prêt : { $nodes } nœuds, { $edges } liens

panel-clear-search = Effacer le filtre
panel-no-matches = Aucun article ne correspond à ce filtre. Essayez avec moins de mots-clés.
panel-loading = Chargement des références…
panel-ready = Actualisez pour charger les références de cet article.
panel-empty = Aucune référence trouvée. Ouvrez le PDF ou vérifiez le DOI, le PMID ou l'identifiant arXiv du document, puis actualisez.
panel-not-found = Aucune source en ligne ne fournit les références de ce document. Vérifiez ses identifiants, ou ouvrez le PDF puis actualisez.
panel-not-found-pdf = Aucune liste de références trouvée dans le PDF ni en ligne.
panel-load-failed = Impossible de charger les résultats. Réessayez.
panel-retry = Réessayer
panel-refresh = Actualiser
panel-check-boundaries = Résultats partiels. Vérifiez les limites des références.
panel-review-failed = La vérification n'a pas abouti. Les résultats locaux sont conservés.
panel-edits-preserved = Votre liste modifiée est conservée : certaines citations n'ont pas pu être associées après l'actualisation
panel-actions = Plus
panel-fetch-fresh = Récupérer à nouveau · ignorer le cache
panel-from-page = Analyser depuis la page actuelle du PDF
panel-export-text = Copier la liste en texte brut
panel-export-markdown = Copier la liste en Markdown
panel-export-csv = Copier la liste en CSV
citations-empty = Cette source n'a renvoyé aucun article citant.
citations-ready = Utilisez le bouton ci-dessous pour récupérer les articles citant ce document.
panel-partial = Résultats partiels
panel-pdf-pending = Résultats disponibles · PDF en cours de chargement
related-empty = Aucun article connexe pour l'instant. Actualisez pour trouver des recommandations.
related-empty-result = Aucune recommandation de ces sources.
related-partial-empty = La source ayant répondu n'a renvoyé aucune recommandation ; les autres sources sont indisponibles.
popup-detail-label = Détails de la référence
popup-translate-failed = Échec de la traduction
popup-publication-label = Publication
popup-notes-label = Notes
popup-abstract-label = Résumé
popup-citation-label = Citation originale
popup-copy = Copier
popup-copy-tip = Copier le texte complet
popup-translate = Traduire
popup-translating = Traduction…
popup-original = Original
popup-sources-label = Sources
graph-nodes = nœuds
popup-first-authors-label = Premier auteur
popup-corresponding-authors-label = Auteur correspondant
popup-link-pdf = Texte intégral
popup-fulltext-tip = Ouvrir le texte intégral disponible
popup-link-doi = Page de l'article
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-link-zotero = Afficher dans Zotero
popup-open-reader = Ouvrir dans le lecteur Zotero
popup-cited-count = Cité { $count } fois
popup-reference-count = { $count } références
popup-first-listed-author-label = Premier cité
popup-last-listed-author-label = Dernier cité
popup-cofirst-authors-label = Co-premiers auteurs
popup-cocorresponding-authors-label = Co-correspondants
popup-abstract-source = Résumé fourni par { $source }

popup-rank = Indicateurs de la revue
panel-help = Conseils rapides
panel-help-close = Fermer les conseils rapides
panel-help-body = Cliquer pour copier · Maintenir pour modifier · Survoler pour les détails
    { $key } + clic pour localiser dans la bibliothèque ou ouvrir en ligne
api-pending = Enregistrement en attente
api-saved = Enregistré
api-unsaved = Non enregistré
api-unverified = Non vérifié
api-testing = Vérification…
api-passed = Vérifié
api-invalid = Clé non valide ou accès refusé
api-limited = Limite de requêtes ou de quota atteinte
api-configuration = Vérifiez le modèle et le point d'accès
api-network = Échec de la connexion. Réessayez plus tard.
api-unexpected = Réponse inattendue. Vérifiez les paramètres et le format de sortie.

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
