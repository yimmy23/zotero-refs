pref-autoRefresh =
    .label = アイテムの表示時に参考文献を自動取得
pref-notAutoRefreshItemTypes = 対象外にするアイテムの種類
pref-preLoadingPageNum = 先読みする PDF 末尾のページ数
pref-savePDFReferences =
    .label = PDF から解析した参考文献をキャッシュする
pref-saveAPIReferences =
    .label = Web API から取得した参考文献をキャッシュする

pref-showPopup =
    .label = 参考文献にマウスを重ねたときにカードを表示
pref-popupDelay = 表示までの時間（ミリ秒）
pref-popupRemoveDelay = 非表示までの時間（ミリ秒）
pref-ctrlClickTranslate =
    .label = カードで題名と抄録の翻訳を使えるようにする
pref-translateTitles =
    .label = ポインターを止めると題名を自動で翻訳
pref-translateService = 翻訳サービス
pref-translate-auto = 自動
pref-translate-plugin = Translate for Zotero のみ
pref-translate-microsoft = Microsoft 翻訳のみ
pref-translate-hint = 自動：題名は Microsoft 翻訳に送り、失敗した場合は Translate for Zotero の Google 翻訳に送ります。どちらも無料です。料金がかかる可能性のあるサービスは、クリックしたときだけ使います。抄録は Translate for Zotero で選んだサービスに送り、プラグインがない場合や失敗した場合は Microsoft 翻訳、次に Google 翻訳を使います。題名が自動で翻訳されるのは、Translate for Zotero があるか、Zotero が中国語・日本語・韓国語のときです。その際は、表示中の題名と、一覧で続く最大 24 件の題名を Microsoft に送り、失敗した場合は表示中の題名を Google に送ります。抄録はクリックしたときだけ送ります。訳文はこのコンピューターに保存されます。

pref-group-reader = PDF リーダーのリンク
pref-clickLink =
    .label = 引用や内部リンクを Alt / Option+クリックで分割表示に開く
pref-clickLinkCmd = 分割の方向
pref-split-horizontally =
    .label = 水平
pref-split-vertically =
    .label = 垂直

pref-citationsPageSize = 1 ページあたりの引用数

pref-email = 連絡先メールアドレス
pref-s2ApiKey = Semantic Scholar API キー（任意）
pref-cacheTTLHours = ネットワークキャッシュの有効期間（時間）

pref-group-cnki = CNKI 知网研学（CNKI の参考文献リスト専用）
pref-cnki-username = ユーザー名
pref-cnki-password = パスワード

pref-help = { $name } { $version }
    .title = { $time }

pref-navigation =
    .aria-label = 設定のカテゴリ
pref-nav-list = 参考文献
pref-nav-review = AI 確認
pref-nav-popup = ホバーカード
pref-nav-accounts = アカウント
pref-types-hint = Zotero の種類名を使用してください。例：book, letter, note, thesis。
pref-reader-intro = 通常のクリックでは PDF 内を移動します。Alt / Option を押しながらクリックすると、読んでいる位置を保ったまま移動先を分割表示で開きます。引用のホバープレビューは Zotero 標準のままです。
pref-group-cache = ローカルキャッシュ
pref-cache-hint = このセッションのネットワーク応答に適用されます。0 で無効になります。保存済みの参考文献リストは別に管理されます。
pref-email-hint = Crossref にのみ送信されます。アドレスがあると応答が速くなります。空欄なら何も送信しません。
pref-key-hint = 任意。Semantic Scholar のキーでリクエスト上限を増やせます。
pref-cnki-hint = CNKI の参考文献リストにのみ使用します。パスワードは設定ファイルではなく Zotero のログイン情報ストアに保存されます。いずれかの欄を変更すると、保存中のセッションからログアウトします。

pref-openAlexApiKey = OpenAlex API キー（任意）
pref-openalex-hint = キーなしでは 1 日の利用枠が小さめです。無料のキーで増やせます。

