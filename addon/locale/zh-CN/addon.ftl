panel-api-fail = 未能从网络 API 获取参考文献
panel-copy-all-done = 已复制全部参考文献
panel-parsing = 正在读 PDF
panel-requesting = 正在查网上的来源

related-manual = 已有关联
related-source-rank = { $source } 推荐第 { $rank } 位

menu-references =
    .label = 参考文献
menu-fetch-refs =
    .label = 抓取并缓存参考文献
menu-import-refs =
    .label = 导入全部参考文献
menu-copy-refs =
    .label = 复制参考文献

import-confirm = 将 { $count } 条参考文献导入文库并与本条目关联？附件按 Zotero 设置自动下载。导入过程中点击进度窗口可随时停止。
import-cancel-hint = 点击此处停止
import-stopping = 正在停止——先处理完当前这一条……
import-cancelled = 已停止——已导入 { $ok } 条，其余 { $left } 条未处理
import-finished = 已导入并关联 { $ok } 条
import-failed = { $count } 条未能导入：
import-failed-more = ……另有 { $count } 条

retracted-badge = 已撤稿
retracted-tip = OpenAlex 或 PubMed 标记为已撤稿
retracted-import-confirm = 这篇文献已撤稿，仍要加入文库吗？

# 徽章提示——同一概念统一文案，绝不显示原始 API 字段名
tag-cited-tip = 被引次数，来自 { $source }
tag-refcount-tip = 参考文献数，来自 { $source }

# 进度窗口标题/行
progress-refs = 参考文献
progress-refs-done = [完成] 参考文献
panel-requesting-source = 正在问 { $source }
importer-search-doi = 正在查找 DOI
importer-importing = 正在导入
importer-create = 正在创建条目
parser-read-text = 正在读 PDF
parser-analyze = 正在分析版面
parser-review = 正在用 AI 核对分段
parser-done = 读完了

panel-partial = 部分结果
popup-detail-label = 文献详情
popup-translate-failed = 没有翻译成功
popup-abstract-label = 摘要
popup-citation-label = 原始引文
popup-copy = 复制
popup-translate = 翻译
popup-translating = 翻译中…
popup-original = 原文
popup-corresponding-authors-label = 通讯作者
popup-link-pdf = 全文
popup-link-doi = 论文页面
popup-link-pubmed = PubMed
popup-link-scholar = 谷歌学术
popup-last-listed-author-label = 末位作者
popup-cofirst-authors-label = 共同第一作者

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
row-mentions = 本文正文里引用了 { $count } 次
row-within = 文库里有 { $count } 篇引用它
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
do-read-pdf = 读取 PDF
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
do-copy-words = 复制选中的文字
do-correct = 改正这条引文…

# 提示条
search-clear = 清空搜索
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

# 侧栏“引文脉络”
item-section-trail-head-text =
    .label = 引文脉络
item-section-trail-sidenav-tooltip =
    .tooltiptext = 引文脉络
section-refresh =
    .tooltiptext = 重新读取
section-more =
    .tooltiptext = 更多
trail = 引文脉络
tab-references = 参考文献
tab-citations = 被引用
tab-related = 推荐
search = 搜索
sort = 排序和筛选
close = 关闭
settings = 设置…
compact = 紧凑列表
loose = 找不到条目的改正（{ $count }）
loose-use =
    { $number ->
        [0] 用到选中的条目
       *[other] 用到第 { $number } 条
    }
loose-delete = 删除这处改正
how-to = 怎么用
how-to-text = 单击看详情，双击打开，右键看全部操作。也可以用键盘：空格看详情，回车打开，/ 搜索。

# 排序和筛选
order-printed = 原文顺序
order-usual = 默认顺序
order-mentioned = 本文提到多的在前
order-cited = 被引多的在前
order-newest = 新的在前
only-absent = 只看还没有收的
only-held = 只看已在文库的
only-reviews = 只看综述
clear-filter = 清除筛选
search-list = 在 { $count } 条里搜索
search-citations = 在全部 { $count } 篇里搜索
search-papers = 搜索题名和摘要

# 整份列表能做的事
do-add-all =
    { $count ->
        [0] 全部加入文库
       *[other] 全部加入文库（{ $count } 篇）…
    }
do-copy-list = 复制整份列表
do-copy-shown = 复制显示的 { $count } 条
copy-text = 纯文本
copy-markdown = Markdown
copy-csv = CSV
done-copied =
    { $count ->
       *[other] 已复制 { $count } 条
    }
do-reread-references = 重新读取 PDF 和网络
do-reread-citations = 重新查谁引用了它
do-reread-related = 重新取推荐
do-read-page = 从 PDF 当前页往前读

