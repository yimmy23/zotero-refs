item-section-references-head-text =
    .label = 参考文献
item-section-references-sidenav-tooltip =
    .tooltiptext = 参考文献
item-section-citations-head-text =
    .label = 被引用
item-section-citations-sidenav-tooltip =
    .tooltiptext = このアイテムを引用している文献
item-section-related-head-text =
    .label = おすすめの論文
item-section-related-sidenav-tooltip =
    .tooltiptext = おすすめの論文
item-section-graph-head-text =
    .label = 引用グラフ
item-section-graph-sidenav-tooltip =
    .tooltiptext = このアイテムの引用グラフ

panel-count-suffix = 件の参考文献
panel-no-source = 参考文献の情報源がありません — リーダーで PDF を開くか、アイテムに DOI / arXiv / PMID を追加してください
panel-api-fail = Web API から参考文献が見つかりませんでした
panel-copy-all-done = すべての参考文献をコピーしました
panel-copy-all-tip = ダブルクリックですべての参考文献をコピー
panel-refresh-tip = クリック：更新 · 長押し：キャッシュを使わず再取得 · Ctrl+クリック：現在のページから解析（学位論文）
panel-parsing = PDF を解析中…
panel-requesting = 参考文献を取得中…
panel-copied = コピーしました
popup-source-local = ローカル（引用文から解析）
panel-import-all = すべてインポート
panel-import-all-tip = すべて（または絞り込んだ）参考文献をライブラリに取り込み、関連アイテムとしてリンクします
panel-export-tip = リストをコピー — クリック：プレーンテキスト · Ctrl+クリック：Markdown · Shift+クリック：CSV
panel-export-done = 参考文献をコピーしました
panel-search-placeholder = 参考文献を絞り込む…
panel-cached = キャッシュ
row-api-only-tip = オンラインのみで検出 — PDF に印刷された項目と一致しません

citations-count-suffix = 件の引用
citations-load-more = さらに読み込む
citations-load = 引用している論文を読み込む

related-count-suffix = 件の関連論文
related-refresh = 更新
related-search-placeholder = 関連論文を絞り込む…
related-refresh-tip = 新しいおすすめを取得
related-manual = Zotero でリンク済み
related-manual-tip = 手動で登録された既存の関連付けです。アルゴリズムによる推薦ではありません。
related-source-rank = { $source } #{ $rank }
related-ranking = 総合おすすめ · { $sources }
related-ranking-tip = 各情報源のリスト順位を逆順位融合で統合しています。順位や並び順は類似確率やエビデンスの質を示すものではありません。被引用数による重み付けはありません。
related-loading-more = 他の情報源を読み込み中 · { $sources }
related-partial = 一部のおすすめ · { $sources }
related-no-identifier = オンラインのおすすめを表示するには DOI、PMID、arXiv ID のいずれかを追加してください。

graph-loading = 引用グラフを作成中…
graph-unavailable = 引用グラフを表示できません。DOI / PMID を確認するか、もう一度お試しください。
graph-rebuild = 再作成

menu-references =
    .label = 参考文献
menu-fetch-refs =
    .label = 参考文献を取得してキャッシュ
menu-import-refs =
    .label = すべての参考文献をインポート
menu-copy-refs =
    .label = 参考文献をコピー

graph-legend-origin = この論文
graph-legend-reference = 参考文献
graph-legend-citation = 引用している文献
graph-legend-related = OpenAlex のおすすめ
graph-legend-hint = 塗りつぶし：ライブラリ内 · 矢印：引用
graph-legend-edge-tip = 塗りつぶしのノード：ライブラリ内。矢印：引用元 → 引用先。破線：OpenAlex のおすすめ（確認済みの引用ではありません）。細線：書誌結合（共通の参考文献）。

