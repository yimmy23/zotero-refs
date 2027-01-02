panel-api-fail = 未能从网络 API 获取参考文献
panel-copy-all-done = 已复制全部参考文献
panel-parsing = 正在读取 PDF
panel-requesting = 正在查询在线来源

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
panel-requesting-source = 正在查询 { $source }
importer-search-doi = 正在查找 DOI
importer-importing = 正在导入
importer-create = 正在创建条目
parser-read-text = 正在读取 PDF
parser-analyze = 正在分析版面
parser-review = 正在用 AI 核对分段
parser-done = 读取完成

panel-partial = 部分结果
popup-detail-label = 文献详情
popup-abstract-label = 摘要
popup-citation-label = 原始引文
popup-copy = 复制
popup-translate = 翻译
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
row-unnamed = 未能识别题名，暂按原文显示
row-online-only = PDF 中未识别，在线来源另有 { $count } 条
row-working = 正在处理
row-held = 已在文库
row-link = 与本文关联
row-copy = 复制引文
row-more = 更多操作
row-edit = 修正这条引文
row-edit-hint = 回车保存，Esc 取消
row-mentions = 在本文正文中被引用 { $count } 次
row-within = 文库中有 { $count } 篇引用了它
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
do-follow = 查看它的引文脉络
do-find-entry = 在 PDF 中定位第 { $number } 条
do-open-page = 打开网页
do-copy =
    { $count ->
        [1] 复制引文
       *[other] 复制 { $count } 条引文
    }
do-copy-words = 复制选中的文字
do-correct = 修正这条引文…

# 提示条
search-clear = 清空搜索
notice-elsewhere = 《{ $paper }》：{ $text }
busy-adding = 正在加入文库 { $done } / { $total }
busy-stopping = 正在停止，完成当前这一篇后结束
busy-undo = 正在撤销
busy-page = 正在查找它的网页
stop = 停止
undo = 撤销
retry = 重试
search-scholar = 在谷歌学术中搜索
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
        [1] 已取消与 { $name } 的关联
       *[other] 已取消 { $count } 篇的关联
    }
done-partly = 已加入 { $added } 篇，{ $failed } 篇失败
done-stopped = 已停止，已加入 { $added } 篇，剩余 { $left } 篇
show-failed = 查看这 { $count } 篇
failed-add =
    { $count ->
        [1] 未能加入 { $name }
       *[other] { $count } 篇均未能加入
    }
failed-page = 未找到 { $name } 的网页
failed-action = 操作未成功，请重试
failed-because = { $text }：{ $reason }
failed-verification = 知网要求验证，请几分钟后再试。

# 一次加入很多篇之前先问
confirm-add-title = 把 { $count } 篇加入文库？
confirm-add-yes = 加入 { $count } 篇
confirm-add =
    { $collections ->
        [0] 不加入任何分类。
        [1] 将加入“{ $collection }”。
       *[other] 将加入 { $collections } 个分类。
    }
confirm-add-linked =
    { $collections ->
        [0] 会与本文关联。
        [1] 将加入“{ $collection }”，并与本文关联。
       *[other] 将加入本文所在的 { $collections } 个分类，并与本文关联。
    }
confirm-add-files = PDF 按 Zotero 的设置下载。可以中途停止，已加入的会保留。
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
tab-citations = 施引文献
tab-related = 推荐文献
search = 搜索
sort = 排序和筛选
close = 关闭
settings = 设置…
compact = 紧凑列表
loose = 未匹配到条目的修正（{ $count }）
loose-use =
    { $number ->
        [0] 应用到选中的条目
       *[other] 应用到第 { $number } 条
    }
loose-delete = 删除这处修正
how-to = 使用方法
how-to-text = 单击查看详情，双击打开，右键查看全部操作。键盘：空格键查看详情，回车键打开，/ 键搜索。

# 排序和筛选
order-printed = 原文顺序
order-usual = 默认顺序
order-mentioned = 按文中引用次数从多到少
order-cited = 按被引次数从多到少
order-newest = 按年份从新到旧
only-absent = 只看未在文库的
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
do-reread-references = 重新读取 PDF 和在线来源
do-reread-citations = 重新查询施引文献
do-reread-related = 重新获取推荐文献
do-read-page = 从 PDF 当前页向前读取

# 列表下面的一行
foot-shown = 显示 { $shown } / { $total }
show-all = 全部显示
foot-seen = 已显示 { $seen } 篇
foot-seen-of = 已显示 { $seen } / { $total }
foot-all = 共 { $seen } 篇
foot-seen-some =
    { $total ->
        [0] 已载入的 { $seen } 篇中有 { $shown } 篇
       *[other] 前 { $seen } 篇中有 { $shown } 篇，共 { $total } 篇
    }
show-more = 再显示 { $count } 篇
show-more-unknown = 显示更多
busy-more = 正在加载…
foot-no-id = 填写 DOI 后可以获取更多推荐
foot-silent = { $source } 未响应
related-own = 已关联
cited-own = 文库中的（{ $count }）
cited-online = 在线查到的
related-tip = 两个来源都推荐的排在前面。排序不代表相似程度，也不代表质量高低。

