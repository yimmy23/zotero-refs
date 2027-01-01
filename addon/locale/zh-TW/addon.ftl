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
popup-translate-failed = 翻譯失敗
popup-abstract-label = 摘要
popup-citation-label = 原始引文
popup-copy = 複製
popup-translate = 翻譯
popup-translating = 翻譯中…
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
row-unnamed = 未能辨識題名，先照原文顯示
row-online-only = PDF 裡沒讀到，網路上查到 { $count } 條
row-working = 正在處理
row-held = 已在文獻庫
row-link = 與本文建立關聯
row-copy = 複製引文
row-more = 更多操作
row-edit = 更正這條引文
row-edit-hint = 按 Enter 儲存，按 Esc 取消
row-mentions = 本文內文引用了 { $count } 次
row-within = 文獻庫裡有 { $count } 篇引用它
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
do-follow = 查看它的引文
do-find-entry = 在 PDF 裡查看第 { $number } 條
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
tab-citations = 被引用
tab-related = 推薦
search = 搜尋
sort = 排序與篩選
close = 關閉
settings = 設定…
compact = 緊湊清單
loose = 找不到條目的更正（{ $count }）
loose-use =
    { $number ->
        [0] 用到選取的條目
       *[other] 用到第 { $number } 條
    }
loose-delete = 刪除這處更正
how-to = 使用方法
how-to-text = 按一下看詳情，按兩下開啟，按右鍵看全部操作。也可以用鍵盤：空白鍵看詳情，Enter 開啟，/ 搜尋。

# sort and filter
order-printed = 原文順序
order-usual = 預設順序
order-mentioned = 本文提到多的在前
order-cited = 被引多的在前
order-newest = 新的在前
only-absent = 只看尚未收錄的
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
do-reread-references = 重新讀取 PDF 與網路來源
do-reread-citations = 重新查詢誰引用了它
do-reread-related = 重新取得推薦
do-read-page = 從 PDF 目前頁往前讀

# the line below a list
foot-shown = 顯示 { $shown } / { $total }
show-all = 全部顯示
foot-seen = 已顯示 { $seen } 篇
foot-seen-of = 已顯示 { $seen } / { $total }
foot-all = 共 { $seen } 篇
foot-seen-some =
    { $total ->
        [0] 看過的 { $seen } 篇裡有 { $shown } 篇
       *[other] 前 { $seen } 篇裡有 { $shown } 篇，共 { $total } 篇
    }
show-more = 再看 { $count } 篇
show-more-unknown = 再看一些
busy-more = 正在載入…
foot-no-id = 填上 DOI 後還會有推薦
foot-silent = { $source } 沒有回應
related-own = 已建立關聯
cited-own = 文獻庫裡的（{ $count }）
cited-online = 網路上查到的
related-tip = 兩個來源都推薦的排在前面。先後不代表有多相似，也不代表品質高低。

# what is going on and what went wrong
busy-pdf = 正在讀 PDF，先顯示網路上查到的
busy-references = 正在讀取參考文獻
busy-citations = 正在查詢誰引用了它
busy-related = 正在取得推薦
failed-references = 網路上的來源沒有全部連上，先顯示已有的
failed-citations = 沒有連上，其餘的還沒取得
failed-related = 沒有連上推薦的來源
note-partial = 這份清單還沒讀全
note-unsure = 有些條目的分段不確定，請對照 PDF 核對
note-unreviewed = AI 沒有核對完，先用本機讀出的結果
note-loose = 你的 { $count } 處更正在這份清單裡找不到對應的條目，可以在「更多」裡處理

# when there is nothing to show
read-now = 現在讀取
fill-in-doi = 填寫 DOI
blank-unmatched = 沒有符合的文獻
blank-unmatched-words = { $count } 條裡沒找到「{ $words }」。
blank-unmatched-citations = 引用本文的文獻裡沒找到「{ $words }」。
blank-only-held = 這 { $count } 條都還沒有收進文獻庫。
blank-only-absent = 這 { $count } 條都已在文獻庫。
blank-only-reviews = 引用本文的文獻裡沒有查到綜述。
blank-references = 還沒有讀取參考文獻
blank-references-hint = 先讀 PDF，再查網路上的來源。
blank-offline = 連不上網路上的來源
blank-offline-hint = 請檢查網路，再試一次。
blank-nowhere = 找不到參考文獻
blank-nowhere-hint = PDF 和網路上都沒有。如果每章後面各有一份，請先翻到那一份的最後一頁。
blank-not-online = 網路上沒有這篇的參考文獻
blank-open-pdf = 開啟 PDF，可以從原文裡讀出來。
blank-read-pdf = 可以從 PDF 裡讀出來，不用開啟。
blank-add-pdf = 為它加上 PDF，就可以從原文裡讀出來。
blank-no-id-references = 還查不到它的參考文獻
blank-no-id-or-pdf = 填上 DOI、PMID 或 arXiv 編號，或者加上 PDF。
blank-no-id = 填上 DOI、PMID 或 arXiv 編號就能查詢。
blank-no-id-citations = 這篇沒有 DOI，查不到誰引用了它
blank-no-id-related = 這篇沒有 DOI，無法推薦
blank-citations = 還沒有查詢誰引用了它
blank-citations-hint = 先問 OpenAlex，它沒有結果再問 Semantic Scholar。
blank-offline-citations = 沒有連上，暫時不知道誰引用了它
blank-uncited = 沒有查到引用它的文獻
blank-uncited-hint = 以 { $source } 收錄的為準。
blank-related = 還沒有取得推薦
blank-related-hint = 綜合 OpenAlex 和 Semantic Scholar 的推薦。
blank-offline-related = 沒有連上，暫時沒有推薦
blank-unrelated = 沒有推薦的文獻

# details of a paper
card-authors = { $names } 等
card-translate-tip = { $key } + 按一下翻譯標題
card-cited = 被引
card-references = 參考文獻
card-mentions = 次內文引用
card-within = 篇庫內論文引用
card-notes = { $count } 條註解
card-asking = 正在查詢摘要…
card-from = 來自 { $source }
card-link = 建立關聯
card-page = 第 { $page } 頁
trail-own = 本文發表於 { $year }
trail-bar = { $years }：{ $count } 篇
trail-back = 回到上一篇
trail-empty = 還沒有選擇論文
trail-empty-hint = 在文獻庫裡選一篇，就能看到它建立在哪些工作上、之後誰引用了它。
trail-held = 已在文獻庫
trail-absent = 尚未收錄
trail-drag = 拖曳可以只看一段年份
trail-years = 只看 { $years } · 顯示全部年份
trail-undated = 有 { $count } 篇不知道年份，只在表格裡
trail-citers =
    { $count ->
        [0] 庫內沒有別的論文引用它
       *[other] 庫內有 { $count } 篇引用它
    }
trail-read = 已讀 { $count } 篇的清單
section-trail =
    .tooltiptext = 引文脈絡
blank-years = 這 { $count } 條都不在選取的年份裡。
snow-wish = 新年快樂
snow-hint = 請拍拍我
snow-off = 收起冬日小驚喜
