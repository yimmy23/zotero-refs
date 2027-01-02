panel-api-fail = 未能從網路 API 取得參考文獻
panel-copy-all-done = 已複製全部參考文獻
panel-parsing = 正在解析 PDF…
panel-requesting = 正在請求參考文獻…

related-manual = 已有關聯
related-source-rank = { $source } #{ $rank }

menu-references =
    .label = 參考文獻
menu-fetch-refs =
    .label = 抓取並快取參考文獻
menu-import-refs =
    .label = 匯入全部參考文獻
menu-copy-refs =
    .label = 複製參考文獻

import-confirm = 將 { $count } 條參考文獻匯入文獻庫並與本項目關聯？附件按 Zotero 設定自動下載。匯入過程中點選進度視窗可隨時停止。
import-cancel-hint = 點選此處停止
import-stopping = 正在停止——先處理完目前這一筆……
import-cancelled = 已停止——已匯入 { $ok } 條，其餘 { $left } 條未處理
import-finished = 已匯入並關聯 { $ok } 條
import-failed = { $count } 條未能匯入：
import-failed-more = ……另有 { $count } 條

retracted-badge = 已撤稿
retracted-tip = OpenAlex / PubMed 標記為已撤稿
retracted-import-confirm = 該文獻已被標記為撤稿，仍要匯入嗎？

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = 被引次數（{ $source } 統計）
tag-refcount-tip = 參考文獻數（{ $source } 統計）

# progress-window headlines / lines
progress-refs = 參考文獻
progress-refs-done = [完成] 參考文獻
panel-requesting-source = 正在請求 { $source } 參考文獻…
importer-search-doi = 正在查詢 DOI
importer-importing = 正在匯入
importer-create = 正在建立項目
parser-read-text = 讀取文字
parser-analyze = 分析版面
parser-review = 正在複核參考文獻分段…
parser-done = 完成

panel-partial = 部分結果
popup-detail-label = 文獻詳情
popup-abstract-label = 摘要
popup-citation-label = 原始引文
popup-copy = 複製
popup-translate = 翻譯
popup-original = 原文
popup-corresponding-authors-label = 通訊作者
popup-link-pdf = 閱讀全文
popup-link-doi = 論文頁面
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-last-listed-author-label = 末位作者
popup-cofirst-authors-label = 共同第一作者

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
row-cited = 被引 { $count }
row-unnamed = 未能辨識題名，暫按原文顯示
row-online-only = PDF 中未辨識，線上來源另有 { $count } 條
row-working = 正在處理
row-held = 已在文獻庫
row-link = 與本文建立關聯
row-copy = 複製引文
row-more = 更多操作
row-edit = 更正這條引文
row-edit-hint = 按 Enter 儲存，按 Esc 取消
row-mentions = 在本文內文中被引用 { $count } 次
row-within = 文獻庫中有 { $count } 篇引用了它
reading-unread = 未讀
reading-to-read = 待讀
reading-reading = 在讀
reading-read = 已讀
reading-not-reading = 不讀

# what can be done
do-add =
    { $count ->
        [1] 加入文獻庫
       *[other] 將 { $count } 篇加入文獻庫
    }
do-add-linked =
    { $count ->
        [1] 加入文獻庫並建立關聯
       *[other] 將 { $count } 篇加入文獻庫並建立關聯
    }
do-collection = 加入到分類
do-open-pdf = 開啟 PDF
do-read-pdf = 讀取 PDF
do-reveal = 在文獻庫中顯示
do-unlink =
    { $count ->
        [1] 取消關聯
       *[other] 取消 { $count } 篇的關聯
    }
do-follow = 查看它的引文脈絡
do-find-entry = 在 PDF 中定位第 { $number } 條
do-open-page = 開啟網頁
do-copy =
    { $count ->
        [1] 複製引文
       *[other] 複製 { $count } 條引文
    }
do-copy-words = 複製選取的文字
do-correct = 更正這條引文…

# notices
search-clear = 清空搜尋
notice-elsewhere = 《{ $paper }》：{ $text }
busy-adding = 正在加入文獻庫 { $done } / { $total }
busy-stopping = 正在停止，先完成這一篇
busy-undo = 正在復原
busy-page = 正在尋找它的網頁
stop = 停止
undo = 復原
retry = 重試
search-scholar = 在 Google Scholar 搜尋
done-added =
    { $count ->
        [1] 已加入 { $name }
       *[other] 已加入 { $count } 篇
    }
done-added-linked =
    { $count ->
        [1] 已加入 { $name } 並建立關聯
       *[other] 已加入 { $count } 篇並建立關聯
    }
done-linked =
    { $count ->
        [1] 已關聯 { $name }
       *[other] 已關聯 { $count } 篇
    }
done-unlinked =
    { $count ->
        [1] 已取消與 { $name } 的關聯
       *[other] 已取消 { $count } 篇的關聯
    }
done-partly = 加入了 { $added } 篇，{ $failed } 篇未成功
done-stopped = 已停止，加入了 { $added } 篇，還剩 { $left } 篇
show-failed = 查看這 { $count } 篇
failed-add =
    { $count ->
        [1] 未能加入 { $name }
       *[other] { $count } 篇都未能加入
    }
