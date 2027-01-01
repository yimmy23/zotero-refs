pref-title = Refs 設定

pref-group-refresh = 參考文獻清單
pref-autoRefresh =
    .label = 開啟項目時自動取得參考文獻
pref-notAutoRefreshItemTypes = 跳過這些項目類型
pref-preLoadingPageNum = PDF 末尾預讀頁數
pref-savePDFReferences =
    .label = 快取 PDF 解析出的參考文獻
pref-saveAPIReferences =
    .label = 快取 API 取得的參考文獻

pref-group-popup = 懸浮卡片
pref-showPopup =
    .label = 滑鼠停留參考文獻時顯示懸浮卡片
pref-popupDelay = 顯示延遲（毫秒）
pref-popupRemoveDelay = 隱藏延遲（毫秒）
pref-ctrlClickTranslate =
    .label = Ctrl / Cmd+按一下標題/摘要進行翻譯（需安裝 Translate for Zotero 外掛）

pref-group-reader = PDF 閱讀器連結
pref-clickLink =
    .label = 按住 Alt / Option 點選引文或內部連結，在分欄檢視中開啟
pref-clickLinkCmd = 分欄方向
pref-split-horizontally =
    .label = 水平
pref-split-vertically =
    .label = 垂直

pref-group-sections = 文獻發現
pref-citationsPageSize = 「被引用」每頁條數

pref-group-network = 網路
pref-email = 聯絡電子郵件
pref-s2ApiKey = Semantic Scholar API 金鑰（可選）
pref-cacheTTLHours = 網路快取有效期（小時）

pref-group-cnki = 知網研學（僅用於取得知網參考文獻清單）
pref-cnki-username = 使用者名稱
pref-cnki-password = 密碼

pref-help = { $name } { $version } · { $time }

pref-intro = 配置文獻發現、預覽與收藏方式。
pref-navigation =
    .aria-label = 設定類別
pref-nav-list = 參考文獻
pref-nav-review = 大模型
pref-nav-popup = 懸浮卡片
pref-nav-reader = PDF 閱讀器
pref-nav-discovery = 文獻發現
pref-nav-cache = 快取
pref-nav-accounts = 資料來源帳號
pref-list-intro = 調整自動載入方式與清單可讀性。
pref-types-hint = 填寫 Zotero 英文項目類型，例如：book, letter, note, thesis。
pref-popup-intro = 從文獻行預覽題錄。以下延遲均以毫秒計。
pref-reader-intro = 普通點選按 Zotero 原生方式在 PDF 內跳轉。按住 Alt / Option 點選時，保留目前閱讀位置並在分欄中開啟目標。引文停留預覽繼續使用 Zotero 原生介面。
pref-discovery-intro = 設定每次載入多少篇引用文獻。
pref-group-cache = 本地快取
pref-cache-intro = 複用已儲存的結果，加快載入並減少重複請求。
pref-cache-hint = 用於本次執行的網路回應快取，0 表示關閉；已儲存的參考文獻清單單獨管理。
pref-network-intro = 設定題錄資料來源的聯絡資訊與可選憑證。
pref-email-hint = 只傳送給 Crossref；填寫後它的限額較高。留空則不傳送任何電子郵件。
pref-key-hint = 可選。Semantic Scholar 金鑰可提高請求配額。
pref-cnki-hint = 僅用於取得知網參考文獻清單。密碼儲存在 Zotero 的登入憑據儲存中，不寫入設定檔案。修改任一欄位會清除已快取的登入工作階段。
pref-autosave = 修改自動儲存。

pref-openAlexApiKey = OpenAlex API 金鑰（可選）
pref-openalex-hint = 不填金鑰時每天的額度較少；填寫免費金鑰可以提高。

