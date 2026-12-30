item-section-references-head-text =
    .label = 参考文献
item-section-references-sidenav-tooltip =
    .tooltiptext = 参考文献
item-section-citations-head-text =
    .label = 被引用
item-section-citations-sidenav-tooltip =
    .tooltiptext = 引用了本文献的文章
item-section-related-head-text =
    .label = 推荐文献
item-section-related-sidenav-tooltip =
    .tooltiptext = 推荐文献
item-section-graph-head-text =
    .label = 引文图谱
item-section-graph-sidenav-tooltip =
    .tooltiptext = 本文献的引文图谱

panel-count-suffix = 条参考文献
panel-no-source = 没有可用的数据来源——请在阅读器中打开 PDF，或为条目补充 DOI / arXiv / PMID
panel-api-fail = 未能从网络 API 获取参考文献
panel-copy-all-done = 已复制全部参考文献
panel-copy-all-tip = 双击复制全部参考文献
panel-refresh-tip = 单击：刷新 · 长按：跳过缓存重新获取 · Ctrl+单击：从当前页向前解析（学位论文）
panel-parsing = 正在解析 PDF…
panel-requesting = 正在请求参考文献…
panel-copied = 已复制
popup-source-local = 本地（从引文解析）
panel-import-all = 全部导入
panel-import-all-tip = 将全部（或筛选后的）参考文献导入文库并建立双向关联
panel-export-tip = 复制列表 — 单击：纯文本 · Ctrl+单击：Markdown · Shift+单击：CSV
panel-export-done = 参考文献已复制
panel-search-placeholder = 筛选参考文献…
panel-cached = 缓存
row-api-only-tip = 仅在线来源——未能与 PDF 中印出的条目对齐

citations-count-suffix = 篇引证文献
citations-load-more = 加载更多
citations-load = 加载引证文献

related-count-suffix = 篇相关文献
related-refresh = 更新推荐
related-search-placeholder = 筛选相关文献…
related-refresh-tip = 重新获取推荐
related-manual = 已有关联
related-manual-tip = 已保存在 Zotero 中的人工关联，不是算法推荐。
related-source-rank = { $source } 第 { $rank } 项
related-ranking = 综合推荐 · { $sources }
related-ranking-tip = 按来源列表位次进行倒数排名融合。位次和综合顺序不代表相似概率或证据质量，不以被引数加权。
related-loading-more = 正在补充其他来源 · { $sources }
related-partial = 部分来源推荐 · { $sources }
related-no-identifier = 添加 DOI、PMID 或 arXiv 标识后可获取在线推荐。

graph-loading = 正在构建引文图谱…
graph-unavailable = 暂时无法生成图谱，请检查 DOI / PMID 或重试。
graph-rebuild = 重新构建

menu-references =
    .label = 参考文献
menu-fetch-refs =
    .label = 抓取并缓存参考文献
menu-import-refs =
    .label = 导入全部参考文献
menu-copy-refs =
    .label = 复制参考文献

graph-legend-origin = 本文
graph-legend-reference = 参考文献
graph-legend-citation = 引证文献
graph-legend-related = OpenAlex 推荐
graph-legend-hint = 实心节点：已在文库 · 箭头：引用
graph-legend-edge-tip = 实心节点：已在文库。箭头：引用文献 → 被引文献。虚线：OpenAlex 来源推荐，不代表已确认的引用关系。细线：书目耦合，即共享参考文献。

import-confirm = 将 { $count } 条参考文献导入文库并与本条目关联？附件按 Zotero 设置自动下载。导入过程中点击进度窗口可随时停止。
import-cancel-hint = 点击此处停止
import-stopping = 正在停止——先处理完当前这一条……
import-cancelled = 已停止——已导入 { $ok } 条，其余 { $left } 条未处理
import-finished = 已导入并关联 { $ok } 条
import-failed = { $count } 条未能导入：
import-failed-more = ……另有 { $count } 条

row-tip = 单击：复制 · 长按：编辑 · Ctrl/⌘+单击：在文库中定位或在线打开 · 悬停：详情
row-tip-readonly = 单击：复制 · Ctrl/⌘+单击：在文库中定位或在线打开 · 悬停：详情
row-import-tip = 导入文库并与本条目关联 · Ctrl/⌘+单击：选择分类
row-relate-tip = 关联文库中已有的条目 · Ctrl/⌘+单击：选择分类
row-unlink-tip = 取消关联（条目仍保留在文库中）
row-details = 详情
row-details-tip = 打开详情 · 引文处按 Alt+Enter · Escape 返回
retracted-badge = 已撤稿
retracted-tip = OpenAlex / PubMed 标记为已撤稿
retracted-import-confirm = 该文献已被标记为撤稿，仍要导入吗？
citations-filter-placeholder = 筛选引证文献…
graph-menu-import = 导入文库并关联
graph-menu-locate = 在文库中显示
graph-menu-open-doi = 打开 DOI
graph-menu-pubmed = 在 PubMed 中打开
graph-menu-scholar = 在 Google Scholar 中检索
graph-menu-copy = 复制引文
graph-menu-recenter = 以此文献为中心重建图谱
graph-back-home = 回到本文
graph-centered-on = 当前中心：
popup-import = + 导入

