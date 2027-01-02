panel-api-fail = Aucune référence trouvée via les API web
panel-copy-all-done = Toutes les références ont été copiées
panel-parsing = Analyse du PDF…
panel-requesting = Récupération des références…

related-manual = Lié dans Zotero
related-source-rank = { $source } #{ $rank }

menu-references =
    .label = Références
menu-fetch-refs =
    .label = Récupérer et mettre en cache les références
menu-import-refs =
    .label = Importer toutes les références
menu-copy-refs =
    .label = Copier les références

import-confirm = Importer { $count } références dans votre bibliothèque et les lier à ce document ? Les fichiers joints sont téléchargés selon vos paramètres Zotero. Cliquez sur la fenêtre de progression pour interrompre.
import-cancel-hint = Cliquer ici pour arrêter
import-stopping = Arrêt en cours : fin du traitement de la référence actuelle…
import-cancelled = Arrêté — { $ok } importées, { $left } non traitées
import-finished = Importées et liées : { $ok }
import-failed = Échec de l'importation : { $count }
import-failed-more = … et { $count } de plus

retracted-badge = RÉTRACTÉ
retracted-tip = Signalé comme rétracté par OpenAlex / PubMed
retracted-import-confirm = Ce travail est signalé comme RÉTRACTÉ. L'importer quand même ?

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = Nombre de citations ({ $source })
tag-refcount-tip = Nombre de références ({ $source })

# progress-window headlines / lines
progress-refs = Références
progress-refs-done = [Terminé] Références
panel-requesting-source = Récupération des références depuis { $source }…
importer-search-doi = Recherche du DOI
importer-importing = Importation
importer-create = Création du document
parser-read-text = Lecture du texte
parser-analyze = Analyse de la mise en page
parser-review = Vérification des limites des références…
parser-done = Terminé

panel-partial = Résultats partiels
popup-detail-label = Détails de la référence
popup-abstract-label = Résumé
popup-citation-label = Citation originale
popup-copy = Copier
popup-translate = Traduire
popup-original = Original
popup-corresponding-authors-label = Auteur correspondant
popup-link-pdf = Texte intégral
popup-link-doi = Page de l'article
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-last-listed-author-label = Dernier cité
popup-cofirst-authors-label = Co-premiers auteurs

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
row-cited = Cité { $count } fois
row-unnamed = Titre non reconnu, affiché tel qu'imprimé
row-online-only = Trouvées en ligne seulement, pas dans le PDF : { $count }
row-working = En cours…
row-held = Dans votre bibliothèque
row-link = Lier à cet article
row-copy = Copier la citation
row-more = Autres actions
row-edit = Corriger cette citation
row-edit-hint = Entrée pour enregistrer, Échap pour annuler
row-mentions = Mentionné { $count } fois dans cet article
row-within = Cité par { $count } articles de votre bibliothèque
reading-unread = Non lu
reading-to-read = À lire
reading-reading = En cours de lecture
reading-read = Lu
reading-not-reading = Ne sera pas lu

# what can be done
do-add =
    { $count ->
        [1] Ajouter à la bibliothèque
       *[other] Ajouter { $count } articles à la bibliothèque
    }
do-add-linked =
    { $count ->
        [1] Ajouter à la bibliothèque et lier
       *[other] Ajouter { $count } articles et les lier
    }
do-collection = Ajouter à une collection
do-open-pdf = Ouvrir le PDF
do-read-pdf = Lire le PDF
do-reveal = Afficher dans la bibliothèque
do-unlink =
    { $count ->
        [1] Supprimer le lien
       *[other] Supprimer { $count } liens
    }
do-follow = Suivre ses citations
do-find-entry = Afficher le n° { $number } dans le PDF
do-open-page = Ouvrir la page web
do-copy =
    { $count ->
        [1] Copier la citation
       *[other] Copier { $count } citations
    }
do-copy-words = Copier le texte sélectionné
do-correct = Corriger cette citation…

