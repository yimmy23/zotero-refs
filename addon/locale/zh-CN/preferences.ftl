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
pref-notInLibraryOpacity = 未入库文献的不透明度

pref-group-popup = 悬浮卡片
pref-showPopup =
    .label = 鼠标悬停参考文献时显示悬浮卡片
pref-popupDelay = 显示延迟（毫秒）
pref-graphPopupDelay = 图谱节点显示延迟（毫秒）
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
pref-loadingRelated =
    .label = 自动获取相关文献推荐
pref-loadingCitations =
    .label = 自动获取“被引用”列表
pref-citationsPageSize = “被引用”每页条数
pref-graphEnable =
    .label = 启用引文图谱面板
pref-graphMaxNodes = 图谱最大节点数

pref-group-network = 网络
pref-email = 联系邮箱
pref-s2ApiKey = Semantic Scholar API 密钥（可选）
pref-cacheTTLHours = 网络缓存有效期（小时）

pref-group-cnki = 知网研学（仅用于获取知网参考文献列表）
pref-cnki-username = 用户名
pref-cnki-password = 密码

pref-help = { $name } Build { $version } { $time }

pref-intro = 配置文献发现、预览与收藏方式。
pref-navigation =
    .aria-label = 设置分类
pref-nav-list = 参考文献
pref-nav-popup = 悬浮卡片
pref-nav-reader = PDF 阅读器
pref-nav-discovery = 文献发现
pref-nav-cache = 缓存
pref-nav-accounts = 数据源账号
pref-list-intro = 调整自动加载方式与列表可读性。
pref-types-hint = 填写 Zotero 英文条目类型，例如：book, letter, note, thesis。
pref-opacity-hint = 数值越低，未入库文献越淡；设为 1 可保持完整对比度。
pref-popup-intro = 从文献行或图谱节点预览题录。以下延迟均以毫秒计。
pref-reader-intro = 普通点击按 Zotero 原生方式在 PDF 内跳转。按住 Alt / Option 点击时，保留当前阅读位置并在分栏中打开目标。引文悬停预览继续使用 Zotero 原生界面。
pref-discovery-intro = 设置发现面板的自动加载与显示规模。
pref-group-cache = 本地缓存
pref-cache-intro = 复用已保存的结果，加快加载并减少重复请求。
pref-cache-hint = 用于本次运行的网络响应缓存，0 表示关闭；已保存的参考文献列表单独管理。
pref-network-intro = 设置题录数据源的联系信息与可选凭证。
pref-email-hint = 请求 Crossref 和 Unpaywall 时附带此邮箱。
pref-key-hint = 可选。Semantic Scholar 密钥可提高请求配额。
pref-cnki-hint = 仅用于获取知网参考文献列表。密码保存在 Zotero 的登录凭据存储中，不写入设置文件。修改任一字段会清除已缓存的登录会话。
pref-autosave = 修改自动保存。

pref-openAlexApiKey = OpenAlex API 密钥（可选）
pref-openalex-hint = 基础查询可匿名使用；填写密钥可提高图谱和批量查询的额度。

pref-review-title = 在线复核 PDF 参考文献
pref-review-hint = 仅在手动强制刷新时，Refs 才会向所选服务发送匿名词形和版式特征。原文留在本机。每次最多发出 2 个请求，可能消耗配额或产生费用，复核失败时保留本地解析结果。
pref-review-provider = 复核服务
pref-review-off = 关闭
pref-review-codex = Codex CLI
pref-review-claude = Claude Code CLI
pref-review-openai = OpenAI API
pref-review-anthropic = Anthropic API
pref-review-compatible = 兼容 OpenAI 的 API
pref-review-model = 模型
pref-review-model-cli = 使用命令行工具已登录的账号。留空时使用默认模型。
pref-review-model-api = 必须填写服务提供的模型 ID。
pref-review-path = 命令行程序路径
pref-review-path-hint = 留空时自动查找，也可填写可执行文件的完整路径。
pref-review-endpoint = API 地址
pref-review-endpoint-hint = 填写以 /chat/completions 结尾的完整 HTTPS 地址，不含凭据和查询参数。
pref-review-key = API 密钥
pref-review-key-hint = 按服务或地址分别保存在 Zotero 登录管理器中。清空即可删除。
pref-review-key-error = Zotero 未能保存本次修改，请检查密钥后重试。
