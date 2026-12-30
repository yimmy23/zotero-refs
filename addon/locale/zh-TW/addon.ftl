item-section-references-head-text =
    .label = 參考文獻
item-section-references-sidenav-tooltip =
    .tooltiptext = 參考文獻
item-section-citations-head-text =
    .label = 被引用
item-section-citations-sidenav-tooltip =
    .tooltiptext = 引用了本文獻的文章
item-section-related-head-text =
    .label = 推薦文獻
item-section-related-sidenav-tooltip =
    .tooltiptext = 推薦文獻
item-section-graph-head-text =
    .label = 引文圖譜
item-section-graph-sidenav-tooltip =
    .tooltiptext = 本文獻的引文圖譜

panel-count-suffix = 條參考文獻
panel-no-source = 沒有可用的資料來源——請在閱讀器中開啟 PDF，或為項目補充 DOI / arXiv / PMID
panel-api-fail = 未能從網路 API 取得參考文獻
panel-copy-all-done = 已複製全部參考文獻
panel-copy-all-tip = 按兩下複製全部參考文獻
panel-refresh-tip = 按一下：重新整理 · 長按：跳過快取重新取得 · Ctrl+按一下：從目前頁向前解析（學位論文）
panel-parsing = 正在解析 PDF…
panel-requesting = 正在請求參考文獻…
panel-copied = 已複製
popup-source-local = 本地（從引文解析）
panel-import-all = 全部匯入
panel-import-all-tip = 將全部（或篩選後的）參考文獻匯入文獻庫並建立雙向關聯
panel-export-tip = 複製清單 — 按一下：純文字 · Ctrl+按一下：Markdown · Shift+按一下：CSV
panel-export-done = 參考文獻已複製
panel-search-placeholder = 篩選參考文獻…
panel-cached = 快取
row-api-only-tip = 僅線上來源——未能與 PDF 中印出的項目對齊

citations-count-suffix = 篇引證文獻
citations-load-more = 載入更多
citations-load = 載入引證文獻

related-count-suffix = 篇相關文獻
related-refresh = 更新推薦
related-search-placeholder = 篩選相關文獻…
related-refresh-tip = 重新取得推薦
related-manual = 已有關聯
related-manual-tip = 已儲存在 Zotero 中的人工關聯，不是演算法推薦。
related-source-rank = { $source } #{ $rank }
related-ranking = 綜合推薦 · { $sources }
related-ranking-tip = 按來源清單位次進行倒數排名融合。位次和綜合順序不代表相似機率或證據品質，不以被引數加權。
related-loading-more = 正在補充其他來源 · { $sources }
related-partial = 部分來源推薦 · { $sources }
related-no-identifier = 新增 DOI、PMID 或 arXiv 標識後可取得線上推薦。

graph-loading = 正在構建引文圖譜…
graph-unavailable = 暫時無法生成圖譜，請檢查 DOI / PMID 或重試。
graph-rebuild = 重新構建

menu-references =
    .label = 參考文獻
menu-fetch-refs =
    .label = 抓取並快取參考文獻
menu-import-refs =
    .label = 匯入全部參考文獻
menu-copy-refs =
    .label = 複製參考文獻

graph-legend-origin = 本文
graph-legend-reference = 參考文獻
graph-legend-citation = 引證文獻
graph-legend-related = OpenAlex 推薦
graph-legend-hint = 實心節點：已在文獻庫 · 箭頭：引用
graph-legend-edge-tip = 實心節點：已在文獻庫。箭頭：引用文獻 → 被引文獻。虛線：OpenAlex 來源推薦，不代表已確認的引用關係。細線：書目耦合，即共享參考文獻。

