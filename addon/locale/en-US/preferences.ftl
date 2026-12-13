pref-title = Refs Settings

pref-group-refresh = Reference List
pref-autoRefresh =
    .label = Fetch references automatically when an item is shown
pref-notAutoRefreshItemTypes = Skip these item types
pref-preLoadingPageNum = PDF tail pages to preload
pref-savePDFReferences =
    .label = Cache references parsed from PDF
pref-saveAPIReferences =
    .label = Cache references fetched from web APIs
pref-notInLibraryOpacity = Opacity for papers outside your library

pref-group-popup = Hover Popup
pref-showPopup =
    .label = Show a floating card when hovering a reference
pref-popupDelay = Show delay (ms)
pref-graphPopupDelay = Show delay on graph nodes (ms)
pref-popupRemoveDelay = Hide delay (ms)
pref-ctrlClickTranslate =
    .label = Ctrl / Cmd+click title/abstract to translate (needs Translate for Zotero plugin)

pref-group-reader = PDF Reader Links
pref-clickLink =
    .label = Alt / Option+click a citation or internal link to open it in a split view
pref-clickLinkCmd = Split direction
pref-split-horizontally =
    .label = Horizontal
pref-split-vertically =
    .label = Vertical

pref-group-sections = Literature discovery
pref-loadingRelated =
    .label = Load related-paper recommendations
pref-loadingCitations =
    .label = Load "Cited By" list automatically
pref-citationsPageSize = Citations per page
pref-graphEnable =
    .label = Enable the citation graph section
pref-graphMaxNodes = Maximum nodes in the graph

pref-group-network = Network
pref-email = Contact email
pref-s2ApiKey = Semantic Scholar API key (optional)
pref-cacheTTLHours = Network cache lifetime (hours)

pref-group-cnki = CNKI 知网研学 (only for CNKI reference lists)
pref-cnki-username = Username
pref-cnki-password = Password

pref-help = { $name } Build { $version } { $time }

pref-intro = Set up how you discover, preview and collect papers.
pref-navigation =
    .aria-label = Settings categories
pref-nav-list = References
pref-nav-popup = Hover cards
pref-nav-reader = PDF reader
pref-nav-discovery = Discovery
pref-nav-cache = Cache
pref-nav-accounts = Accounts
pref-list-intro = Control automatic loading and reference-list readability.
pref-types-hint = Use Zotero type names, for example: book, letter, note, thesis.
pref-opacity-hint = Lower values dim papers outside your library. Use 1 for full contrast.
pref-popup-intro = Preview metadata from reference rows and graph nodes. Delays are in milliseconds.
pref-reader-intro = Click normally to jump within the PDF. Hold Alt / Option while clicking to keep your reading position and open the destination in a split view. Citation hover previews remain native to Zotero.
pref-discovery-intro = Choose which discovery sections load and how much they show.
pref-group-cache = Local cache
pref-cache-intro = Reuse saved results to load papers faster and reduce repeated requests.
pref-cache-hint = Applies to network responses in this session. 0 disables that cache; saved reference lists are separate.
pref-network-intro = Configure contact details and optional credentials for metadata sources.
pref-email-hint = Sent to Crossref and Unpaywall with requests.
pref-key-hint = Optional. A Semantic Scholar key can increase request limits.
pref-cnki-hint = Used only for CNKI reference lists. The password is kept in Zotero’s login store, not in the settings file. Changing either field signs out the cached session.
pref-autosave = Changes are saved automatically.

pref-openAlexApiKey = OpenAlex API key (optional)
pref-openalex-hint = Anonymous basic access works without a key. Add a key to increase the budget for graphs and batch lookups.

pref-review-title = Online review of PDF references
pref-review-hint = Only a manual force refresh can send anonymous word shapes and layout features to the selected service. The original text stays on your device. Each refresh can make up to two requests that may use your quota or incur charges. If review fails, Refs keeps its local results.
pref-review-provider = Review service
pref-review-off = Off
pref-review-codex = Codex CLI
pref-review-claude = Claude Code CLI
pref-review-openai = OpenAI API
pref-review-anthropic = Anthropic API
pref-review-compatible = OpenAI-compatible API
pref-review-model = Model
pref-review-model-cli = Uses your CLI sign-in. Leave blank to use the default model.
pref-review-model-api = Enter the model ID required by your API.
pref-review-path = CLI executable
pref-review-path-hint = Leave blank to detect it automatically, or enter its full path.
pref-review-endpoint = API endpoint
pref-review-endpoint-hint = Enter the full HTTPS URL ending in /chat/completions. Omit credentials and query parameters.
pref-review-key = API key
pref-review-key-hint = Saved separately for each service or endpoint in Zotero’s login manager. Clear to remove.
pref-review-key-error = Zotero couldn’t save this change. Check the key and try again.
