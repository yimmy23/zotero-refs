# Refs 出过的错误

1. 每个错误在这里有一条：看到什么、原因、怎样发现、哪个测试守住它。
2. 错误按种类放。能写成测试的，每一类有一个测试把同类的东西全部查一遍（都查）；机器判断不了的，写一行发布前要用眼睛看什么。
3. 提交时自动核对（`npm run failures`）：没有测试，或者写着的测试改了名、删掉了，检查就不通过，并说明怎么补。
4. 发布前运行 `npm run eyes`，它按这一版改过的地方列出要看的几项，看完才能发布。
5. 修新的错误：先让测试在旧代码上失败，再修，再添一条；如果这一类原有的检查发现不了它，把检查也补上。
6. 这里是公开的，不写真实文库的内容、密钥、人名和电脑上的路径。推测的原因要写明是推测。

## 侧栏的区块和列表

- 都查：`scripts/pane-regression.mjs › a list that comes late moves nothing below its section, in any of them`
- 发布前看：列表还没加载完，就点侧栏图标去下方的区块；再收起、展开，别的内容不跟着跑。关掉一条提示，切走再回来，它不再出现。
- 相关：`src/ui`、`src/kit/sections.ts`

### 刚打开就点下方的区块，标题随后被推走几百像素

- 原因：上方的列表晚到，把下面的内容推走；浏览器本来会保持位置，Zotero 关掉了它。区块变高时补上同样的距离。
- 发现：2.0.0，Zotero 10 和 11。必须在列表加载完之前点，加载完再点看不出来。
- 测试：`scripts/pane-regression.mjs › a list that comes late moves nothing below its section, in any of them`

### 收起区块时，整个侧栏自己往上滚

- 原因：收起后下面的内容不够高，滚动位置被压回。收起时借用 Zotero 自己的末尾留白。
- 发现：2.0.0。侧栏滚到靠下的位置，再点标题收起。
- 测试：`scripts/pane-regression.mjs › closing the section doesn't scroll the side pane`

### 从甲切到乙再切回来，标题上没有数量，按钮没有反应

- 原因：Zotero 不会连续两次画同一个条目，而甲的内容在切到乙时已经清掉。登记区块时包一层，缺了就自己重画。
- 发现：1.5.0 及更早。切换时区块要收起或不在屏幕上。
- 测试：`scripts/pane-regression.mjs › a section that was closed on the way shows the paper that is selected`、`scripts/pane-regression.mjs › nothing of one paper is left when the next one comes, except how it is sorted`

### 关掉的红色提示，切到别的列表或换一篇再回来又出现

- 原因：重画列表时只看有没有错误，不记得用户已经关掉。按列表记住，直到重新读取；再次读取又失败时才重新提示。
- 发现：2.1.0。测关闭按钮时还要切走再切回来。
- 测试：`scripts/pane-lists-regression.mjs › a warning that was put away stays away until something else goes wrong`

### 滚动列表时，悬浮卡片自己弹出来

- 原因：列表从不动的指针下滚过，浏览器也算指针进入了新的一行。只有指针真的移动时才打开卡片。
- 发现：2.1.0 之后，逐页检查时发现。指针停在列表上，用滚轮滚动。
- 测试：`scripts/paper-list-regression.mjs › the pointer is reported once for each row it reaches`

### 从文库回到阅读器，侧栏跳回最顶部

- 原因：Zotero 每次切回阅读器都重画侧栏并滚到顶部；在 Zotero 10 里，列表在后台还会缩小，位置跟着变。切回之前告诉 Zotero 原来的位置，列表在后台时保持高度。
- 发现：2.1.0，用户反馈（#14），Zotero 10 和 11。在阅读器里滚到长列表的中间，去文库再回来。
- 测试：`scripts/pane-regression.mjs › the side pane of a reader is where it was when its tab comes back`、`scripts/pane-regression.mjs › a list keeps its height while its tab is behind another one`

### 首次使用提示出现时，列表的第一行被推到看不见的地方

- 原因：为了不让行从指针下跑开，列表会跟着提示滚动，第一次出现时也这样做了。
- 发现：2.1.0 发布前，看截图。清掉“已看过提示”的设置，指针停在列表上。
- 测试：`scripts/pane-regression.mjs › how to use the rows is said once, when there are some`