# notices
search-clear = Effacer la recherche
notice-elsewhere = « { $paper } » : { $text }
busy-adding = Ajout à la bibliothèque : { $done } / { $total }
busy-stopping = Arrêt après cet article
busy-undo = Annulation
busy-page = Recherche de sa page web
stop = Arrêter
undo = Annuler
retry = Réessayer
search-scholar = Chercher dans Google Scholar
done-added =
    { $count ->
        [1] { $name } ajouté
       *[other] { $count } articles ajoutés
    }
done-added-linked =
    { $count ->
        [1] { $name } ajouté et lié
       *[other] { $count } articles ajoutés et liés
    }
done-linked =
    { $count ->
        [1] { $name } lié
       *[other] { $count } articles liés
    }
done-unlinked =
    { $count ->
        [1] Lien avec { $name } supprimé
       *[other] { $count } liens supprimés
    }
done-partly = { $added } ajoutés, { $failed } en échec
done-stopped = Arrêté : { $added } ajoutés, { $left } restants
show-failed = Afficher ces { $count }
failed-add =
    { $count ->
        [1] Impossible d'ajouter { $name }
       *[other] Aucun des { $count } articles n'a pu être ajouté
    }
failed-page = Aucune page web trouvée pour { $name }
failed-action = L'opération a échoué. Veuillez réessayer.
failed-because = { $text } : { $reason }
failed-verification = CNKI demande une vérification. Réessayez dans quelques minutes.

# asked before many papers are added at once
confirm-add-title = Ajouter { $count } articles à votre bibliothèque ?
confirm-add-yes = Ajouter { $count } articles
confirm-add =
    { $collections ->
        [0] Ils ne sont classés dans aucune collection.
        [1] Ils vont dans « { $collection } ».
       *[other] Ils vont dans { $collections } collections.
    }
confirm-add-linked =
    { $collections ->
        [0] Ils sont liés à cet article.
        [1] Ils vont dans « { $collection } » et sont liés à cet article.
       *[other] Ils vont dans les { $collections } collections de cet article et lui sont liés.
    }
confirm-add-files = Les PDF sont téléchargés selon vos paramètres Zotero. Vous pouvez arrêter à tout moment ; ce qui a été ajouté est conservé.
confirm-add-retracted = Dont rétractés : { $count }.

# the section “Citation Trail” in the side pane
item-section-trail-head-text =
    .label = Fil des citations
item-section-trail-sidenav-tooltip =
    .tooltiptext = Fil des citations
section-refresh =
    .tooltiptext = Relire
section-more =
    .tooltiptext = Plus
trail = Fil des citations
tab-references = Références
tab-citations = Cité par
tab-related = Recommandés
search = Rechercher
sort = Trier et filtrer
close = Fermer
settings = Paramètres…
compact = Liste compacte
loose = Corrections sans entrée ({ $count })
loose-use =
    { $number ->
        [0] Appliquer à l'entrée sélectionnée
       *[other] Appliquer à l'entrée { $number }
    }
loose-delete = Supprimer cette correction
how-to = Mode d'emploi
how-to-text = Cliquez pour les détails, double-cliquez pour ouvrir, clic droit pour tout le reste. Au clavier : Espace pour les détails, Entrée pour ouvrir, / pour rechercher.

# sort and filter
order-printed = Comme imprimé
order-usual = Ordre habituel
order-mentioned = Les plus mentionnés ici d'abord
order-cited = Les plus cités d'abord
order-newest = Les plus récents d'abord
only-absent = Seulement les articles absents de la bibliothèque
only-held = Seulement les articles de la bibliothèque
only-reviews = Seulement les revues de littérature
clear-filter = Effacer le filtre
search-list = Rechercher parmi ces { $count }
search-citations = Rechercher parmi les { $count }
search-papers = Rechercher dans les titres et résumés

# what can be done with a whole list
do-add-all =
    { $count ->
        [0] Tout ajouter à la bibliothèque
       *[other] Tout ajouter à la bibliothèque ({ $count })…
    }
do-copy-list = Copier toute la liste
do-copy-shown = Copier les { $count } affichées
copy-text = Texte brut
copy-markdown = Markdown
copy-csv = CSV
done-copied =
    { $count ->
        [one] { $count } citation copiée
       *[other] { $count } citations copiées
    }