pref-review-title = PDF 参考文献の区切りを AI で確認
pref-review-intro = 1 件の文献が 2 つに分かれたり、2 件がつながったりする場合、オンラインモデルで各文献の始まりを判定できます。既定では、Refs は端末上で参考文献を分割します。
pref-review-provider = 確認サービス
pref-review-off = オフ · ローカル解析のみ
pref-review-codex = Codex CLI
pref-review-claude = Claude Code CLI
pref-review-openai = OpenAI API
pref-review-anthropic = Anthropic API
pref-review-compatible = OpenAI 互換 API
pref-review-setup-off = 項目が正しければ、オフのままにしてください。試す場合は、ログイン済みの CLI を選ぶか、ご自身の API キーを使用してください。
pref-review-setup-codex = ターミナルで codex login を実行します。最初はモデルとパスを空欄のままにしてください。ここで API キーを入力する必要はありません。
pref-review-setup-claude = ターミナルで claude auth login を実行します。最初はモデルとパスを空欄のままにしてください。ここで API キーを入力する必要はありません。
pref-review-setup-openai = OpenAI のモデル ID と API キーを入力します。Responses API と構造化出力に対応するモデルを選んでください。
pref-review-setup-anthropic = Anthropic のモデル ID と API キーを入力します。Messages API と構造化出力に対応するモデルを選んでください。
pref-review-setup-compatible = モデル ID と完全なエンドポイントを入力すると、キー欄が有効になります。サービスは JSON Schema 付きの Chat Completions に対応している必要があります。
pref-review-trigger = サービスを選んだら、PDF のある論文を選びます。「参考文献」で、セクション名の横の「読み取り直す」をクリックします。
pref-review-outcome = 「参考文献の区切りを確認中…」は、Refs が不確かな区切りの確認を依頼したときにのみ表示されます。結果を PDF と照らし合わせてください。
pref-review-model = モデル ID
pref-review-model-cli = 任意。空欄にすると CLI の既定モデルを使用します。
pref-review-model-api = 必須。提供元が示す ID を使用してください。サービスを切り替えたら再確認してください。
pref-review-path = CLI の実行ファイル
pref-review-path-hint = 空欄で自動検出します。見つからない場合は、実行ファイルのフルパスを入力してください。
pref-review-endpoint = API エンドポイント
pref-review-endpoint-hint = 例：https://api.example.com/v1/chat/completions
pref-review-endpoint-error = /chat/completions で終わる完全な HTTPS URL を入力してください。認証情報、クエリパラメータ、末尾のスラッシュは取り除いてください。
pref-review-key = API キー
pref-review-key-hint = サービスまたはエンドポイントごとに Zotero のログインマネージャーに保存されます。キーを削除するには、欄を空にして Tab を押します。
pref-review-key-error = Zotero がこの変更を保存できませんでした。キーを確認してもう一度お試しください。
pref-review-hint = 送信されるのは、符号化した位置、語の形、句読点だけです。PDF と引用文は端末に残ります。更新ごとに最大 2 回のリクエストが発生し、利用枠の消費や課金が生じることがあります。失敗した場合はローカルの結果を保持します。
pref-review-help = トラブルシューティングと FAQ
pref-review-how-question = 使い方は？
pref-review-start-question = 確認メッセージが表示されないのはなぜですか？
pref-review-start-answer = 自動で読み込んだリストでは AI 確認を行いません。「読み取り直す」を押したときだけ行います。その場合でも、番号が明確なリストでは確認が不要なことがあります。
pref-review-cli-question = 実行ファイルの場所を調べるには？
pref-review-cli-answer = macOS や Linux では command -v codex または command -v claude を実行します。Windows では where.exe codex または where.exe claude を使い、該当する .exe ファイルを選びます。
pref-review-api-question = 確認が完了しない場合は？
pref-review-api-answer = CLI のログイン状態を確認してください。API の場合は、モデル ID、キー、残りの利用枠、JSON Schema への対応を確認してください。互換エンドポイントには /v1 より後ろも含む完全なパスが必要です。
pref-review-stop-question = 確認を無効にする、またはキーを削除するには？
pref-review-stop-answer = オフにしても保存済みのキーは残ります。削除するには、サービスとエンドポイントを選び、キー欄を空にして Tab を押してからオフにしてください。

pref-test-model = 接続をテスト
pref-test-key = キーを確認
pref-test-cost = テストでは架空の例を 1 件使用し、少額の料金が発生することがあります。ライブラリの内容は送信されません。
pref-snow =
    .label = 冬のちょっとしたお楽しみ（Zest と共通）