import-confirm = 將 { $count } 條參考文獻匯入文獻庫並與本項目關聯？附件按 Zotero 設定自動下載。匯入過程中點選進度視窗可隨時停止。
import-cancel-hint = 點選此處停止
import-stopping = 正在停止——先處理完目前這一筆……
import-cancelled = 已停止——已匯入 { $ok } 條，其餘 { $left } 條未處理
import-finished = 已匯入並關聯 { $ok } 條
import-failed = { $count } 條未能匯入：
import-failed-more = ……另有 { $count } 條

row-tip = 按一下：複製 · 長按：編輯 · Ctrl/⌘+按一下：在文獻庫中定位或線上開啟 · 停留：詳情
row-tip-readonly = 按一下：複製 · Ctrl/⌘+按一下：在文獻庫中定位或線上開啟 · 停留：詳情
row-import-tip = 匯入文獻庫並與本項目關聯 · Ctrl/⌘+按一下：選擇文獻集
row-relate-tip = 關聯文獻庫中已有的項目 · Ctrl/⌘+按一下：選擇文獻集
row-unlink-tip = 取消關聯（項目仍保留在文獻庫中）
row-details = 詳情
row-details-tip = 開啟詳情 · 引文處按 Alt+Enter · Escape 返回
retracted-badge = 已撤稿
retracted-tip = OpenAlex / PubMed 標記為已撤稿
retracted-import-confirm = 該文獻已被標記為撤稿，仍要匯入嗎？
citations-filter-placeholder = 篩選引證文獻…
graph-menu-import = 匯入文獻庫並關聯
graph-menu-locate = 在文獻庫中顯示
graph-menu-open-doi = 開啟 DOI
graph-menu-pubmed = 在 PubMed 中開啟
graph-menu-scholar = 在 Google Scholar 中檢索
graph-menu-copy = 複製引文
graph-menu-recenter = 以此文獻為中心重建圖譜
graph-back-home = 回到本文
graph-centered-on = 目前中心：
popup-import = + 匯入

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = 被引次數（{ $source } 統計）
tag-refcount-tip = 參考文獻數（{ $source } 統計）
tag-download-tip = 知網下載量
tag-oa-tip = 開放取用（{ $status }）
tag-oa-pdf-tip = 開放取用 PDF 全文
tag-scholar-tip = 在 Google Scholar 檢索該標題
tag-pubmed-search-tip = 在 PubMed 檢索該標題
popup-untitled = 文獻

# source-badge tooltips
source-tip-pdf = 從 PDF 文字層解析
source-tip-crossref = Crossref——DOI 登記機構的官方中繼資料
source-tip-semanticscholar = Semantic Scholar——Allen AI 研究所的學術檢索
source-tip-openalex = OpenAlex——完全開放的學術著作目錄
source-tip-pubmed = PubMed——美國國立醫學圖書館生物醫學文獻庫
source-tip-unpaywall = Unpaywall——開放取用狀態
source-tip-readpaper = ReadPaper 論文閱讀平臺
source-tip-connectedpapers = Connected Papers——視覺化文獻探索
source-tip-cnki = 中國知網 CNKI
source-tip-arxiv = arXiv——開放取用預印本庫
source-tip-zotero = 該文獻已在你的 Zotero 文獻庫中

# progress-window headlines / lines
progress-refs = 參考文獻
progress-refs-local = [快取] 參考文獻
progress-refs-pending = [取得中] 參考文獻
progress-refs-done = [完成] 參考文獻
progress-refs-fail = [失敗] 參考文獻
progress-searching-url = 正在查詢連結
progress-no-url = 未找到可開啟的連結
progress-importing = 正在匯入文獻
progress-import-done = [完成] 匯入
progress-import-fail = [失敗] 匯入
progress-unlinking = 正在取消關聯
progress-unlinked = 已取消關聯
panel-requesting-source = 正在請求 { $source } 參考文獻…
importer-search-doi = 正在查詢 DOI
importer-importing = 正在匯入
importer-create = 正在建立項目
parser-read-text = 讀取文字
parser-analyze = 分析版面
parser-review = 正在複核參考文獻分段…
parser-done = 完成
graph-status-lookup = 正在 OpenAlex 查詢本文…
graph-status-refs = 正在載入 { $count } 條參考文獻…
graph-status-citing = 正在載入引證文獻…
graph-status-related = 正在載入相關文獻…
graph-status-match = 正在與文獻庫比對…
graph-status-edges = 正在構建連線…
graph-status-ready = 圖譜就緒：{ $nodes } 個節點，{ $edges } 條連線