do-reread-references = Relire le PDF et le web
do-reread-citations = Rechercher à nouveau les articles citants
do-reread-related = Redemander des recommandations
do-read-page = Lire en remontant depuis la page actuelle du PDF

# the line below a list
foot-shown = { $shown } sur { $total } affichés
show-all = Tout afficher
foot-seen = { $seen } affichés
foot-seen-of = { $seen } sur { $total } affichés
foot-all = { $seen } en tout
foot-seen-some =
    { $total ->
        [0] { $shown } sur les { $seen } déjà vus
       *[other] { $shown } sur les { $seen } premiers, { $total } en tout
    }
show-more = Afficher { $count } de plus
show-more-unknown = En afficher plus
busy-more = Chargement…
foot-no-id = Ajoutez un DOI pour obtenir aussi des recommandations
foot-silent = Pas de réponse de { $source }
related-own = Liés dans Zotero
cited-own = Dans votre bibliothèque ({ $count })
cited-online = Trouvés en ligne
related-tip = Ce que les deux sources recommandent vient en premier. L'ordre ne dit rien de la similarité ni de la qualité d'un article.

# what is going on and what went wrong
busy-pdf = Lecture du PDF ; voici ce que le web propose
busy-references = Lecture des références
busy-citations = Recherche des articles qui le citent
busy-related = Récupération des recommandations
failed-references = Certaines sources en ligne n'ont pas répondu. Voici ce qui est connu jusqu'ici.
failed-citations = Pas de connexion. Le reste manque encore.
failed-related = Les sources de recommandations n'ont pas répondu
note-partial = Cette liste n'est pas encore complète
note-unsure = Certaines entrées sont peut-être mal découpées. Veuillez les comparer au PDF.
note-unreviewed = La vérification par IA n'a pas abouti. Voici les entrées lues sur cet ordinateur.
note-loose =
    { $count ->
        [1] Une de vos corrections ne correspond à aucune entrée de cette liste. Elle se trouve sous « Plus ».
       *[other] { $count } de vos corrections ne correspondent à aucune entrée de cette liste. Elles se trouvent sous « Plus ».
    }
note-unsaved = Votre correction n’a pas été enregistrée. Le fichier { $file } est inaccessible ou provient d’une version plus récente de Refs.

# when there is nothing to show
read-now = Lire maintenant
fill-in-doi = Saisir le DOI
blank-unmatched = Aucun article correspondant
blank-unmatched-words = Aucune de ces { $count } ne correspond à « { $words } ».
blank-unmatched-citations = Aucun article citant celui-ci ne correspond à « { $words } ».
blank-only-held = Aucun de ces { $count } n'est encore dans votre bibliothèque.
blank-only-absent = Ces { $count } sont tous dans votre bibliothèque.
blank-only-reviews = Aucune revue de littérature trouvée parmi les articles qui citent celui-ci.
blank-references = Références pas encore lues
blank-references-hint = Le PDF est lu d'abord, puis les sources en ligne sont interrogées.
blank-offline = Sources en ligne injoignables
blank-offline-hint = Vérifiez votre connexion et réessayez.
blank-nowhere = Aucune référence trouvée
blank-nowhere-hint = Ni le PDF ni le web ne les ont. Si chaque chapitre a sa propre liste, allez d'abord à la dernière page de l'une d'elles.
blank-not-online = Aucune source en ligne n'a ses références
blank-open-pdf = Ouvrez le PDF et elles seront lues dans l'article.
blank-read-pdf = Elles peuvent être lues dans le PDF, sans l'ouvrir.
blank-add-pdf = Joignez le PDF pour qu'elles soient lues dans l'article.
blank-no-id-references = Ses références ne peuvent pas encore être recherchées
blank-no-id-or-pdf = Ajoutez un DOI, un PMID ou un identifiant arXiv, ou joignez le PDF.
blank-no-id = Ajoutez un DOI, un PMID ou un identifiant arXiv pour la recherche.
blank-no-id-citations = Sans DOI, les articles citants sont introuvables
blank-no-id-related = Sans DOI, rien ne peut être recommandé
blank-citations = Articles citants pas encore recherchés
blank-citations-hint = OpenAlex est interrogé d'abord, puis Semantic Scholar s'il n'a pas de réponse.
blank-offline-citations = Pas de connexion, les articles citants restent inconnus
blank-uncited = Aucun article citant trouvé
blank-uncited-hint = D'après { $source }.
blank-related = Pas encore de recommandations
blank-related-hint = Elles proviennent d'OpenAlex et de Semantic Scholar.
blank-offline-related = Pas de connexion, donc pas de recommandations
blank-unrelated = Rien n'est recommandé