## 引文脉络

- 都查：`scripts/trail-regression.mjs › nothing in the picture covers anything else, with few papers or many`
- 发布前看：没有引文、有几十条、有几百条且被引上万的论文各开一篇，星图和弧线都看：点、作者名、数字不压在一起，也没有被截断。
- 相关：`src/ui/trail.ts`、`src/ui/trailPicture.ts`、`src/ui/trailPage.ts`、`src/model/starMap.ts`、`src/model/arcs.ts`、`src/model/chart.ts`、`src/model/scene.ts`

### 时间轴上的圆点叠在一起，作者名互相压住，四位数以上的被引次数被截断

- 原因：位置按年份直接算，没有检查重叠；左边的数字只留了三位的宽度。现在每个点和名字都先找空位。
- 发现：2.0.1，用户截图。示例数据太小，看不出来；要用被引上万的论文和 700 篇以上参考文献的综述。
- 测试：`scripts/trail-regression.mjs › nothing in the picture covers anything else, with few papers or many`、`scripts/trail-regression.mjs › all three lists are read and drawn, and the paper itself is beside them`

### 文库里选了论文，“引文脉络”页仍写还没有选

- 原因：插件不属于任何窗口，用 `postMessage` 发出的消息没有来源，被对方忽略。改为写明来源再发。
- 发现：2.0.0 正式发布前的测试包。先选后开、开着再换、从别的页切来、打开 PDF、切换分类都要试。
- 测试：`scripts/trail-regression.mjs › the page says so when Refs stops, and the section has a button for it`

### 一篇文献同时在两张列表里，图上画了两个点

- 原因：各张列表分别画点，没有先合并同一篇。
- 发现：2.0.0 发布前。选一篇既是参考文献、又在 Zotero 里关联过的文献。
- 测试：`scripts/trail-regression.mjs › a paper that two lists have is one dot, and lights up from either`

## 颜色和版面

- 发布前看：深色和浅色、侧栏 300 px 宽，各截一张：没有重叠、半行字和看不清的字；设置页的每一组也看一眼。
- 相关：`src/ui`、`src/kit/palette.ts`、`src/kit/accent.ts`、`addon/content`

### 窄窗口里，设置页的密钥状态、验证结果和按钮挤在一起

- 原因：一行里放了太多东西，又不会换行。输入框改到说明下面，去掉重复的按钮。
- 发现：1.4.0。把设置窗口拉窄。
- 测不了：测试里没有排版，只能看图。

## 每一个在线来源

- 都查：`scripts/network-regression.mjs › requests leave only from the files that keep the limits`、`scripts/network-regression.mjs › nothing that has to outlive a window is made by one`
- 发布前看：用一篇各来源都有的论文，逐个来源看有没有回应；一直不回应的，查它是不是已经停用。再断网换几篇文献，不应反复重试。
- 相关：`src/core/http.ts`、`src/sources`、`src/model`

### 断网时每换一篇文献，每个来源都试三次

- 原因：每个请求各自重试，不知道同一网站刚刚连不上。现在连续失败后，一段时间内对该网站只试一次。
- 发现：2.0.0 发布前。断网后连续切换十篇文献，数请求次数。
- 测试：`scripts/network-regression.mjs › A source that fails again and again is left alone for a while`、`scripts/api-regression.mjs › being unreachable is not the same as having no list, and isn't tried forever`

### 一个来源不回应，别的来源也跟着超时

- 原因：总时限被第一个来源用完。每个来源有自己的时限，后面的仍有时间。
- 发现：2.0.0 发布前。让一个来源一直不回答，也不报错。
- 测试：`scripts/network-regression.mjs › A source that never answers leaves time for the others`

### 没有人答得上来，却显示成 0

- 原因：把“没有回答”当成了“没有”。未知的数量不显示，空列表说明原因。
- 发现：1.5.0 及更早。断网后看施引文献的数量。
- 测试：`scripts/pane-lists-regression.mjs › a zero is only shown where someone counted`、`scripts/pane-lists-regression.mjs › no answer is not the same as nobody, and can be asked for again`

### 知网要求验证以后，仍一篇接一篇去查，也不告诉用户

