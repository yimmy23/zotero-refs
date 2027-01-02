panel-api-fail = Web API から参考文献が見つかりませんでした
panel-copy-all-done = すべての参考文献をコピーしました
panel-parsing = PDF を解析中…
panel-requesting = 参考文献を取得中…

related-manual = Zotero でリンク済み
related-source-rank = { $source } #{ $rank }

menu-references =
    .label = 参考文献
menu-fetch-refs =
    .label = 参考文献を取得してキャッシュ
menu-import-refs =
    .label = すべての参考文献をインポート
menu-copy-refs =
    .label = 参考文献をコピー

import-confirm = { $count } 件の参考文献をライブラリに取り込み、このアイテムに関連付けますか？添付ファイルは Zotero の設定に従ってダウンロードされます。途中で止めるには進行状況ウィンドウをクリックしてください。
import-cancel-hint = ここをクリックして中止
import-stopping = 停止中——現在の文献の処理を完了しています…
import-cancelled = 中止しました — { $ok } 件を取り込み、{ $left } 件は未処理
import-finished = { $ok } 件を取り込み、関連付けました
import-failed = { $count } 件を取り込めませんでした：
import-failed-more = … ほか { $count } 件

retracted-badge = 撤回済み
retracted-tip = OpenAlex / PubMed で撤回済みとされています
retracted-import-confirm = この文献は撤回済みとされています。それでもインポートしますか？

# chip tooltips — one unified label per concept, never a raw API field name
tag-cited-tip = 被引用回数（{ $source }）
tag-refcount-tip = 参考文献数（{ $source }）

# progress-window headlines / lines
progress-refs = 参考文献
progress-refs-done = [完了] 参考文献
panel-requesting-source = { $source } から参考文献を取得中…
importer-search-doi = DOI を検索中
importer-importing = インポート中
importer-create = アイテムを作成中
parser-read-text = テキストを読み取り
parser-analyze = レイアウトを解析
parser-review = 参考文献の区切りを確認中…
parser-done = 完了

panel-partial = 一部の結果
popup-detail-label = 文献の詳細
popup-abstract-label = 抄録
popup-citation-label = 元の引用文
popup-copy = コピー
popup-translate = 翻訳
popup-original = 原文
popup-corresponding-authors-label = 責任著者
popup-link-pdf = 全文
popup-link-doi = 論文ページ
popup-link-pubmed = PubMed
popup-link-scholar = Google Scholar
popup-last-listed-author-label = 末尾の著者
popup-cofirst-authors-label = 共同筆頭著者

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
row-cited = 被引用 { $count }
row-unnamed = 題名を認識できないため、原文のまま表示
row-online-only = PDF になく、オンラインでのみ見つかった文献：{ $count } 件
row-working = 処理中…
row-held = ライブラリにあり
row-link = この論文に関連付ける
row-copy = 引用をコピー
row-more = その他の操作
row-edit = この引用を修正
row-edit-hint = Enter で保存、Esc で取り消し
row-mentions = この論文の本文で { $count } 回引用
row-within = ライブラリ内の { $count } 件が引用
reading-unread = 未読
reading-to-read = これから読む
reading-reading = 読書中
reading-read = 既読
reading-not-reading = 読まない

# what can be done
do-add =
    { $count ->
        [1] ライブラリに追加
       *[other] { $count } 件をライブラリに追加
    }
do-add-linked =
    { $count ->
        [1] ライブラリに追加して関連付ける
       *[other] { $count } 件を追加して関連付ける
    }
do-collection = コレクションに追加
do-open-pdf = PDF を開く
do-read-pdf = PDF を読み取る
do-reveal = ライブラリで表示
do-unlink =
    { $count ->
        [1] 関連付けを解除
       *[other] { $count } 件の関連付けを解除
    }