# details of a paper
card-authors = { $names } et al.
card-mentions = { $count }× dans le texte
card-within = { $count } en bibliothèque
card-first = 1er
card-corresponding = Corr.
card-last = Dernier
card-translate-title = Traduire le titre
card-translating-title = Traduction du titre…
card-translated-by = Traduit par { $source }
card-translate-tip = { $key } + clic traduit le titre, puis masque ou affiche la traduction
card-unfold =
    { $count ->
        [one] Tout afficher, encore { $count } ligne
       *[other] Tout afficher, encore { $count } lignes
    }
card-fold = Afficher moins
translate-microsoft = Microsoft Translator
translate-waiting = En attente de { $source }, { $seconds } s
translate-thinking = { $source } prépare la traduction, { $seconds } s
translate-receiving = { $source } traduit : { $count } caractères, { $seconds } s
translate-slow = { $source } n'a encore rien envoyé, { $seconds } s
translate-stalled = { $source } n'a rien envoyé de nouveau depuis { $seconds } s, caractères reçus : { $count }
translate-swapped = Le premier service n'a rien traduit, { $source } a donc été utilisé.
translate-same = Le texte est déjà dans cette langue.
translate-stopped = Traduction arrêtée.
translate-busy = Le service de traduction est occupé. Réessayez plus tard.
translate-failed = Non traduit. Vérifiez la connexion ou choisissez un autre service.
translate-stop = Arrêter
translate-switch = Utiliser Microsoft Translator
translate-again = Retraduire
translate-with = Traduire avec { $source }
card-notes =
    { $count ->
        [one] { $count } annotation
       *[other] { $count } annotations
    }
card-asking = Recherche du résumé…
card-from = De { $source }
card-link = Lier
trail-back = Revenir à l'article précédent
trail-empty = Aucun article pour l'instant
trail-empty-hint = Sélectionnez un article de votre bibliothèque pour voir sur quoi il s'appuie et qui le cite.
trail-held = Dans votre bibliothèque
trail-absent = Absent de votre bibliothèque
trail-view = Vue
trail-stars = Carte du ciel
trail-arcs = Arcs
trail-axis = Citations
trail-size-links = Plus le point est grand, plus l'article est cité par ceux du graphique
trail-size-mentions = Plus le point est grand, plus l'article est mentionné dans le texte
trail-arc = Chaque arc est une citation
trail-linked = cité par { $count } dans le graphique
trail-uncounted = nombre de citations inconnu
trail-ask-links = Rechercher les citations entre ces articles
trail-drag = Faites glisser pour ne voir que certaines années
trail-years = Seulement { $years } · Afficher toutes les années
trail-undated =
    { $count ->
        [one] { $count } article n'a pas d'année et n'est que dans le tableau
       *[other] { $count } articles n'ont pas d'année et ne sont que dans le tableau
    }
trail-citers =
    { $count ->
        [0] Aucun autre article de votre bibliothèque ne le cite
        [one] { $count } article de votre bibliothèque le cite
       *[other] { $count } articles de votre bibliothèque le citent
    }
trail-read =
    { $count ->
        [one] { $count } liste lue
       *[other] { $count } listes lues
    }
section-trail =
    .tooltiptext = Fil des citations
blank-years = Aucun de ces { $count } ne date des années choisies.
snow-wish = Bonne année
snow-hint = Tapotez-moi
snow-off = Ranger la surprise d’hiver