- 原因：验证页当成了“没有结果”，还存进内存，通过验证以后也查不到。现在认出验证页，不存；那个网站停 10 分钟，单篇点“重试”可以再问一次；一次加入多篇时，遇到验证就不再问知网。
- 发现：2.2.0 及更早，审阅时用替身重现。海外站真实的验证回答是 403 加一段 JSON，里面有验证页的地址，在 Zotero 里实测才看到；内地站的还没有见过。
- 测试：`scripts/chinese-regression.mjs › a captcha of CNKI is no answer, and CNKI is left alone for a while`、`scripts/chinese-regression.mjs › of many papers only the first one runs into the captcha of CNKI`、`scripts/chinese-regression.mjs › who adds a paper hears of the captcha, and can try once more`、`scripts/chinese-regression.mjs › a page or a card that CNKI's captcha keeps empty says so`、`scripts/chinese-regression.mjs › an empty list of references says that CNKI wants a captcha`

### OpenAlex 当天的额度用完后，免费的单篇查询也停到第二天

- 原因：单篇和列表共用一条“先别问”的记录。现在分开，只有列表等到第二天；旁边旧版 Zest 记在整个主机名下的停顿也不再挡住单篇。
- 发现：2.1.0 之后，由读代码发现，按官方说明用替身重现，没有真的用完额度。
- 测试：`scripts/network-regression.mjs › when OpenAlex has given out all lists of the day, only lists without a key wait for the next`、`scripts/network-regression.mjs › single records are asked for although an older Zest made all of OpenAlex wait`

### OpenAlex 密钥无效，被引次数和撤稿标记都不见了，也没有提示

- 原因：密钥被拒绝就当作没有回答。现在不带密钥再问一次；401 的密钥在改动之前不再发出。
- 发现：2.1.0 及更早，发布前审阅时用替身重现。
- 测试：`scripts/network-regression.mjs › a key for OpenAlex that is refused gets in nobody's way, and a wrong one isn't sent again`

### 更新时，旧版留在设置文件里的密钥盖掉后来在 Zest 里填的

- 原因：两个插件共用一个密钥以后，登录管理器里已有的才是较新的。已有就留下，只清掉旧设置。
- 发现：2.1.0 之后，发布前审阅时用替身重现。
- 测试：`scripts/credentials-regression.mjs › a key for OpenAlex that Zest saved since is newer than the one in an old preference`、`scripts/credentials-regression.mjs › a key entered while an old one is being moved is the one that stays`

### 开着两个主窗口，关掉其中一个后，翻译一直等不到结果

- 原因：请求用的 `XMLHttpRequest` 和 `AbortController` 取自最近用过的主窗口。这个窗口关掉后，它的请求收不到结果、错误和超时，也停不下来。译文要等约 30 秒才报失败。改从 Zotero 运行期间一直在的全局对象取（`src/kit/lasting.ts`）。密钥测试和 AI 核对 PDF 里同样的写法一起改了。
- 发现：2.2.0，由读代码发现，再在 Zotero 10 和 11 里重现。要在译文回来之前关掉后开的那个主窗口。
- 测试：`scripts/network-regression.mjs › nothing that has to outlive a window is made by one`

## 匹配和合并

- 都查：`scripts/core-regression.mjs › Exact-title matching rejects ambiguous and identifier-conflicting candidates`、`scripts/identity-import-regression.mjs › the same title and author a year apart are one paper, online and in print`
- 发布前看：导入三篇：一篇文库已有的、一篇标题相近的另一篇、一篇没有 DOI 的，核对认对了哪一篇。
- 相关：`src/core/libmatch.ts`、`src/core/fuse.ts`、`src/core/importer.ts`、`src/core/workKeys.ts`、`src/kit/names.ts`

### 标题包含另一个标题，就被当成同一篇

- 原因：按“包含”比较标题，“Small-cell lung cancer” 认成了 “non-small-cell lung cancer”，原文也认成了它的评论。改为标题完全一致，或开头足够长且年份相符。
- 发现：1.0 各版。用标题互相包含的两篇文献。
- 测试：`scripts/core-regression.mjs › Title-based popup candidates reject derivative search results`、`scripts/core-regression.mjs › Fusion rejects derivative titles even without API authors`