import-confirm = { $count } 件の参考文献をライブラリに取り込み、このアイテムに関連付けますか？添付ファイルは Zotero の設定に従ってダウンロードされます。途中で止めるには進行状況ウィンドウをクリックしてください。
import-cancel-hint = ここをクリックして中止
import-stopping = 停止中——現在の文献の処理を完了しています…
import-cancelled = 中止しました — { $ok } 件を取り込み、{ $left } 件は未処理
import-finished = { $ok } 件を取り込み、関連付けました
import-failed = { $count } 件を取り込めませんでした：
import-failed-more = … ほか { $count } 件

row-tip = クリック：コピー · 長押し：編集 · Ctrl/⌘+クリック：ライブラリで表示またはオンラインで開く · ホバー：詳細
row-tip-readonly = クリック：コピー · Ctrl/⌘+クリック：ライブラリで表示またはオンラインで開く · ホバー：詳細
row-import-tip = ライブラリに取り込み、このアイテムに関連付ける · Ctrl/⌘+クリック：コレクションを選択
row-relate-tip = ライブラリ内の既存アイテムを関連付ける · Ctrl/⌘+クリック：コレクションを選択
row-unlink-tip = 関連付けを解除（アイテムはライブラリに残ります）
row-details = 詳細
row-details-tip = 詳細を開く · 引用文で Alt+Enter · Escape で戻る
retracted-badge = 撤回済み
retracted-tip = OpenAlex / PubMed で撤回済みとされています
retracted-import-confirm = この文献は撤回済みとされています。それでもインポートしますか？
citations-filter-placeholder = 引用している文献を絞り込む…
graph-menu-import = ライブラリに取り込んで関連付ける
graph-menu-locate = ライブラリに表示
graph-menu-open-doi = DOI を開く
graph-menu-pubmed = PubMed で開く
graph-menu-scholar = Google Scholar で検索
graph-menu-copy = 引用をコピー
graph-menu-recenter = この文献を中心にグラフを再表示
graph-back-home = このアイテムに戻る
graph-centered-on = グラフの中心：
popup-import = + インポート

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = 被引用回数（{ $source }）
tag-refcount-tip = 参考文献数（{ $source }）
tag-download-tip = CNKI のダウンロード数
tag-oa-tip = オープンアクセス（{ $status }）
tag-oa-pdf-tip = オープンアクセスの PDF 全文
tag-scholar-tip = このタイトルを Google Scholar で検索
tag-pubmed-search-tip = このタイトルを PubMed で検索
popup-untitled = 文献

# source-badge tooltips
source-tip-pdf = PDF のテキスト層から解析
source-tip-crossref = Crossref — DOI の公式登録機関のメタデータ
source-tip-semanticscholar = Semantic Scholar — Allen Institute for AI の AI 研究ツール
source-tip-openalex = OpenAlex — 完全にオープンな学術文献カタログ
source-tip-pubmed = PubMed — NLM の生物医学文献
source-tip-unpaywall = Unpaywall — オープンアクセスの状況
source-tip-readpaper = ReadPaper — 論文閲覧プラットフォーム
source-tip-connectedpapers = Connected Papers — 学術論文の視覚的探索
source-tip-cnki = CNKI — 中国知網（中国の学術情報基盤）
source-tip-arxiv = arXiv — オープンアクセスのプレプリントアーカイブ
source-tip-zotero = この文献は Zotero ライブラリにあります

# progress-window headlines / lines
progress-refs = 参考文献
progress-refs-local = [ローカル] 参考文献
progress-refs-pending = [保留中] 参考文献
progress-refs-done = [完了] 参考文献
progress-refs-fail = [失敗] 参考文献
progress-searching-url = URL を検索中
progress-no-url = URL が見つかりません
progress-importing = 文献をインポート中
progress-import-done = [完了] インポート
progress-import-fail = [失敗] インポート
progress-unlinking = 関連付けを解除中
progress-unlinked = 解除しました
panel-requesting-source = { $source } から参考文献を取得中…
importer-search-doi = DOI を検索中
importer-importing = インポート中
importer-create = アイテムを作成中
parser-read-text = テキストを読み取り
parser-analyze = レイアウトを解析
parser-review = 参考文献の区切りを確認中…
parser-done = 完了
graph-status-lookup = OpenAlex で文献を検索中…
graph-status-refs = { $count } 件の参考文献を読み込み中…
graph-status-citing = 引用している文献を読み込み中…
graph-status-related = 関連文献を読み込み中…
graph-status-match = ライブラリと照合中…
graph-status-edges = リンクを作成中…
graph-status-ready = グラフの準備完了：ノード { $nodes }、リンク { $edges }