# 列表下面的一行
foot-shown = 显示 { $shown } / { $total }
show-all = 全部显示
foot-seen = 已显示 { $seen } 篇
foot-seen-of = 已显示 { $seen } / { $total }
foot-all = 共 { $seen } 篇
foot-seen-some =
    { $total ->
        [0] 看过的 { $seen } 篇里有 { $shown } 篇
       *[other] 前 { $seen } 篇里有 { $shown } 篇，共 { $total } 篇
    }
show-more = 再看 { $count } 篇
show-more-unknown = 再看一些
busy-more = 正在加载…
foot-no-id = 填上 DOI 后还会有推荐
foot-silent = { $source } 没有回应
related-own = 已关联
cited-own = 文库里的（{ $count }）
cited-online = 网上查到的
related-tip = 两个来源都推荐的排在前面。先后不等于有多相似，也不等于质量高低。

# 正在做什么、出了什么问题
busy-pdf = 正在读 PDF，先显示网上查到的
busy-references = 正在读参考文献
busy-citations = 正在查谁引用了它
busy-related = 正在取推荐
failed-references = 网上的来源没有全部连上，先显示已有的
failed-citations = 没连上，剩下的还没取到
failed-related = 没连上推荐的来源
note-partial = 这份列表还没读全
note-unsure = 有些条目的分段拿不准，请对照 PDF 核对
note-unreviewed = AI 没核对完，先用本机读出的结果
note-loose = 你的 { $count } 处改正在这份列表里找不到对应的条目，可以在“更多”里处理

# 没有可显示的
read-now = 现在读取
fill-in-doi = 填写 DOI
blank-unmatched = 没有匹配的文献
blank-unmatched-words = { $count } 条里没找到“{ $words }”。
blank-unmatched-citations = 引用本文的文献里没找到“{ $words }”。
blank-only-held = 这 { $count } 条都还没有收进文库。
blank-only-absent = 这 { $count } 条都已在文库。
blank-only-reviews = 引用本文的文献里没有查到综述。
blank-references = 还没有读取参考文献
blank-references-hint = 先读 PDF，再查网上的来源。
blank-offline = 连不上网上的来源
blank-offline-hint = 请检查网络，再试一次。
blank-nowhere = 没找到参考文献
blank-nowhere-hint = PDF 和网上都没有。如果每章后面各有一份，先翻到那一份的最后一页。
blank-not-online = 网上没有这篇的参考文献
blank-open-pdf = 打开 PDF，可以从原文里读出来。
blank-read-pdf = 可以从 PDF 里读出来，不用打开。
blank-add-pdf = 给它加上 PDF，就可以从原文里读出来。
blank-no-id-references = 还查不到它的参考文献
blank-no-id-or-pdf = 填上 DOI、PMID 或 arXiv 编号，或者加上 PDF。
blank-no-id = 填上 DOI、PMID 或 arXiv 编号就能查。
blank-no-id-citations = 这篇没有 DOI，查不到谁引用了它
blank-no-id-related = 这篇没有 DOI，没法推荐
blank-citations = 还没有查谁引用了它
blank-citations-hint = 先问 OpenAlex，它答不上来再问 Semantic Scholar。
blank-offline-citations = 没连上，暂时不知道谁引用了它
blank-uncited = 没有查到引用它的文献
blank-uncited-hint = 以 { $source } 收录的为准。
blank-related = 还没有取推荐
blank-related-hint = 综合 OpenAlex 和 Semantic Scholar 的推荐。
blank-offline-related = 没连上，暂时没有推荐
blank-unrelated = 没有推荐的文献

# 一篇文献的详情
card-authors = { $names } 等
card-translate-tip = { $key } + 单击翻译标题
card-cited =
    { $count ->
       *[other] 被引
    }
card-references =
    { $count ->
       *[other] 参考文献
    }
card-mentions = 次文中引用
card-within = 篇库内论文引用
card-notes = { $count } 条标注
card-asking = 正在查摘要…
card-from = 来自 { $source }
card-link = 关联
card-page = 第 { $page } 页
trail-own = 本文发表于 { $year }
trail-bar = { $years }：{ $count } 篇
trail-back = 回到上一篇
trail-empty = 还没有选论文
trail-empty-hint = 在文库里选一篇，就能看到它建立在哪些工作上、之后谁引用了它。
trail-held = 已在文库
trail-absent = 还没有收
trail-drag = 拖动可以只看一段年份
trail-years = 只看 { $years } · 显示全部年份
trail-undated = 有 { $count } 篇不知道年份，只在表格里
trail-citers = { $count ->
    [0] 库内没有别的论文引用它
   *[other] 库内有 { $count } 篇引用它
  }
trail-read = 已读 { $count } 篇的列表
section-trail =
    .tooltiptext = 引文脉络
blank-years = 这 { $count } 条都不在选中的年份里。
snow-wish = 新年快乐
snow-hint = 请拍拍我
snow-off = 收起冬日小惊喜