### DOI 填成链接，或带 “doi:” 前缀时查不到

- 原因：把字段里的文字原样发给来源。先取出其中的 DOI。
- 发现：1.5.0 之前。在 DOI 字段粘贴 https://doi.org/ 开头的链接。
- 测试：`scripts/identity-import-regression.mjs › a DOI saved as a link or with a prefix is sent as a plain DOI`

### 先开“我的文库”再进群组，群组的库内被引不出现

- 原因：群组的条目要等 Zotero 载入，之前读取会抛错。先等载入完，各文库分别统计。
- 发现：2.0.0 发布前，在有群组的真实文库里。
- 测试：`scripts/within-regression.mjs › a library that Zotero loads later is counted as well`

### 数字和标点多的中文引文被当成外文，不去知网查，还没核对就加入文库

- 原因：是不是中文，看的是整条引文，卷期、页码和标点也算在内。现在只看题名。
- 发现：2.2.0 及更早。取 100 篇论文里的 633 条中文期刊文献来试，有 107 条认不出来。
- 测试：`scripts/chinese-regression.mjs › an entry that is mostly numbers is looked up as the Chinese paper it is`、`scripts/chinese-regression.mjs › such an entry is not added to the library unless somebody knows it`

### 知网有几篇同名论文时，显示、打开和加入的是别人写的那一篇

- 原因：取了第一篇题名相同的。现在第一作者和年份也要对得上，分不清就不取；以前存下的错误回答也不再用。
- 发现：2.2.0 及更早。用另一个网站的结果核对 11 个短题名，有 3 个的第一篇是别人写的。
- 测试：`scripts/chinese-regression.mjs › of several papers with one title the card shows the cited one`、`scripts/chinese-regression.mjs › of several papers with one title the cited one gets into the library`、`scripts/chinese-regression.mjs › of several papers with one title the page of the cited one opens`、`scripts/chinese-regression.mjs › the reference list is that of the paper in view, not of a namesake`、`scripts/chinese-regression.mjs › a namesake by others is not the cited paper`、`scripts/chinese-regression.mjs › a namesake that an earlier version saved as the cited paper is forgotten`

### 中文引文带上了另一篇论文的 DOI

- 原因：出版社没给 DOI 时，Crossref 会猜一个，并注明是自己猜的。Refs 没看这个注明。现在中文引文不用猜的，印在引文里的和出版社给的照用。
- 发现：2.2.0 及更早。核对 51 个猜给中文文献的 DOI，有 44 个是别的论文。2.2.0 存下的列表没记下 DOI 是谁给的，所以打开时，中文引文只留自己印着的 DOI，用户改正过的不动。
- 测试：`scripts/chinese-regression.mjs › a DOI that Crossref guessed for a Chinese entry is not believed`、`scripts/storage-regression.mjs › a DOI that Crossref guessed for a Chinese entry goes from older lists`

### 有 DOI 的中文文献，没有来源认得它，也不去知网查

- 原因：有 DOI 就只按 DOI 问，而中文 DOI 大多不在这些来源登记。现在它们给不全时，再按题名、第一作者和年份问知网。
- 发现：2.2.0 及更早。试了 9 个已登记的中文 DOI，OpenAlex 一个也不认识。
- 测试：`scripts/chinese-regression.mjs › a Chinese paper is found by its title if nobody knows its DOI`

### 副标题前一处印冒号、一处印破折号，就查不到

- 原因：比较题名时去掉冒号，却留着破折号。中文题名里两者现在算一样；外文的连字符和 CD4- 这样的负号仍然算数。
- 发现：2.2.0 及更早，审阅时用真实的检索结果重现。
- 测试：`scripts/chinese-regression.mjs › a title is the same whether a colon or a dash stands before its subtitle`

### 引文是图书或学位论文，加入文库的却是同名的期刊论文

- 原因：没有看引文里的 [M]、[D] 等标识。知网的结果注明了类型的，现在要和引文一致才算。
- 发现：2.2.0 及更早，审阅时用替身重现。
- 测试：`scripts/chinese-regression.mjs › a paper of another kind in CNKI is not the cited book or thesis`

### 加入文库显示失败，条目其实已经建好，重试后变成两条