# 徽章提示——同一概念统一文案，绝不显示原始 API 字段名
tag-cited-tip = 被引次数（{ $source } 统计）
tag-refcount-tip = 参考文献数（{ $source } 统计）
tag-download-tip = 知网下载量
tag-oa-tip = 开放获取（{ $status }）
tag-oa-pdf-tip = 开放获取 PDF 全文
tag-scholar-tip = 在 Google Scholar 检索该标题
tag-pubmed-search-tip = 在 PubMed 检索该标题
popup-untitled = 文献

# 来源徽章提示
source-tip-pdf = 从 PDF 文本层解析
source-tip-crossref = Crossref——DOI 注册机构的官方元数据
source-tip-semanticscholar = Semantic Scholar——Allen AI 研究所的学术检索
source-tip-openalex = OpenAlex——完全开放的学术著作目录
source-tip-pubmed = PubMed——美国国立医学图书馆生物医学文献库
source-tip-unpaywall = Unpaywall——开放获取状态
source-tip-readpaper = ReadPaper 论文阅读平台
source-tip-connectedpapers = Connected Papers——可视化文献探索
source-tip-cnki = 中国知网 CNKI
source-tip-arxiv = arXiv——开放获取预印本库
source-tip-zotero = 该文献已在你的 Zotero 文库中

# 进度窗口标题/行
progress-refs = 参考文献
progress-refs-local = [缓存] 参考文献
progress-refs-pending = [获取中] 参考文献
progress-refs-done = [完成] 参考文献
progress-refs-fail = [失败] 参考文献
progress-searching-url = 正在查找链接
progress-no-url = 未找到可打开的链接
progress-importing = 正在导入文献
progress-import-done = [完成] 导入
progress-import-fail = [失败] 导入
progress-unlinking = 正在取消关联
progress-unlinked = 已取消关联
panel-requesting-source = 正在请求 { $source } 参考文献…
importer-search-doi = 正在查找 DOI
importer-importing = 正在导入
importer-create = 正在创建条目
parser-read-text = 读取文本
parser-analyze = 分析版面
parser-review = 正在复核参考文献分段…
parser-done = 完成
graph-status-lookup = 正在 OpenAlex 查询本文…
graph-status-refs = 正在加载 { $count } 条参考文献…
graph-status-citing = 正在加载引证文献…
graph-status-related = 正在加载相关文献…
graph-status-match = 正在与文库匹配…
graph-status-edges = 正在构建连线…
graph-status-ready = 图谱就绪：{ $nodes } 个节点，{ $edges } 条连线

panel-clear-search = 清除筛选
panel-no-matches = 没有匹配的文献，请尝试减少关键词。
panel-loading = 正在加载文献…
panel-ready = 点击刷新，加载本文的参考文献。
panel-empty = 尚未找到参考文献。请打开 PDF，或检查条目的 DOI、PMID、arXiv 标识后刷新。
panel-not-found = 在线来源没有收录本文的参考文献。请核对标识符，或打开 PDF 后刷新。
panel-not-found-pdf = PDF 和在线来源里都没有找到参考文献列表。
panel-load-failed = 暂时无法加载结果，请重试。
panel-retry = 重试
panel-refresh = 刷新
panel-check-boundaries = 部分结果，请核对文献分段
panel-review-failed = 复核未完成，保留本地识别结果。
panel-edits-preserved = 已保留编辑后的列表：刷新结果中部分引用无法唯一匹配
panel-actions = 更多
panel-fetch-fresh = 重新获取 · 跳过缓存
panel-from-page = 从 PDF 当前页向前解析
panel-export-text = 复制列表 · 纯文本
panel-export-markdown = 复制列表 · Markdown
panel-export-csv = 复制列表 · CSV
citations-empty = 该数据源暂未返回被引文献。
citations-ready = 点击下方按钮，获取引用本文的文献。
panel-partial = 部分结果
panel-pdf-pending = 已有结果 · PDF 仍在加载
related-empty = 暂无相关文献，点击刷新获取推荐。
related-empty-result = 当前来源暂无推荐文献。
related-partial-empty = 已响应来源暂无推荐，其他来源暂不可用。
popup-detail-label = 文献详情
popup-translate-failed = 翻译失败
popup-publication-label = 发表信息
popup-notes-label = 备注
popup-abstract-label = 摘要
popup-citation-label = 原始引文
popup-copy = 复制
popup-copy-tip = 复制完整文本
popup-translate = 翻译
popup-translating = 翻译中…
popup-original = 原文
popup-sources-label = 信息来源
graph-nodes = 个节点
popup-first-authors-label = 第一作者
popup-corresponding-authors-label = 通讯作者
popup-link-pdf = 阅读全文
popup-fulltext-tip = 打开可用的全文
popup-link-doi = 论文页面
popup-link-pubmed = PubMed
popup-link-scholar = 谷歌学术
popup-link-zotero = 在 Zotero 中查看
popup-open-reader = 在 Zotero 阅读器中打开
popup-cited-count = 被引 { $count } 次
popup-reference-count = 参考文献 { $count } 篇
popup-first-listed-author-label = 首位作者
popup-last-listed-author-label = 末位作者
popup-cofirst-authors-label = 共同第一作者
popup-cocorresponding-authors-label = 共同通讯作者
popup-abstract-source = 摘要来自 { $source }

