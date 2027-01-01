pref-title = Paramètres de Refs

pref-group-refresh = Liste des références
pref-autoRefresh =
    .label = Récupérer automatiquement les références à l'affichage d'un document
pref-notAutoRefreshItemTypes = Ignorer ces types de documents
pref-preLoadingPageNum = Dernières pages du PDF à précharger
pref-savePDFReferences =
    .label = Mettre en cache les références extraites du PDF
pref-saveAPIReferences =
    .label = Mettre en cache les références issues des API web

pref-group-popup = Fiche au survol
pref-showPopup =
    .label = Afficher une fiche flottante au survol d'une référence
pref-popupDelay = Délai d'affichage (ms)
pref-popupRemoveDelay = Délai de masquage (ms)
pref-ctrlClickTranslate =
    .label = Ctrl / Cmd+clic sur le titre/résumé pour traduire (nécessite l'extension Translate for Zotero)

pref-group-reader = Liens du lecteur PDF
pref-clickLink =
    .label = Alt / Option+clic sur une citation ou un lien interne pour l'ouvrir en vue partagée
pref-clickLinkCmd = Sens du partage
pref-split-horizontally =
    .label = Horizontal
pref-split-vertically =
    .label = Vertical

pref-group-sections = Découverte de la littérature
pref-citationsPageSize = Citations par page

pref-group-network = Réseau
pref-email = E-mail de contact
pref-s2ApiKey = Clé API Semantic Scholar (facultatif)
pref-cacheTTLHours = Durée du cache réseau (heures)

pref-group-cnki = CNKI 知网研学 (uniquement pour les listes de références CNKI)
pref-cnki-username = Nom d'utilisateur
pref-cnki-password = Mot de passe

pref-help = { $name } { $version } · { $time }

pref-intro = Configurez la découverte, l'aperçu et la collecte d'articles.
pref-navigation =
    .aria-label = Catégories de paramètres
pref-nav-list = Références
pref-nav-review = Vérification par IA
pref-nav-popup = Fiches au survol
pref-nav-reader = Lecteur PDF
pref-nav-discovery = Découverte
pref-nav-cache = Cache
pref-nav-accounts = Comptes
pref-list-intro = Réglez le chargement automatique et la lisibilité de la liste.
pref-types-hint = Utilisez les noms de types de Zotero, par exemple : book, letter, note, thesis.
pref-popup-intro = Aperçu des métadonnées depuis les lignes de références. Les délais sont en millisecondes.
pref-reader-intro = Un clic normal navigue dans le PDF. Maintenez Alt / Option en cliquant pour conserver votre position et ouvrir la destination en vue partagée. L'aperçu des citations au survol reste celui de Zotero.
pref-discovery-intro = Choisissez combien d’articles citants sont chargés à la fois.
pref-group-cache = Cache local
pref-cache-intro = Réutilise les résultats enregistrés pour charger les articles plus vite et limiter les requêtes répétées.
pref-cache-hint = S'applique aux réponses réseau de cette session. 0 désactive ce cache ; les listes de références enregistrées sont distinctes.
pref-network-intro = Configurez les coordonnées et les identifiants facultatifs des sources de métadonnées.
pref-email-hint = Envoyé uniquement à Crossref, qui répond plus vite avec une adresse. Laissez vide pour n’en envoyer aucune.
pref-key-hint = Facultatif. Une clé Semantic Scholar peut augmenter les limites de requêtes.
pref-cnki-hint = Utilisé uniquement pour les listes de références CNKI. Le mot de passe est conservé dans le gestionnaire d'identifiants de Zotero, pas dans le fichier de paramètres. Modifier l'un des champs ferme la session en cache.
pref-autosave = Les modifications sont enregistrées automatiquement.

pref-openAlexApiKey = Clé API OpenAlex (facultatif)
pref-openalex-hint = Sans clé, le quota quotidien est faible. Une clé gratuite l’augmente.

pref-review-title = Vérifier par IA les limites des références PDF
pref-review-intro = Si une référence est coupée en deux ou si deux entrées sont fusionnées, un modèle en ligne peut aider à repérer où chacune commence. Par défaut, Refs sépare les références sur votre appareil.
pref-review-provider = Service de vérification
pref-review-off = Désactivé · analyse locale
pref-review-codex = Codex CLI
pref-review-claude = Claude Code CLI
pref-review-openai = OpenAI API
pref-review-anthropic = Anthropic API
pref-review-compatible = API compatible avec OpenAI
pref-review-guide = Utiliser la vérification par IA
pref-review-setup-off = Si les entrées semblent correctes, laissez la vérification désactivée. Pour l'essayer, choisissez une CLI à laquelle vous êtes connecté ou utilisez votre propre clé API.
pref-review-setup-codex = Exécutez codex login dans un terminal. Commencez en laissant le modèle et le chemin vides. Aucune clé API n'est nécessaire ici.
pref-review-setup-claude = Exécutez claude auth login dans un terminal. Commencez en laissant le modèle et le chemin vides. Aucune clé API n'est nécessaire ici.
pref-review-setup-openai = Saisissez l'identifiant de votre modèle OpenAI et la clé API. Choisissez un modèle compatible avec Responses API et les sorties structurées.
pref-review-setup-anthropic = Saisissez l'identifiant de votre modèle Anthropic et la clé API. Choisissez un modèle compatible avec Messages API et les sorties structurées.
pref-review-setup-compatible = Saisissez un identifiant de modèle et le point d'accès complet pour activer le champ de clé. Le service doit prendre en charge Chat Completions avec JSON Schema.
pref-review-trigger = Après avoir choisi un service, ouvrez un PDF. Sous Références, maintenez Actualiser une seconde ou choisissez Plus → Récupérer à nouveau · ignorer le cache.
pref-review-outcome = « Vérification des limites des références… » n'apparaît que si Refs demande la vérification d'une limite incertaine. Comparez le résultat avec le PDF.
pref-review-model = Identifiant du modèle
pref-review-model-cli = Facultatif. Laissez vide pour utiliser le modèle par défaut de la CLI.
pref-review-model-api = Obligatoire. Utilisez l'identifiant indiqué par le fournisseur. Vérifiez-le après un changement de service.
pref-review-path = Exécutable de la CLI
pref-review-path-hint = Laissez vide pour la détection automatique. En cas d'échec, saisissez le chemin complet de l'exécutable.
pref-review-endpoint = Point d'accès de l'API
pref-review-endpoint-hint = Par exemple, https://api.example.com/v1/chat/completions
pref-review-endpoint-error = Saisissez une URL HTTPS complète se terminant par /chat/completions. Retirez les identifiants, les paramètres de requête et la barre oblique finale.
pref-review-key = Clé API
pref-review-key-hint = Enregistrée séparément pour chaque service ou point d'accès dans le gestionnaire d'identifiants de Zotero. Videz le champ et appuyez sur Tab pour supprimer la clé.
pref-review-key-error = Zotero n'a pas pu enregistrer cette modification. Vérifiez la clé et réessayez.
pref-review-hint = La vérification n'envoie que des positions codées, des formes de mots et la ponctuation. Le PDF et le texte des citations restent sur votre appareil. Chaque actualisation peut faire jusqu'à deux requêtes qui consomment du quota ou sont facturées. En cas d'échec, Refs conserve les résultats locaux.
pref-review-help = Dépannage et FAQ
pref-review-start-question = Pourquoi n'ai-je pas vu de message de vérification ?
pref-review-start-answer = Les actualisations automatiques, les clics simples et les clics avec Ctrl ou Cmd ignorent la vérification par IA. Même en ignorant le cache, une liste clairement numérotée peut ne pas en avoir besoin.
pref-review-cli-question = Comment trouver l'exécutable ?
pref-review-cli-answer = Sous macOS ou Linux, exécutez command -v codex ou command -v claude. Sous Windows, utilisez where.exe codex ou where.exe claude et sélectionnez le fichier .exe correspondant.
pref-review-api-question = Que faire si la vérification n'aboutit pas ?
pref-review-api-answer = Vérifiez la connexion de votre CLI. Pour les API, vérifiez l'identifiant du modèle, la clé, le quota restant et la prise en charge de JSON Schema. Un point d'accès compatible doit inclure le chemin complet, au-delà de /v1.
pref-review-stop-question = Comment désactiver la vérification ou supprimer une clé ?
pref-review-stop-answer = Choisir Désactivé conserve vos clés. Pour en supprimer une, sélectionnez son service et son point d'accès, videz le champ et appuyez sur Tab avant de désactiver.

pref-test-model = Tester la connexion
pref-test-key = Vérifier la clé
pref-test-cost = Les tests utilisent un exemple fictif et peuvent entraîner un léger coût. Aucun contenu de la bibliothèque n'est envoyé.
pref-snow =
    .label = Une petite surprise d’hiver (partagée avec Zest)