- 原因：新条目的 DOI 和引文的不同，或刚建好就被别的插件改过，就当作没有成功。现在建好了就算成功。
- 发现：2.2.0 及更早，审阅时读代码发现，用替身重现。
- 测试：`scripts/chinese-regression.mjs › a paper that was created never counts as failed`

### 文库里的作者分成“张”和“三”两栏，就认不出是同一篇

- 原因：只拿姓和引文里的全名比较。现在中文姓名合起来比。
- 发现：2.2.0 及更早，审阅时用替身重现。
- 测试：`scripts/chinese-regression.mjs › an author in two fields is the same as in one`

## 读 PDF

- 都查：`scripts/parser-regression.mjs › table cells never become references: ${name}`、`scripts/text-regression.mjs › Names between semicolons: ${input.slice(0, 40)}`
- 发布前看：改过 `src/pdf` 或作者、题名的识别时，运行 `scripts/parser-corpus`，和上一版相比，对得上的篇数不减少；再随手看十条，题名不是作者名。
- 相关：`src/pdf`、`src/core/text.ts`

### 用分号隔开作者的参考文献认不出题名，或把作者当成题名

- 原因：MDPI 和 ACS 的写法里，逗号在名字内部。先按分号分开作者，再找题名。
- 发现：2.0.0。打开一篇 MDPI 的论文。修的途中曾把作者显示成缩写名，所以作者也要核对。
- 测试：`scripts/text-regression.mjs › Names between semicolons: ${input.slice(0, 40)}`

### 两位作者用 and 连接，或出版社写在括号里的图书，整条认不出来

- 原因：只认逗号隔开的姓名，也不认括号里的出版社。认不出的条目里有连续空格时，还会把整条当成已认出的题名。
- 发现：2.1.0，用户反馈（#14）。用反馈里提到的那篇论文的公开手稿重现。
- 测试：`scripts/text-regression.mjs › Author-date citation by ${author}`、`scripts/text-regression.mjs › A book with its publisher in brackets: ${imprint}`、`scripts/text-regression.mjs › Brackets without a publisher don't make a book`

### 用全角标点、顿号，或姓名中间空一格的中文引文认不出题名

- 原因：只认“. ”和“[J]”这样的半角写法，报纸的“2020-05-30”也读不出年份。现在先统一写法再拆分，显示的仍是原文。
- 发现：2.2.0 及更早。把同一条引文按几种常见的排法各写一遍。
- 测试：`scripts/text-regression.mjs › A Chinese citation printed as ${text}`、`scripts/text-regression.mjs › The day of a publication: ${input}`

### 参考文献页上的表格被当成条目

- 原因：表格的行也有序号和年份。从“表 N”的标题开始，到正文或参考文献标题为止都不读。
- 发现：1.4.1，用户反馈（#16）。
- 测试：`scripts/parser-regression.mjs › table cells never become references: ${name}`

## 用户写下的东西

- 都查：`scripts/storage-regression.mjs › someone who goes back to 1.5 for a while loses nothing`、`scripts/pane-regression.mjs › a library that can only be read offers nothing that would change it`
- 发布前看：在测试文库里改正一条引文、导入一篇，再撤销：文库里别的都没变，重新读取后改正还在。
- 相关：`src/core/importer.ts`、`src/core/storage.ts`、`src/core/paperFiles.ts`、`src/model/corrections.ts`

### 打开编辑框又关掉，作者、年份和刊名不见了

- 原因：保存时只写回了编辑框里有的字段。没有改过就不写。
- 发现：1.4.1。打开一条的编辑框，什么都不改就关掉。
- 测试：`scripts/paper-list-regression.mjs › a citation is corrected where it stands`

### 导入会议论文和图书章节后，没有会议名或书名

- 原因：刊名一律写进期刊字段，这些类型没有这个字段。按条目类型选字段。
- 发现：1.4.1。导入一篇会议论文。
- 测试：`scripts/identity-import-regression.mjs › metadata-only imports keep the venue in the field of the item type`

### 新版 Refs 保存的改正，被旧版覆盖

- 原因：旧版读不懂新版的文件，当成空的再写回去。看到更高的版本号或读不出的文件就不写，并在列表上说明没有保存。
- 发现：2.1.0 之后，逐页检查时发现。
- 测试：`scripts/host-identity-regression.mjs › corrections from a newer version are not written over, and the user hears of it`