popup-rank = 期刊评价
panel-help = 操作说明
panel-help-close = 关闭操作说明
panel-help-body = 单击复制 · 长按编辑 · 悬停查看详情
    { $key } + 单击在文库中定位或在线打开
api-pending = 待保存
api-saved = 已保存
api-unsaved = 未保存
api-unverified = 尚未验证
api-testing = 正在验证…
api-passed = 验证通过
api-invalid = 密钥无效或无访问权限
api-limited = 请求受限或额度不足
api-configuration = 请检查模型和接口地址
api-network = 连接失败，请稍后重试
api-unexpected = 响应异常，请检查配置和输出格式

# 列表里的一行
row-cited = 被引 { $count }
row-unnamed = 没认出题名，先照原文显示
row-online-only = PDF 里没读到，网上查到 { $count } 条
row-working = 正在处理
row-held = 已在文库
row-link = 和本文关联
row-copy = 复制引文
row-more = 更多操作
row-edit = 改正这条引文
row-edit-hint = 回车保存，Esc 取消
reading-unread = 未读
reading-to-read = 待读
reading-reading = 在读
reading-read = 已读
reading-not-reading = 不读

# 能做的事
do-add =
    { $count ->
        [1] 加入文库
       *[other] 把 { $count } 篇加入文库
    }
do-add-linked =
    { $count ->
        [1] 加入文库并关联
       *[other] 把 { $count } 篇加入文库并关联
    }
do-collection = 加入到分类
do-open-pdf = 打开 PDF
do-reveal = 在文库中显示
do-unlink =
    { $count ->
        [1] 取消关联
       *[other] 取消 { $count } 篇的关联
    }
do-follow = 看它的引文
do-find-entry = 在 PDF 里看第 { $number } 条
do-open-page = 打开网页
do-copy =
    { $count ->
        [1] 复制引文
       *[other] 复制 { $count } 条引文
    }
do-correct = 改正这条引文…

# 提示条
search-clear = 清空搜索
notice-close = 关闭
notice-elsewhere = 《{ $paper }》：{ $text }
busy-adding = 正在加入文库 { $done } / { $total }
busy-stopping = 正在停止，先做完这一篇
busy-undo = 正在撤销
busy-page = 正在找它的网页
stop = 停止
undo = 撤销
retry = 重试
search-scholar = 在谷歌学术里搜
done-added =
    { $count ->
        [1] 已加入 { $name }
       *[other] 已加入 { $count } 篇
    }
done-added-linked =
    { $count ->
        [1] 已加入 { $name } 并关联
       *[other] 已加入 { $count } 篇并关联
    }
done-linked =
    { $count ->
        [1] 已关联 { $name }
       *[other] 已关联 { $count } 篇
    }
done-unlinked =
    { $count ->
        [1] 已取消和 { $name } 的关联
       *[other] 已取消 { $count } 篇的关联
    }
done-partly = 加入了 { $added } 篇，{ $failed } 篇没成功
done-stopped = 已停止，加入了 { $added } 篇，还剩 { $left } 篇
show-failed = 查看这 { $count } 篇
failed-add =
    { $count ->
        [1] 没能加入 { $name }
       *[other] { $count } 篇都没能加入
    }
failed-page = 没找到 { $name } 的网页
failed-action = 没有成功，请再试一次

# 一次加入很多篇之前先问
confirm-add-title = 把 { $count } 篇加入文库？
confirm-add-yes = 加入 { $count } 篇
confirm-add =
    { $collections ->
        [0] 不会放进任何分类。
        [1] 会放进“{ $collection }”。
       *[other] 会放进 { $collections } 个分类。
    }
confirm-add-linked =
    { $collections ->
        [0] 会和本文关联。
        [1] 会放进“{ $collection }”，并和本文关联。
       *[other] 会放进本文所在的 { $collections } 个分类，并和本文关联。
    }
confirm-add-files = PDF 按 Zotero 的设置下载。中途可以停止，已经加入的会留下。
confirm-add-retracted = 其中 { $count } 篇已撤稿。