failed-page = 找不到 { $name } 的網頁
failed-action = 操作未成功，請再試一次
failed-because = { $text }：{ $reason }
failed-verification = 知網要求驗證，請幾分鐘後再試。

# asked before many papers are added at once
confirm-add-title = 將 { $count } 篇加入文獻庫？
confirm-add-yes = 加入 { $count } 篇
confirm-add =
    { $collections ->
        [0] 不會放進任何分類。
        [1] 會放進「{ $collection }」。
       *[other] 會放進 { $collections } 個分類。
    }
confirm-add-linked =
    { $collections ->
        [0] 會與本文建立關聯。
        [1] 會放進「{ $collection }」，並與本文建立關聯。
       *[other] 會放進本文所在的 { $collections } 個分類，並與本文建立關聯。
    }
confirm-add-files = PDF 依 Zotero 的設定下載。中途可以停止，已經加入的會保留。
confirm-add-retracted = 其中 { $count } 篇已撤稿。

# the section “Citation Trail” in the side pane
item-section-trail-head-text =
    .label = 引文脈絡
item-section-trail-sidenav-tooltip =
    .tooltiptext = 引文脈絡
section-refresh =
    .tooltiptext = 重新讀取
section-more =
    .tooltiptext = 更多
trail = 引文脈絡
tab-references = 參考文獻
tab-citations = 施引文獻
tab-related = 推薦文獻
search = 搜尋
sort = 排序與篩選
close = 關閉
settings = 設定…
compact = 緊湊清單
loose = 找不到條目的更正（{ $count }）
loose-use =
    { $number ->
        [0] 套用到選取的條目
       *[other] 套用到第 { $number } 條
    }
loose-delete = 刪除這處更正
how-to = 使用方法
how-to-text = 按一下看詳情，按兩下開啟，按右鍵看全部操作。也可以用鍵盤：空白鍵看詳情，Enter 開啟，/ 搜尋。

# sort and filter
order-printed = 原文順序
order-usual = 預設順序
order-mentioned = 按文中引用次數由多到少
order-cited = 按被引次數由多到少
order-newest = 按年份由新到舊
only-absent = 只看未在文獻庫的
only-held = 只看已在文獻庫的
only-reviews = 只看綜述
clear-filter = 清除篩選
search-list = 在 { $count } 條裡搜尋
search-citations = 在全部 { $count } 篇裡搜尋
search-papers = 搜尋題名與摘要

# what can be done with a whole list
do-add-all =
    { $count ->
        [0] 全部加入文獻庫
       *[other] 全部加入文獻庫（{ $count } 篇）…
    }
do-copy-list = 複製整份清單
do-copy-shown = 複製顯示的 { $count } 條
copy-text = 純文字
copy-markdown = Markdown
copy-csv = CSV
done-copied = 已複製 { $count } 條
do-reread-references = 重新讀取 PDF 與線上來源
do-reread-citations = 重新查詢施引文獻
do-reread-related = 重新取得推薦文獻
do-read-page = 從 PDF 目前頁向前讀取

# the line below a list
foot-shown = 顯示 { $shown } / { $total }
show-all = 全部顯示
foot-seen = 已顯示 { $seen } 篇
foot-seen-of = 已顯示 { $seen } / { $total }
foot-all = 共 { $seen } 篇
foot-seen-some =
    { $total ->
        [0] 已載入的 { $seen } 篇中有 { $shown } 篇
       *[other] 前 { $seen } 篇中有 { $shown } 篇，共 { $total } 篇
    }
show-more = 再顯示 { $count } 篇
show-more-unknown = 顯示更多
busy-more = 正在載入…
foot-no-id = 填寫 DOI 後可以取得更多推薦
foot-silent = { $source } 未回應
related-own = 已建立關聯
cited-own = 文獻庫中的（{ $count }）
cited-online = 線上查到的
related-tip = 兩個來源都推薦的排在前面。先後不代表有多相似，也不代表品質高低。

# what is going on and what went wrong
busy-pdf = 正在讀取 PDF，先顯示線上來源的結果
busy-references = 正在讀取參考文獻
busy-citations = 正在查詢施引文獻
busy-related = 正在取得推薦文獻
failed-references = 部分線上來源未回應，先顯示已有結果
failed-citations = 連線失敗，其餘結果尚未載入
failed-related = 推薦來源未回應
note-partial = 這份清單尚未讀取完整
note-unsure = 部分條目的分段可能有誤，請對照 PDF 核對
note-unreviewed = AI 核對未完成，暫時使用本機辨識的結果
note-loose = 你的 { $count } 處更正在這份清單中沒有對應條目，可以在「更多」中處理
note-unsaved = 這處更正沒有儲存：檔案 { $file } 無法讀寫，或來自較新版本的 Refs