# 正在做什么、出了什么问题
busy-pdf = 正在读取 PDF，先显示在线来源的结果
busy-references = 正在读取参考文献
busy-citations = 正在查询施引文献
busy-related = 正在获取推荐文献
failed-references = 部分在线来源未响应，先显示已有结果
failed-citations = 连接失败，其余结果尚未载入
failed-related = 推荐来源未响应
note-partial = 这份列表尚未读取完整
note-unsure = 部分条目的分段可能有误，请对照 PDF 核对
note-unreviewed = AI 核对未完成，暂时使用本机识别的结果
note-loose = 你的 { $count } 处修正在这份列表中没有对应条目，可以在“更多”中处理
note-unsaved = 这处修正没有保存：文件 { $file } 无法读写，或来自更新版本的 Refs

# 没有可显示的
read-now = 立即读取
fill-in-doi = 填写 DOI
blank-unmatched = 没有匹配的文献
blank-unmatched-words = { $count } 条中没有找到“{ $words }”。
blank-unmatched-citations = 施引文献中没有找到“{ $words }”。
blank-only-held = 这 { $count } 条都未在文库。
blank-only-absent = 这 { $count } 条都已在文库。
blank-only-reviews = 施引文献中没有综述。
blank-references = 尚未读取参考文献
blank-references-hint = 先读取 PDF，再查询在线来源。
blank-offline = 无法连接在线来源
blank-offline-hint = 请检查网络后重试。
blank-nowhere = 未找到参考文献
blank-nowhere-hint = PDF 和在线来源中都没有。如果每章各有一份参考文献，请先翻到其中一份的最后一页。
blank-not-online = 在线来源没有这篇文献的参考文献
blank-open-pdf = 打开 PDF 后可以从原文读取。
blank-read-pdf = 可以直接从 PDF 读取，无需打开。
blank-add-pdf = 添加 PDF 后可以从原文读取。
blank-no-id-references = 暂时无法查询参考文献
blank-no-id-or-pdf = 请填写 DOI、PMID 或 arXiv 编号，或添加 PDF。
blank-no-id = 填写 DOI、PMID 或 arXiv 编号后即可查询。
blank-no-id-citations = 这篇文献没有 DOI，无法查询施引文献
blank-no-id-related = 这篇文献没有 DOI，无法获取推荐文献
blank-citations = 尚未查询施引文献
blank-citations-hint = 先查询 OpenAlex，没有结果时再查询 Semantic Scholar。
blank-offline-citations = 连接失败，暂时无法查询施引文献
blank-uncited = 未查到施引文献
blank-uncited-hint = 以 { $source } 的收录为准。
blank-related = 尚未获取推荐文献
blank-related-hint = 综合 OpenAlex 和 Semantic Scholar 的推荐。
blank-offline-related = 连接失败，暂时无法获取推荐文献
blank-unrelated = 没有推荐文献

# 一篇文献的详情
card-authors = { $names } 等
card-mentions = 文中 { $count } 次
card-within = 文库内 { $count } 篇
card-first = 一作
card-corresponding = 通讯
card-last = 末位
card-translate-title = 翻译题名
card-translating-title = 正在翻译题名…
card-translated-by = 译文来自 { $source }
card-translate-tip = { $key } + 单击：翻译题名，或隐藏、显示译文
card-unfold = 展开，还有 { $count } 行
card-fold = 收起
translate-microsoft = 微软翻译
translate-waiting = 等待 { $source } 回应，{ $seconds } 秒
translate-thinking = 已连上 { $source }，正在准备译文，{ $seconds } 秒
translate-receiving = { $source } 正在翻译，已译 { $count } 字，{ $seconds } 秒
translate-slow = { $source } 尚未返回译文，已等待 { $seconds } 秒
translate-stalled = { $source } 已 { $seconds } 秒没有新内容，已译 { $count } 字
translate-swapped = 首选的翻译服务未返回译文，已改用 { $source }。
translate-same = 原文已是目标语言，无需翻译。
translate-stopped = 已停止翻译。
translate-busy = 翻译服务正忙，请稍后再试。
translate-failed = 翻译失败。请检查网络，或更换翻译服务。
translate-stop = 停止
translate-switch = 换微软翻译
translate-again = 重译
translate-with = 用 { $source } 翻译
card-notes = { $count } 条标注
card-asking = 正在查询摘要…
card-from = 来自 { $source }
card-link = 关联
trail-back = 返回上一篇
trail-empty = 尚未选择文献
trail-empty-hint = 在文库中选择一篇文献，即可查看它引用了哪些文献、后来又被哪些文献引用。
trail-held = 已在文库
trail-absent = 未在文库
trail-view = 画法
trail-stars = 星图
trail-arcs = 弧线
trail-axis = 被引次数
trail-size-links = 点越大，图中引用它的文献越多
trail-size-mentions = 点越大，文中引用次数越多
trail-arc = 每条弧线表示一次引用
trail-linked = 图中有 { $count } 篇引用它
trail-uncounted = 被引次数未知
trail-ask-links = 查询文献之间的引用关系
trail-drag = 拖动可选择年份范围
trail-years = 仅显示 { $years } · 显示全部年份
trail-undated = { $count } 篇缺少年份，仅在列表中显示
trail-citers = { $count ->
    [0] 文库中没有其他文献引用它
   *[other] 文库中有 { $count } 篇引用了它
  }
trail-read = 基于 { $count } 篇已读取的参考文献列表
section-trail =
    .tooltiptext = 引文脉络
blank-years = 所选年份内没有文献（共 { $count } 条）。
snow-wish = 新年快乐
snow-hint = 请拍拍我
snow-off = 收起冬日小惊喜
