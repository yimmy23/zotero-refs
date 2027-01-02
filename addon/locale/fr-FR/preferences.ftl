pref-autoRefresh =
    .label = Récupérer automatiquement les références à l'affichage d'un document
pref-notAutoRefreshItemTypes = Ignorer ces types de documents
pref-preLoadingPageNum = Dernières pages du PDF à précharger
pref-savePDFReferences =
    .label = Mettre en cache les références extraites du PDF
pref-saveAPIReferences =
    .label = Mettre en cache les références issues des API web

pref-showPopup =
    .label = Afficher une fiche flottante au survol d'une référence
pref-popupDelay = Délai d'affichage (ms)
pref-popupRemoveDelay = Délai de masquage (ms)
pref-ctrlClickTranslate =
    .label = Proposer dans la fiche la traduction des titres et des résumés
pref-translateTitles =
    .label = Traduire le titre quand le pointeur s'arrête
pref-translateService = Service de traduction
pref-translate-auto = Automatique
pref-translate-plugin = Translate for Zotero uniquement
pref-translate-microsoft = Microsoft Translator uniquement
pref-translate-hint = Automatique : les titres vont à Microsoft Translator, puis à Google dans Translate for Zotero en cas d'échec. Les deux sont gratuits ; un service qui peut être payant n'est utilisé qu'après un clic. Les résumés vont au service choisi dans Translate for Zotero ; s'il manque ou échoue, à Microsoft puis à Google. Les titres sont traduits d'eux-mêmes si Translate for Zotero est installé ou si Zotero est en chinois, japonais ou coréen. Alors celui qui est affiché et jusqu'à 24 des suivants de la liste sont envoyés à Microsoft, et celui qui est affiché à Google en cas d'échec. Les résumés ne sont envoyés qu'après un clic. Les traductions sont conservées sur cet ordinateur.

pref-group-reader = Liens du lecteur PDF
pref-clickLink =
    .label = Alt / Option+clic sur une citation ou un lien interne pour l'ouvrir en vue partagée
pref-clickLinkCmd = Sens du partage
pref-split-horizontally =
    .label = Horizontal
pref-split-vertically =
    .label = Vertical

pref-citationsPageSize = Citations par page

pref-email = E-mail de contact
pref-s2ApiKey = Clé API Semantic Scholar (facultatif)
pref-cacheTTLHours = Durée du cache réseau (heures)

pref-group-cnki = CNKI 知网研学 (uniquement pour les listes de références CNKI)
pref-cnki-username = Nom d'utilisateur
pref-cnki-password = Mot de passe

pref-help = { $name } { $version }
    .title = { $time }

pref-navigation =
    .aria-label = Catégories de paramètres
pref-nav-list = Références
pref-nav-review = Vérification par IA
pref-nav-popup = Fiches au survol
pref-nav-accounts = Comptes
pref-types-hint = Utilisez les noms de types de Zotero, par exemple : book, letter, note, thesis.
pref-reader-intro = Un clic normal navigue dans le PDF. Maintenez Alt / Option en cliquant pour conserver votre position et ouvrir la destination en vue partagée. L'aperçu des citations au survol reste celui de Zotero.
pref-group-cache = Cache local
pref-cache-hint = S'applique aux réponses réseau de cette session. 0 désactive ce cache ; les listes de références enregistrées sont distinctes.
pref-email-hint = Envoyé uniquement à Crossref, qui répond plus vite avec une adresse. Laissez vide pour n’en envoyer aucune.
pref-key-hint = Facultatif. Une clé Semantic Scholar peut augmenter les limites de requêtes.
pref-cnki-hint = Utilisé uniquement pour les listes de références CNKI. Le mot de passe est conservé dans le gestionnaire d'identifiants de Zotero, pas dans le fichier de paramètres. Modifier l'un des champs ferme la session en cache.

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
pref-review-setup-off = Si les entrées semblent correctes, laissez la vérification désactivée. Pour l'essayer, choisissez une CLI à laquelle vous êtes connecté ou utilisez votre propre clé API.
pref-review-setup-codex = Exécutez codex login dans un terminal. Commencez en laissant le modèle et le chemin vides. Aucune clé API n'est nécessaire ici.
pref-review-setup-claude = Exécutez claude auth login dans un terminal. Commencez en laissant le modèle et le chemin vides. Aucune clé API n'est nécessaire ici.
pref-review-setup-openai = Saisissez l'identifiant de votre modèle OpenAI et la clé API. Choisissez un modèle compatible avec Responses API et les sorties structurées.
pref-review-setup-anthropic = Saisissez l'identifiant de votre modèle Anthropic et la clé API. Choisissez un modèle compatible avec Messages API et les sorties structurées.
pref-review-setup-compatible = Saisissez un identifiant de modèle et le point d'accès complet pour activer le champ de clé. Le service doit prendre en charge Chat Completions avec JSON Schema.
pref-review-trigger = Après avoir choisi un service, sélectionnez un article avec PDF. Sous « Références », cliquez sur « Relire » à côté du titre de la section.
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
pref-review-how-question = Comment l’utiliser ?
pref-review-start-question = Pourquoi n'ai-je pas vu de message de vérification ?
pref-review-start-answer = Les listes chargées automatiquement ignorent la vérification par IA ; seul « Relire » la lance. Même alors, une liste clairement numérotée peut ne pas en avoir besoin.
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