### 关闭 Zotero 前一秒半里读完的列表没有保存

- 原因：列表攒一会儿才写盘，而退出 Zotero 时只有停用插件才会做的那一步没有执行。退出时，Refs 的每个文件都先存好。
- 发现：2.1.0 之后，逐页检查时发现。列表刚读完就退出。
- 测试：`scripts/reader-regression.mjs › when Zotero closes, every file that Refs keeps is saved, and nothing is taken apart`

### 更新后，以前读过的列表没有计入库内被引

- 原因：旧版的列表还没有搬到新文件，统计时漏掉了。启动后连旧文件一起算。
- 发现：2.0.0 发布前，从 1.5.1 升级。全新安装看不出来。
- 测试：`scripts/within-regression.mjs › what 1.5 has read counts from the first start on`

## 启动、停用和更新

- 都查：`scripts/pane-lists-regression.mjs › nothing is left when Refs is switched off, and it can come back`、`scripts/startup-regression.mjs › every picture that Zotero keeps by its address is asked for by version`
- 发布前看：在 Zotero 10 和 11 里，从上一个正式版用 Zotero 自己的更新装上，插件窗口一直开着：图标、标题和右键菜单都是新的，停用再启用也正常。
- 相关：`src/hooks.ts`、`src/features.ts`、`src/kit/features.ts`、`addon/bootstrap.js`、`addon/manifest.json`、`zotero-plugin.config.ts`

### 开着插件窗口更新，插件列表里仍是旧图标

- 原因：Zotero 按地址缓存图片，而清单里的图标地址不随版本变。每个图标地址都带上版本号。
- 发现：2.0.1，用户发现。全程开着插件窗口更新；关掉再开就看不出来。
- 测试：`scripts/startup-regression.mjs › every picture that Zotero keeps by its address is asked for by version`

### 装过试用包的人收不到正式版

- 原因：两个包用了同一个版本号，Zotero 只在版本号更高时才更新。试用包要用比正式版低的版本号。
- 发现：2.0.0。装着试用包，在插件窗口里点“检查更新”。
- 测不了：试用包不经过仓库里的检查，发出之前看一眼版本号。

## 文字

- 都查：`scripts/locale-regression.mjs › words that readers turned down don't come back`、`scripts/locale-regression.mjs › ${locale} has the same messages as en-US`
- 发布前看：改过的句子逐句读一遍：自然，说得准，没有生造的词，和 Zest 用同一个说法。
- 相关：`addon/locale`、`docs/guide.zh-CN.md`

### “还没有收”让人看不懂

- 原因：逐字写出来的说法，不符合使用习惯。文库里没有的文献一律叫“未在文库”。
- 发现：2.0.1，用户指出。
- 测试：`scripts/locale-regression.mjs › words that readers turned down don't come back`

### 设置页底部露出 `__buildTime__`

- 原因：重写构建配置时漏了这个值。现在漏填任何一个，构建都会停下。
- 发现：2.0.0。看设置页的最底部。
- 测试：`zotero-plugin.config.ts › allFilledIn`

## 大量数据

- 都查：`scripts/api-regression.mjs › a thousand lists leave Zotero time for other things`、`scripts/paper-list-regression.mjs › of a long list the rows in view are drawn first, the others in idle time`
- 发布前看：这一版的新功能，在几千篇的真实文库里试一遍；700 条以上参考文献和被引几千的论文各开一次。

### 一次用到上千份列表时，Zotero 没有反应

- 原因：一次读完全部列表，中间不让出时间。每读几份就停一下。
- 发现：2.0.0 发布前。文库里有上千份读过的列表，再一次全部用到。
- 测试：`scripts/api-regression.mjs › a thousand lists leave Zotero time for other things`

## 检查本身

- 都查：`scripts/failures-regression.mjs › a record with a fault is told what is wrong and what to do`

### 新的测试文件没有人运行

- 原因：`package.json` 里逐个列出测试文件，漏写一个也不会有人知道。现在运行整个文件夹。
- 发现：2.1.0 之后，整理检查时看出来的，当时还没有漏掉的文件。
- 测试：`scripts/failures-regression.mjs › every regression file is run, and the record is checked with them`
