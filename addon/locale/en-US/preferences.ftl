pref-autoRefresh =
    .label = Fetch references automatically when an item is shown
pref-notAutoRefreshItemTypes = Skip these item types
pref-preLoadingPageNum = PDF tail pages to preload
pref-savePDFReferences =
    .label = Cache references parsed from PDF
pref-saveAPIReferences =
    .label = Cache references fetched from web APIs

pref-showPopup =
    .label = Show a floating card when hovering a reference
pref-popupDelay = Show delay (ms)
pref-popupRemoveDelay = Hide delay (ms)
pref-ctrlClickTranslate =
    .label = Offer translations of titles and abstracts in the card
pref-translateTitles =
    .label = Translate the title while the pointer rests
pref-translateService = Translation service
pref-translate-auto = Automatic
pref-translate-plugin = Translate for Zotero only
pref-translate-microsoft = Microsoft Translator only
pref-translate-hint = Automatic: titles go to Microsoft Translator, and to Google in Translate for Zotero if that fails. Both are free; a service that can cost money is used only when you click. Abstracts go to the service you chose in Translate for Zotero; if that is missing or fails, to Microsoft and then Google. Titles are translated by themselves if Translate for Zotero is installed or Zotero runs in Chinese, Japanese or Korean. Then the one in view and up to 24 that follow in the list are sent to Microsoft, and the one in view to Google if that fails. Abstracts are sent only when you click. Translations are kept on this computer.

pref-group-reader = PDF Reader Links
pref-clickLink =
    .label = Alt / Option+click a citation or internal link to open it in a split view
pref-clickLinkCmd = Split direction
pref-split-horizontally =
    .label = Horizontal
pref-split-vertically =
    .label = Vertical

pref-citationsPageSize = Citations per page

pref-email = Contact email
pref-s2ApiKey = Semantic Scholar API key (optional)
pref-cacheTTLHours = Network cache lifetime (hours)

pref-group-cnki = CNKI 知网研学 (only for CNKI reference lists)
pref-cnki-username = Username
pref-cnki-password = Password

pref-help = { $name } { $version }
    .title = { $time }

pref-navigation =
    .aria-label = Settings categories
pref-nav-list = References
pref-nav-review = AI review
pref-nav-popup = Hover cards
pref-nav-accounts = Accounts
pref-types-hint = Use Zotero type names, for example: book, letter, note, thesis.
pref-reader-intro = Click normally to jump within the PDF. Hold Alt / Option while clicking to keep your reading position and open the destination in a split view. Citation hover previews remain native to Zotero.
pref-group-cache = Local cache
pref-cache-hint = Applies to network responses in this session. 0 disables that cache; saved reference lists are separate.
pref-email-hint = Sent only to Crossref, which answers faster when it knows an address. Leave it empty to send none.
pref-key-hint = Optional. A Semantic Scholar key can increase request limits.
pref-cnki-hint = Used only for CNKI reference lists. The password is kept in Zotero’s login store, not in the settings file. Changing either field signs out the cached session.

pref-openAlexApiKey = OpenAlex API key (optional)
pref-openalex-hint = Without a key the daily allowance is small. A free key raises it.

pref-review-title = Review PDF reference boundaries with AI
pref-review-intro = If one reference splits into two or two entries run together, an online model can help identify where each one begins. Refs splits references on your device by default.
pref-review-provider = Review service
pref-review-off = Off · local parsing only
pref-review-codex = Codex CLI
pref-review-claude = Claude Code CLI
pref-review-openai = OpenAI API
pref-review-anthropic = Anthropic API
pref-review-compatible = OpenAI-compatible API
pref-review-setup-off = If entries look correct, leave review off. To try it, choose a CLI you’ve signed in to or use your own API key.
pref-review-setup-codex = Run codex login in a terminal. Start with the model and path blank. You don’t need to enter an API key here.
pref-review-setup-claude = Run claude auth login in a terminal. Start with the model and path blank. You don’t need to enter an API key here.
pref-review-setup-openai = Enter your OpenAI model ID and API key. Choose a model that supports the Responses API and structured outputs.
pref-review-setup-anthropic = Enter your Anthropic model ID and API key. Choose a model that supports the Messages API and structured outputs.
pref-review-setup-compatible = Enter a model ID and the full endpoint to enable the key field. The service must support Chat Completions with JSON Schema.
pref-review-trigger = After choosing a service, select a paper with a PDF. Under References, choose Read again beside the section title.
pref-review-outcome = “Reviewing reference boundaries…” appears only when Refs requests a check of an uncertain boundary. Compare the result with the PDF.
pref-review-model = Model ID
pref-review-model-cli = Optional. Leave blank to use the CLI’s default model.
pref-review-model-api = Required. Use the ID listed by the provider. Check it again after switching services.
pref-review-path = CLI executable
pref-review-path-hint = Leave blank for automatic detection. If that fails, enter the full path to the executable.
pref-review-endpoint = API endpoint
pref-review-endpoint-hint = For example, https://api.example.com/v1/chat/completions
pref-review-endpoint-error = Enter a full HTTPS URL ending in /chat/completions. Remove credentials, query parameters and any trailing slash.
pref-review-key = API key
pref-review-key-hint = Saved separately per service or endpoint in Zotero’s login manager. Clear the field and press Tab to remove the key.
pref-review-key-error = Zotero couldn’t save this change. Check the key and try again.
pref-review-hint = Review sends only coded positions, word shapes and punctuation. The PDF and citation text stay on your device. Each refresh may make up to two requests that use quota or incur charges. Refs keeps local results if review fails.
pref-review-help = Troubleshooting and FAQs
pref-review-how-question = How do I use it?
pref-review-start-question = Why didn’t I see a review message?
pref-review-start-answer = Lists that load by themselves skip AI review; only Read again starts it. Even then, a clearly numbered list may need no review.
pref-review-cli-question = How do I find the executable?
pref-review-cli-answer = On macOS or Linux, run command -v codex or command -v claude. On Windows, use where.exe codex or where.exe claude and select the corresponding .exe file.
pref-review-api-question = What if review doesn’t finish?
pref-review-api-answer = Check your CLI sign-in. For APIs, verify the model ID, key, remaining quota and JSON Schema support. A compatible endpoint must include the full path beyond /v1.
pref-review-stop-question = How do I disable review or remove a key?
pref-review-stop-answer = Choosing Off keeps your saved keys. To remove one, select its service and endpoint, clear the key field and press Tab before switching off.

pref-test-model = Test connection
pref-test-key = Verify key
pref-test-cost = Tests use one synthetic example and may incur a small charge. No library content is sent.
pref-snow =
    .label = A small winter surprise (shared with Zest)