# when there is nothing to show
read-now = 立即讀取
fill-in-doi = 填寫 DOI
blank-unmatched = 沒有符合的文獻
blank-unmatched-words = { $count } 條中沒有找到「{ $words }」。
blank-unmatched-citations = 施引文獻中沒有找到「{ $words }」。
blank-only-held = 這 { $count } 條都未在文獻庫。
blank-only-absent = 這 { $count } 條都已在文獻庫。
blank-only-reviews = 施引文獻中沒有綜述。
blank-references = 尚未讀取參考文獻
blank-references-hint = 先讀取 PDF，再查詢線上來源。
blank-offline = 無法連線到線上來源
blank-offline-hint = 請檢查網路後重試。
blank-nowhere = 找不到參考文獻
blank-nowhere-hint = PDF 和線上來源中都沒有。如果每章各有一份參考文獻，請先翻到其中一份的最後一頁。
blank-not-online = 線上來源沒有這篇文獻的參考文獻
blank-open-pdf = 開啟 PDF 後可以從原文讀取。
blank-read-pdf = 可以直接從 PDF 讀取，無需開啟。
blank-add-pdf = 加入 PDF 後可以從原文讀取。
blank-no-id-references = 暫時無法查詢參考文獻
blank-no-id-or-pdf = 請填寫 DOI、PMID 或 arXiv 編號，或加入 PDF。
blank-no-id = 填寫 DOI、PMID 或 arXiv 編號後即可查詢。
blank-no-id-citations = 這篇文獻沒有 DOI，無法查詢施引文獻
blank-no-id-related = 這篇文獻沒有 DOI，無法取得推薦文獻
blank-citations = 尚未查詢施引文獻
blank-citations-hint = 先查詢 OpenAlex，沒有結果時再查詢 Semantic Scholar。
blank-offline-citations = 連線失敗，暫時無法查詢施引文獻
blank-uncited = 未查到施引文獻
blank-uncited-hint = 以 { $source } 的收錄為準。
blank-related = 尚未取得推薦文獻
blank-related-hint = 綜合 OpenAlex 和 Semantic Scholar 的推薦。
blank-offline-related = 連線失敗，暫時無法取得推薦文獻
blank-unrelated = 沒有推薦文獻

# details of a paper
card-authors = { $names } 等
card-mentions = 文中 { $count } 次
card-within = 文獻庫內 { $count } 篇
card-first = 一作
card-corresponding = 通訊
card-last = 末位
card-translate-title = 翻譯題名
card-translating-title = 正在翻譯題名…
card-translated-by = 譯文來自 { $source }
card-translate-tip = { $key } + 按一下：翻譯題名，或隱藏、顯示譯文
card-unfold = 展開，還有 { $count } 行
card-fold = 收合
translate-microsoft = Microsoft 翻譯
translate-waiting = 等待 { $source } 回應，{ $seconds } 秒
translate-thinking = 已連上 { $source }，正在準備譯文，{ $seconds } 秒
translate-receiving = { $source } 正在翻譯，已譯 { $count } 字，{ $seconds } 秒
translate-slow = { $source } 還沒有給出譯文，已等 { $seconds } 秒
translate-stalled = { $source } 已 { $seconds } 秒沒有新內容，已譯 { $count } 字
translate-swapped = 首選的翻譯服務沒有譯成，已改用 { $source }。
translate-same = 原文已經是這種語言，不需要翻譯。
translate-stopped = 已停止翻譯。
translate-busy = 翻譯服務忙碌中，請稍後再試。
translate-failed = 沒有譯成。請檢查網路，或換一個翻譯服務。
translate-stop = 停止
translate-switch = 改用 Microsoft 翻譯
translate-again = 重新翻譯
translate-with = 用 { $source } 翻譯
card-notes = { $count } 條註解
card-asking = 正在查詢摘要…
card-from = 來自 { $source }
card-link = 建立關聯
trail-back = 返回上一篇
trail-empty = 尚未選擇文獻
trail-empty-hint = 在文獻庫中選擇一篇文獻，即可查看它引用了哪些文獻、後來又被哪些文獻引用。
trail-held = 已在文獻庫
trail-absent = 未在文獻庫
trail-view = 畫法
trail-stars = 星圖
trail-arcs = 弧線
trail-axis = 被引次數
trail-size-links = 點越大，圖中引用它的文獻越多
trail-size-mentions = 點越大，文中引用次數越多
trail-arc = 每條弧線表示一次引用
trail-linked = 圖中有 { $count } 篇引用它
trail-uncounted = 被引次數未知
trail-ask-links = 查詢文獻之間的引用關係
trail-drag = 拖曳可選擇年份範圍
trail-years = 僅顯示 { $years } · 顯示全部年份
trail-undated = { $count } 篇缺少年份，僅在清單中顯示
trail-citers =
    { $count ->
        [0] 文獻庫中沒有其他文獻引用它
       *[other] 文獻庫中有 { $count } 篇引用了它
    }
trail-read = 基於 { $count } 篇已讀取的參考文獻清單
section-trail =
    .tooltiptext = 引文脈絡
blank-years = 所選年份內沒有文獻（共 { $count } 條）。
snow-wish = 新年快樂
snow-hint = 請拍拍我
snow-off = 收起冬日小驚喜