panel-clear-search = 清除篩選
panel-no-matches = 沒有符合的文獻，請嘗試減少關鍵詞。
panel-loading = 正在載入文獻…
panel-ready = 點選重新整理，載入本文的參考文獻。
panel-empty = 尚未找到參考文獻。請開啟 PDF，或檢查項目的 DOI、PMID、arXiv 標識後重新整理。
panel-not-found = 線上來源沒有收錄本文的參考文獻。請核對識別碼，或開啟 PDF 後重新整理。
panel-not-found-pdf = PDF 和線上來源裡都沒有找到參考文獻列表。
panel-load-failed = 暫時無法載入結果，請重試。
panel-retry = 重試
panel-refresh = 重新整理
panel-check-boundaries = 部分結果，請核對文獻分段
panel-review-failed = 複核未完成，保留本地識別結果。
panel-edits-preserved = 已保留編輯後的清單：重新整理結果中部分引用無法唯一符合
panel-actions = 更多
panel-fetch-fresh = 重新取得 · 跳過快取
panel-from-page = 從 PDF 目前頁向前解析
panel-export-text = 複製清單 · 純文字
panel-export-markdown = 複製清單 · Markdown
panel-export-csv = 複製清單 · CSV
citations-empty = 該資料來源暫未返回被引文獻。
citations-ready = 點選下方按鈕，取得引用本文的文獻。
panel-partial = 部分結果
panel-pdf-pending = 已有結果 · PDF 仍在載入
related-empty = 暫無相關文獻，點選重新整理取得推薦。
related-empty-result = 目前來源暫無推薦文獻。
related-partial-empty = 已回應來源暫無推薦，其他來源暫不可用。
popup-detail-label = 文獻詳情
popup-translate-failed = 翻譯失敗
popup-publication-label = 發表資訊
popup-notes-label = 備註
popup-abstract-label = 摘要
popup-citation-label = 原始引文
popup-copy = 複製
popup-copy-tip = 複製完整文字
popup-translate = 翻譯
popup-translating = 翻譯中…
popup-original = 原文
popup-sources-label = 資訊來源
graph-nodes = 個節點
popup-first-authors-label = 第一作者
popup-corresponding-authors-label = 通訊作者
popup-link-pdf = 閱讀全文
popup-fulltext-tip = 開啟可用的全文
popup-link-doi = 論文頁面
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-link-zotero = 在 Zotero 中檢視
popup-open-reader = 在 Zotero 閱讀器中開啟
popup-cited-count = 被引 { $count } 次
popup-reference-count = 參考文獻 { $count } 篇
popup-first-listed-author-label = 首位作者
popup-last-listed-author-label = 末位作者
popup-cofirst-authors-label = 共同第一作者
popup-cocorresponding-authors-label = 共同通訊作者
popup-abstract-source = 摘要來自 { $source }

popup-rank = 期刊評價
panel-help = 操作說明
panel-help-close = 關閉操作說明
panel-help-body = 按一下複製 · 長按編輯 · 停留檢視詳情
    { $key } + 按一下在文獻庫中定位或線上開啟
api-pending = 待儲存
api-saved = 已儲存
api-unsaved = 未儲存
api-unverified = 尚未驗證
api-testing = 正在驗證…
api-passed = 驗證通過
api-invalid = 金鑰無效或無訪問權限
api-limited = 請求受限或額度不足
api-configuration = 請檢查模型和介面位址
api-network = 連線失敗，請稍後重試
api-unexpected = 回應異常，請檢查配置和輸出格式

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