panel-clear-search = 絞り込みを解除
panel-no-matches = 条件に一致する論文がありません。キーワードを減らしてみてください。
panel-loading = 参考文献を読み込み中…
panel-ready = 更新すると、この論文の参考文献を読み込みます。
panel-empty = 参考文献が見つかりません。PDF を開くか、アイテムの DOI、PMID、arXiv ID を確認してから更新してください。
panel-not-found = オンラインの情報源にこのアイテムの参考文献がありません。識別子を確認するか、PDF を開いて更新してください。
panel-not-found-pdf = PDF にもオンラインにも参考文献リストが見つかりませんでした。
panel-load-failed = 結果を読み込めませんでした。もう一度お試しください。
panel-retry = 再試行
panel-refresh = 更新
panel-check-boundaries = 一部の結果です。参考文献の区切りを確認してください。
panel-review-failed = 確認を完了できませんでした。ローカルの結果を保持しました。
panel-edits-preserved = 編集済みのリストを保持しました：更新後に照合できない引用がありました
panel-actions = その他
panel-fetch-fresh = 再取得 · キャッシュを使わない
panel-from-page = PDF の現在のページから解析
panel-export-text = リストをプレーンテキストでコピー
panel-export-markdown = リストを Markdown でコピー
panel-export-csv = リストを CSV でコピー
citations-empty = この情報源からは引用文献が返されませんでした。
citations-ready = 下のボタンで、このアイテムを引用している論文を取得します。
panel-partial = 一部の結果
panel-pdf-pending = 取得済みの結果 · PDF を読み込み中
related-empty = 関連論文はまだありません。更新しておすすめを探してください。
related-empty-result = これらの情報源からのおすすめはありません。
related-partial-empty = 応答した情報源からのおすすめはなく、他の情報源は利用できません。
popup-detail-label = 文献の詳細
popup-translate-failed = 翻訳に失敗しました
popup-publication-label = 出版情報
popup-notes-label = ノート
popup-abstract-label = 抄録
popup-citation-label = 元の引用文
popup-copy = コピー
popup-copy-tip = 全文をコピー
popup-translate = 翻訳
popup-translating = 翻訳中…
popup-original = 原文
popup-sources-label = 情報源
graph-nodes = ノード
popup-first-authors-label = 筆頭著者
popup-corresponding-authors-label = 責任著者
popup-link-pdf = 全文
popup-fulltext-tip = 利用可能な全文を開く
popup-link-doi = 論文ページ
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-link-zotero = Zotero で表示
popup-open-reader = Zotero リーダーで開く
popup-cited-count = 被引用 { $count } 回
popup-reference-count = 参考文献 { $count } 件
popup-first-listed-author-label = 先頭の著者
popup-last-listed-author-label = 末尾の著者
popup-cofirst-authors-label = 共同筆頭著者
popup-cocorresponding-authors-label = 共同責任著者
popup-abstract-source = 抄録の出典：{ $source }

popup-rank = 雑誌の指標
panel-help = 操作のヒント
panel-help-close = 操作のヒントを閉じる
panel-help-body = クリックでコピー · 長押しで編集 · ホバーで詳細
    { $key } + クリックでライブラリに表示、またはオンラインで開く
api-pending = 保存待ち
api-saved = 保存しました
api-unsaved = 未保存
api-unverified = 未確認
api-testing = 確認中…
api-passed = 確認済み
api-invalid = キーが無効か、アクセスが拒否されました
api-limited = リクエスト数または割り当ての上限に達しました
api-configuration = モデルとエンドポイントを確認してください
api-network = 接続に失敗しました。後でもう一度お試しください。
api-unexpected = 予期しない応答です。設定と出力形式を確認してください。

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
