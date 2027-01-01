pref-title = Refs 设置

pref-group-refresh = 参考文献列表
pref-autoRefresh =
    .label = 打开条目时自动获取参考文献
pref-notAutoRefreshItemTypes = 跳过这些条目类型
pref-preLoadingPageNum = PDF 末尾预读页数
pref-savePDFReferences =
    .label = 缓存 PDF 解析出的参考文献
pref-saveAPIReferences =
    .label = 缓存 API 获取的参考文献

pref-group-popup = 悬浮卡片
pref-showPopup =
    .label = 鼠标悬停参考文献时显示悬浮卡片
pref-popupDelay = 显示延迟（毫秒）
pref-popupRemoveDelay = 隐藏延迟（毫秒）
pref-ctrlClickTranslate =
    .label = Ctrl / Cmd+单击标题/摘要进行翻译（需安装 Translate for Zotero 插件）

pref-group-reader = PDF 阅读器链接
pref-clickLink =
    .label = 按住 Alt / Option 点击引文或内部链接，在分栏视图中打开
pref-clickLinkCmd = 分栏方向
pref-split-horizontally =
    .label = 水平
pref-split-vertically =
    .label = 垂直

pref-group-sections = 文献发现
pref-citationsPageSize = “被引用”每页条数

pref-group-network = 网络
pref-email = 联系邮箱
pref-s2ApiKey = Semantic Scholar API 密钥（可选）
pref-cacheTTLHours = 网络缓存有效期（小时）

pref-group-cnki = 知网研学（仅用于获取知网参考文献列表）
pref-cnki-username = 用户名
pref-cnki-password = 密码

pref-help = { $name } { $version } · { $time }

pref-intro = 配置文献发现、预览与收藏方式。
pref-navigation =
    .aria-label = 设置分类
pref-nav-list = 参考文献
pref-nav-review = 大模型
pref-nav-popup = 悬浮卡片
pref-nav-reader = PDF 阅读器
pref-nav-discovery = 文献发现
pref-nav-cache = 缓存
pref-nav-accounts = 数据源账号
pref-list-intro = 调整自动加载方式与列表可读性。
pref-types-hint = 填写 Zotero 英文条目类型，例如：book, letter, note, thesis。
pref-popup-intro = 从文献行预览题录。以下延迟均以毫秒计。
pref-reader-intro = 普通点击按 Zotero 原生方式在 PDF 内跳转。按住 Alt / Option 点击时，保留当前阅读位置并在分栏中打开目标。引文悬停预览继续使用 Zotero 原生界面。
pref-discovery-intro = 设置每次载入多少篇施引文献。
pref-group-cache = 本地缓存
pref-cache-intro = 复用已保存的结果，加快加载并减少重复请求。
pref-cache-hint = 用于本次运行的网络响应缓存，0 表示关闭；已保存的参考文献列表单独管理。
pref-network-intro = 设置题录数据源的联系信息与可选凭证。
pref-email-hint = 只发给 Crossref；填写后它的限额更高。留空则不发送任何邮箱。
pref-key-hint = 可选。Semantic Scholar 密钥可提高请求配额。
pref-cnki-hint = 仅用于获取知网参考文献列表。密码保存在 Zotero 的登录凭据存储中，不写入设置文件。修改任一字段会清除已缓存的登录会话。
pref-autosave = 修改自动保存。

pref-openAlexApiKey = OpenAlex API 密钥（可选）
pref-openalex-hint = 不填密钥时每天的额度较少；填写免费密钥可以提高。

pref-review-title = 用大模型复核参考文献分段
pref-review-intro = 一条文献被拆成两条，或两条合在一起时，可以请在线模型判断哪一行是新条目的开头。默认只在本机分段。
pref-review-provider = 复核方式
pref-review-off = 关闭 · 仅本机分段
pref-review-codex = Codex CLI
pref-review-claude = Claude Code CLI
pref-review-openai = OpenAI API
pref-review-anthropic = Anthropic API
pref-review-compatible = 兼容 OpenAI 的 API
pref-review-guide = 使用教程
pref-review-setup-off = 书目分段正常时，保持关闭即可。需要复核时，选择已登录的命令行工具，或使用自己的 API 密钥。
pref-review-setup-codex = 在终端运行 codex login 登录。首次使用时可将模型和路径都留空，无需在此填写密钥。
pref-review-setup-claude = 在终端运行 claude auth login 登录。首次使用时可将模型和路径都留空，无需在此填写密钥。
pref-review-setup-openai = 填写 OpenAI 的模型 ID 和 API 密钥。请选择支持 Responses API 和结构化输出的模型。
pref-review-setup-anthropic = 填写 Anthropic 的模型 ID 和 API 密钥。请选择支持 Messages API 和结构化输出的模型。
pref-review-setup-compatible = 填写模型 ID 和完整的聊天接口地址，地址有效后再填密钥。服务须支持 Chat Completions 和 JSON Schema。
pref-review-trigger = 选好服务后，打开 PDF，在「参考文献」中长按「刷新」1 秒，或选择「更多 → 重新获取 · 跳过缓存」。
pref-review-outcome = 发现疑似错分且发起复核时，会显示「正在复核参考文献分段…」。完成后请对照原页核对分段。
pref-review-model = 模型 ID
pref-review-model-cli = 可选。留空使用命令行工具的默认模型。
pref-review-model-api = 必填。使用服务商列出的模型 ID，切换服务后请核对。
pref-review-path = 程序路径
pref-review-path-hint = 留空自动查找。找不到时填写可执行文件的完整路径。
pref-review-endpoint = API 地址
pref-review-endpoint-hint = 例如 https://api.example.com/v1/chat/completions
pref-review-endpoint-error = 请使用以 /chat/completions 结尾的完整 HTTPS 地址，去掉密钥、查询参数和末尾的斜杠。
pref-review-key = API 密钥
pref-review-key-hint = 按服务或地址分别保存在 Zotero 登录管理器中。清空并移出焦点即可删除。
pref-review-key-error = Zotero 未能保存本次修改，请检查密钥后重试。
pref-review-hint = 复核只发送相对位置、词形和标点编码，PDF 和引文原文留在本机。每次最多发出 2 个请求，可能消耗配额或产生费用。失败时保留本机结果。
pref-review-help = 常见问题与排查方法
pref-review-start-question = 为什么没看到复核提示？
pref-review-start-answer = 自动刷新、普通单击和按住 Ctrl 或 ⌘ 单击都不会触发复核。跳过缓存后，编号连续、分段明确的书目也可能无需复核。
pref-review-cli-question = 怎么查程序路径？
pref-review-cli-answer = 在 macOS 或 Linux 终端运行 command -v codex 或 command -v claude。Windows 用 where.exe codex 或 where.exe claude，选择对应的 .exe 文件。
pref-review-api-question = 提示复核未完成怎么办？
pref-review-api-answer = 命令行方式请确认已登录。API 方式请核对模型 ID、密钥、可用额度及 JSON Schema 支持。兼容接口需填写完整地址，仅填到 /v1 无效。
pref-review-stop-question = 如何停用或删除密钥？
pref-review-stop-answer = 选择「关闭」即可停用，已存密钥会保留。想删除密钥，请先选中对应服务和地址，清空密钥框并按 Tab，再关闭复核。

pref-test-model = 测试连接
pref-test-key = 验证密钥
pref-test-cost = 测试会发送一条固定样例，可能产生少量费用。不会发送文献内容。
pref-snow =
    .label = 冬日小惊喜（和 Zest 共用）