do-follow = この論文の引用をたどる
do-find-entry = PDF で { $number } 番を表示
do-open-page = ウェブページを開く
do-copy =
    { $count ->
        [1] 引用をコピー
       *[other] { $count } 件の引用をコピー
    }
do-copy-words = 選択したテキストをコピー
do-correct = この引用を修正…

# notices
search-clear = 検索をクリア
notice-elsewhere = 「{ $paper }」：{ $text }
busy-adding = ライブラリに追加中 { $done } / { $total }
busy-stopping = この文献が終わりしだい停止します
busy-undo = 元に戻しています
busy-page = ウェブページを検索中
stop = 停止
undo = 元に戻す
retry = 再試行
search-scholar = Google Scholar で検索
done-added =
    { $count ->
        [1] { $name } を追加しました
       *[other] { $count } 件を追加しました
    }
done-added-linked =
    { $count ->
        [1] { $name } を追加し、関連付けました
       *[other] { $count } 件を追加し、関連付けました
    }
done-linked =
    { $count ->
        [1] { $name } を関連付けました
       *[other] { $count } 件を関連付けました
    }
done-unlinked =
    { $count ->
        [1] { $name } との関連付けを解除しました
       *[other] { $count } 件の関連付けを解除しました
    }
done-partly = { $added } 件を追加、{ $failed } 件は失敗
done-stopped = 停止しました：{ $added } 件を追加、残り { $left } 件
show-failed = この { $count } 件を表示
failed-add =
    { $count ->
        [1] { $name } を追加できませんでした
       *[other] { $count } 件とも追加できませんでした
    }
failed-page = { $name } のウェブページが見つかりません
failed-action = うまくいきませんでした。もう一度お試しください。
failed-because = { $text }：{ $reason }
failed-verification = CNKI が認証を求めています。数分後にもう一度お試しください。

# asked before many papers are added at once
confirm-add-title = { $count } 件をライブラリに追加しますか？
confirm-add-yes = { $count } 件を追加
confirm-add =
    { $collections ->
        [0] どのコレクションにも入りません。
        [1] 「{ $collection }」に入ります。
       *[other] { $collections } 個のコレクションに入ります。
    }
confirm-add-linked =
    { $collections ->
        [0] この論文に関連付けられます。
        [1] 「{ $collection }」に入り、この論文に関連付けられます。
       *[other] この論文がある { $collections } 個のコレクションに入り、この論文に関連付けられます。
    }
confirm-add-files = PDF は Zotero の設定に従ってダウンロードされます。いつでも停止でき、追加済みのものは残ります。
confirm-add-retracted = うち撤回済み：{ $count } 件。

# the section “Citation Trail” in the side pane
item-section-trail-head-text =
    .label = 引用の流れ
item-section-trail-sidenav-tooltip =
    .tooltiptext = 引用の流れ
section-refresh =
    .tooltiptext = 読み取り直す
section-more =
    .tooltiptext = その他
trail = 引用の流れ
tab-references = 参考文献
tab-citations = 被引用
tab-related = おすすめ
search = 検索
sort = 並べ替えと絞り込み
close = 閉じる
settings = 設定…
compact = コンパクトなリスト
loose = 該当する項目のない修正（{ $count }）
loose-use =
    { $number ->
        [0] 選択した項目に使う
       *[other] { $number } 番の項目に使う
    }
loose-delete = この修正を削除
how-to = 使い方
how-to-text = クリックで詳細、ダブルクリックで開く、右クリックでその他の操作。キーボードでは、Space で詳細、Enter で開く、/ で検索。

# sort and filter
order-printed = 原文の順
order-usual = 標準の順
order-mentioned = 本文での引用が多い順
order-cited = 被引用が多い順
order-newest = 新しい順
only-absent = ライブラリにない文献のみ
only-held = ライブラリにある文献のみ
only-reviews = レビューのみ
clear-filter = 絞り込みを解除
search-list = この { $count } 件から検索
search-citations = 全 { $count } 件から検索
search-papers = 題名と抄録を検索