pref-review-title = 用大模型複核參考文獻分段
pref-review-intro = 一條文獻被拆成兩條，或兩條合在一起時，可以請線上模型判斷哪一行是新項目的開頭。預設只在本機分段。
pref-review-provider = 複核方式
pref-review-off = 關閉 · 僅本機分段
pref-review-codex = Codex CLI
pref-review-claude = Claude Code CLI
pref-review-openai = OpenAI API
pref-review-anthropic = Anthropic API
pref-review-compatible = 相容 OpenAI 的 API
pref-review-guide = 使用教程
pref-review-setup-off = 書目分段正常時，保持關閉即可。需要複核時，選擇已登入的命令列工具，或使用自己的 API 金鑰。
pref-review-setup-codex = 在終端執行 codex login 登入。首次使用時可將模型和路徑都留空，無需在此填寫金鑰。
pref-review-setup-claude = 在終端執行 claude auth login 登入。首次使用時可將模型和路徑都留空，無需在此填寫金鑰。
pref-review-setup-openai = 填寫 OpenAI 的模型 ID 和 API 金鑰。請選擇支援 Responses API 和結構化輸出的模型。
pref-review-setup-anthropic = 填寫 Anthropic 的模型 ID 和 API 金鑰。請選擇支援 Messages API 和結構化輸出的模型。
pref-review-setup-compatible = 填寫模型 ID 和完整的聊天介面位址，位址有效後再填金鑰。服務須支援 Chat Completions 和 JSON Schema。
pref-review-trigger = 選好服務後，開啟 PDF，在「參考文獻」中長按「重新整理」1 秒，或選擇「更多 → 重新取得 · 跳過快取」。
pref-review-outcome = 發現疑似錯分且發起複核時，會顯示「正在複核參考文獻分段…」。完成後請對照原頁核對分段。
pref-review-model = 模型 ID
pref-review-model-cli = 可選。留空使用命令列工具的預設模型。
pref-review-model-api = 必填。使用服務商列出的模型 ID，切換服務後請核對。
pref-review-path = 程式路徑
pref-review-path-hint = 留空自動查詢。找不到時填寫執行檔的完整路徑。
pref-review-endpoint = API 位址
pref-review-endpoint-hint = 例如 https://api.example.com/v1/chat/completions
pref-review-endpoint-error = 請使用以 /chat/completions 結尾的完整 HTTPS 位址，去掉金鑰、查詢參數和末尾的斜槓。
pref-review-key = API 金鑰
pref-review-key-hint = 按服務或位址分別儲存在 Zotero 登入管理器中。清空並移出焦點即可刪除。
pref-review-key-error = Zotero 未能儲存本次修改，請檢查金鑰後重試。
pref-review-hint = 複核只發送相對位置、詞形和標點編碼，PDF 和引文原文留在本機。每次最多發出 2 個請求，可能消耗配額或產生費用。失敗時保留本機結果。
pref-review-help = 常見問題與排查方法
pref-review-start-question = 為什麼沒看到複核提示？
pref-review-start-answer = 自動重新整理、普通按一下和按住 Ctrl 或 ⌘ 按一下都不會觸發複核。跳過快取後，編號連續、分段明確的書目也可能無需複核。
pref-review-cli-question = 怎麼查程式路徑？
pref-review-cli-answer = 在 macOS 或 Linux 終端執行 command -v codex 或 command -v claude。Windows 用 where.exe codex 或 where.exe claude，選擇對應的 .exe 檔案。
pref-review-api-question = 提示覆核未完成怎麼辦？
pref-review-api-answer = 命令列方式請確認已登入。API 方式請核對模型 ID、金鑰、可用額度及 JSON Schema 支援。相容介面需填寫完整位址，僅填到 /v1 無效。
pref-review-stop-question = 如何停用或刪除金鑰？
pref-review-stop-answer = 選擇「關閉」即可停用，已存金鑰會保留。想刪除金鑰，請先選中對應服務和位址，清空金鑰框並按 Tab，再關閉複核。

pref-test-model = 測試連線
pref-test-key = 驗證金鑰
pref-test-cost = 測試會發送一條固定樣例，可能產生少量費用。不會發送文獻內容。
pref-snow =
    .label = 冬日小驚喜（和 Zest 共用）