# what can be done with a whole list
do-add-all =
    { $count ->
        [0] すべてライブラリに追加
       *[other] すべてライブラリに追加（{ $count } 件）…
    }
do-copy-list = リスト全体をコピー
do-copy-shown = 表示中の { $count } 件をコピー
copy-text = プレーンテキスト
copy-markdown = Markdown
copy-csv = CSV
done-copied = { $count } 件の引用をコピーしました
do-reread-references = PDF とウェブを読み取り直す
do-reread-citations = 引用している論文を調べ直す
do-reread-related = おすすめを取得し直す
do-read-page = PDF の現在のページからさかのぼって読む

# the line below a list
foot-shown = { $total } 件中 { $shown } 件を表示
show-all = すべて表示
foot-seen = { $seen } 件を表示
foot-seen-of = { $total } 件中 { $seen } 件を表示
foot-all = 全 { $seen } 件
foot-seen-some =
    { $total ->
        [0] これまでの { $seen } 件中 { $shown } 件
       *[other] 最初の { $seen } 件中 { $shown } 件、全 { $total } 件
    }
show-more = さらに { $count } 件を表示
show-more-unknown = さらに表示
busy-more = 読み込み中…
foot-no-id = DOI を入力すると、おすすめも表示されます
foot-silent = { $source } から応答がありません
related-own = Zotero で関連付け済み
cited-own = ライブラリ内（{ $count }）
cited-online = オンラインで見つかったもの
related-tip = 両方の情報源が勧めるものが先に並びます。順序は類似度や質を示すものではありません。

# what is going on and what went wrong
busy-pdf = PDF を読み取り中。先にウェブの結果を表示しています
busy-references = 参考文献を読み取り中
busy-citations = 引用している論文を調べています
busy-related = おすすめを取得中
failed-references = 応答のない情報源があります。これまでに分かったものを表示しています。
failed-citations = 接続できません。残りはまだ取得できていません。
failed-related = おすすめの情報源から応答がありません
note-partial = このリストはまだ完全ではありません
note-unsure = 区切りが正しくない項目があるかもしれません。PDF と見比べてください。
note-unreviewed = AI による確認が終わりませんでした。このコンピューターで読み取った結果を表示しています。
note-loose = 修正のうち { $count } 件は、このリストに該当する項目がありません。「その他」から確認できます。
note-unsaved = 修正を保存できませんでした。ファイル { $file } に書き込めないか、より新しい Refs で作成されています。

# when there is nothing to show
read-now = 今すぐ読み取る
fill-in-doi = DOI を入力
blank-unmatched = 一致する文献がありません
blank-unmatched-words = { $count } 件の中に「{ $words }」は見つかりません。
blank-unmatched-citations = この論文を引用する文献に「{ $words }」は見つかりません。
blank-only-held = この { $count } 件はまだライブラリにありません。
blank-only-absent = この { $count } 件はすべてライブラリにあります。
blank-only-reviews = この論文を引用する文献にレビューは見つかりませんでした。
blank-references = 参考文献はまだ読み取っていません
blank-references-hint = まず PDF を読み取り、次にオンラインの情報源を調べます。
blank-offline = オンラインの情報源に接続できません
blank-offline-hint = 接続を確認して、もう一度お試しください。
blank-nowhere = 参考文献が見つかりません
blank-nowhere-hint = PDF にもウェブにもありません。章ごとにリストがある場合は、先にそのリストの最後のページを開いてください。
blank-not-online = この論文の参考文献はオンラインにありません
blank-open-pdf = PDF を開くと、論文から読み取れます。
blank-read-pdf = PDF から読み取れます。開く必要はありません。
blank-add-pdf = PDF を添付すると、論文から読み取れます。
blank-no-id-references = 参考文献をまだ調べられません
blank-no-id-or-pdf = DOI、PMID、arXiv ID のいずれかを入力するか、PDF を添付してください。
blank-no-id = DOI、PMID、arXiv ID のいずれかを入力すると調べられます。
blank-no-id-citations = DOI がないため、引用している論文を調べられません
blank-no-id-related = DOI がないため、おすすめを表示できません
blank-citations = 引用している論文はまだ調べていません
blank-citations-hint = まず OpenAlex を調べ、結果がなければ Semantic Scholar を調べます。
blank-offline-citations = 接続できないため、引用している論文は不明です
blank-uncited = 引用している論文は見つかりませんでした
blank-uncited-hint = { $source } の収録内容に基づきます。
blank-related = おすすめはまだ取得していません
blank-related-hint = OpenAlex と Semantic Scholar によるものです。
blank-offline-related = 接続できないため、おすすめはありません
blank-unrelated = おすすめの文献はありません

# details of a paper
card-authors = { $names } ほか
card-mentions = 本文中 { $count } 回
card-within = ライブラリ内 { $count } 件
card-first = 筆頭
card-corresponding = 責任
card-last = 末尾
card-translate-title = 題名を翻訳
card-translating-title = 題名を翻訳中…
card-translated-by = 翻訳：{ $source }
card-translate-tip = { $key } + クリックで題名を翻訳、または訳文の表示を切り替え
card-unfold = すべて表示（残り { $count } 行）
card-fold = 折りたたむ
translate-microsoft = Microsoft 翻訳
translate-waiting = { $source } の応答待ち、{ $seconds } 秒
translate-thinking = { $source } が訳文を準備中、{ $seconds } 秒
translate-receiving = { $source } が翻訳中、{ $count } 文字、{ $seconds } 秒
translate-slow = { $source } からまだ訳文が届きません、{ $seconds } 秒経過
translate-stalled = { $source } から { $seconds } 秒間続きが届いていません、ここまで { $count } 文字
translate-swapped = 最初の翻訳サービスで訳せなかったため、{ $source } を使いました。
translate-same = すでにこの言語で書かれています。
translate-stopped = 翻訳を停止しました。
translate-busy = 翻訳サービスが混み合っています。しばらくしてからお試しください。
translate-failed = 翻訳できませんでした。接続を確認するか、別のサービスを選んでください。
translate-stop = 停止
translate-switch = Microsoft 翻訳を使う
translate-again = 翻訳し直す
translate-with = { $source } で翻訳
card-notes = { $count } 件の注釈
card-asking = 抄録を検索中…
card-from = 出典：{ $source }
card-link = 関連付ける
trail-back = 前の論文に戻る
trail-empty = 論文が選択されていません
trail-empty-hint = ライブラリで論文を選ぶと、何に基づいているか、誰が引用しているかが分かります。
trail-held = ライブラリにあり
trail-absent = ライブラリになし
trail-view = 表示
trail-stars = 星図
trail-arcs = 弧
trail-axis = 被引用数
trail-size-links = 点が大きいほど、図中のより多くの文献に引用されています
trail-size-mentions = 点が大きいほど、本文中で引用される回数が多くなります
trail-arc = 弧 1 本が 1 件の引用を表します
trail-linked = 図中の { $count } 件が引用
trail-uncounted = 被引用数不明
trail-ask-links = 文献間の引用関係を調べる
trail-drag = ドラッグして一部の年だけを表示
trail-years = { $years } のみ · すべての年を表示
trail-undated = { $count } 件は年が不明で、表にのみ表示
trail-citers =
    { $count ->
        [0] ライブラリ内にこの論文を引用する文献はありません
       *[other] ライブラリ内の { $count } 件がこの論文を引用
    }
trail-read = { $count } 件のリストを読み取り済み
section-trail =
    .tooltiptext = 引用の流れ
blank-years = この { $count } 件に、選択した年のものはありません。
snow-wish = 明けましておめでとうございます
snow-hint = ぽんぽんしてね
snow-off = 冬のお楽しみをしまう
