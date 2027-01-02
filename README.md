# Refs

**简体中文** · [English](#english) · [使用教程](docs/guide.zh-CN.md) · [Guide](docs/guide.en.md) · [更新说明 · Changes](CHANGELOG.md)

看清一篇论文建立在哪些工作上、之后又是谁引用了它。

Refs 是面向 **Zotero 10 和 11** 的插件，源码公开，非商业用途免费。它在右侧栏加一个“引文脉络”区段，把参考文献、施引文献和推荐文献放在一起。可以单独使用，装了 [Zest](https://github.com/yimmy23/zotero-zest) 时两边会互相读取和跳转。

## 安装

从 [Releases](https://github.com/yimmy23/zotero-refs/releases) 下载 `refs.xpi`，在 Zotero 里打开 **工具 → 插件**，在齿轮菜单中选择 **Install Plugin From File…**。以后的新版本由 Zotero 自动更新。

Zotero 7 到 9 请用 [1.5.1](https://github.com/yimmy23/zotero-refs/releases/tag/v1.5.1)。

## 能做什么

**参考文献。** 打开条目就自动读取。PDF 里印出来的条目决定顺序和编号，Crossref、Semantic Scholar、OpenAlex 和知网补上 DOI、作者和刊名。没有 PDF 时只用网上的结果，离线时只用 PDF。PDF 不用先打开，点“读取 PDF”就行。

**施引文献。** 先列出文库里引用了它的论文，再分页列出网上查到的。

**推荐文献。** 先列出已在 Zotero 里关联的条目，再合并 OpenAlex 和 Semantic Scholar 的推荐，两边都推荐的排在前面。

**引文脉络页。** 点区段标题旁的**引文脉络**按钮，用一张图看它引用了谁、谁引用了它。**星图**按年份和被引次数排布，**弧线**画出这些文献之间的每一次引用，可以随时切换。拖动可以只看一段年份，选中一篇就能接着往下看。装了 Zest 时它是 Zest 工作台里的一页，没有装时是一个单独的窗口。

**库内引用。** 每条文献会显示你的文库里有几篇引用了它，以及本文正文提到它几次。只统计 Refs 读过列表的论文。

## 怎么用

| 操作                    | 结果                                                       |
| ----------------------- | ---------------------------------------------------------- |
| 单击，或空格            | 看详情：题名、作者、摘要、来源链接和翻译                   |
| 双击，或回车            | 已在文库的打开 PDF，没有的打开网页                         |
| 右键                    | 加入文库、关联、复制引文、修正这条引文、在 PDF 里查看等    |
| `/`                     | 搜索                                                       |
| 区段标题旁的“更多”      | 排序、筛选、复制整份列表、全部加入文库、重新读取、紧凑列表 |
| 正文里按住 Alt 点击引文 | 在分栏里打开目标，保留阅读位置                             |

修正过的引文单独保存，重新读取后仍然有效。撤稿的文献有红色标记，加入前会再次确认。

完整说明见[使用教程](docs/guide.zh-CN.md)。

## 联网与密钥

所有密钥都可以不填。没有密钥时 OpenAlex 每天的额度有限，查很多篇时建议到 [openalex.org](https://openalex.org/) 免费申请一个，Zest 用的也是它，填一次就行。Semantic Scholar 的密钥能减少限流。知网研学账号只在读取中文文献的参考文献列表时用到。

悬浮卡片里的题名会自动翻译：当前题名和列表里接下来的题名会发给微软翻译，可以在设置里关掉，或改用 Translate for Zotero。微软翻译没有译成时，也会用 Translate for Zotero 里选的服务。Zotero 界面是中文、日文或韩文，或者装了 Translate for Zotero 时才会自动翻译。摘要只在点击后发送。

密钥和密码都保存在 Zotero 的登录管理器里，不写进设置文件。邮箱是可选项：填了之后发给 Crossref，可以用它更快的通道；勾选在 Unpaywall 查找免费全文后，才同时发给 Unpaywall。同时装了 Zest 时，两个插件合计遵守各网站的限额。

遇到拿不准的 PDF 分段时，可以开启[大模型复核](docs/ai-review.md)。它默认关闭。

## 给其他插件

`Zotero.Refs.api` 提供读过的列表、库内引用和可嵌入的页面，见 [docs/api.md](docs/api.md)。

## 许可

Copyright © 2026 the Refs authors.

Refs 采用 [PolyForm Noncommercial License 1.0.0](LICENSE)，**禁止商业使用**。个人学习研究、学校、公立研究机构、公益组织和政府机构都可以用，非商业目的的修改和分发也可以，分发时须附上协议和版权声明。以英文原文为准。

1.5.1 及更早版本按 AGPL-3.0-or-later 发布，已经取得的副本仍适用该协议。随插件打包的第三方代码保留各自的协议，见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。

## 致谢

Refs 起步时是 MuiseDestiny 的 [zotero-reference](https://github.com/MuiseDestiny/zotero-reference) 的重新实现，最早的 PDF 解析器由它移植而来，此后已经重写。感谢 [zotero-plugin-toolkit](https://github.com/windingwind/zotero-plugin-toolkit) 和 [zotero-plugin-scaffold](https://github.com/northword/zotero-plugin-scaffold)。数据来自 Crossref、OpenAlex、Semantic Scholar、arXiv、PubMed、知网和 Connected Papers。

---

## English

See what a paper builds on and who took it up afterwards.

Refs is a plugin for **Zotero 10 and 11**. Its source is public and noncommercial use is free. It adds one section, Citation Trail, to the side pane, with the references of a paper, the papers that cite it and recommendations. It works on its own. With [Zest](https://github.com/yimmy23/zotero-zest), the two read from and lead to each other.

### Install

Download `refs.xpi` from [Releases](https://github.com/yimmy23/zotero-refs/releases). In Zotero, open **Tools → Plugins** and choose **Install Plugin From File…** in the gear menu. Zotero updates it from then on.

On Zotero 7 to 9, use [1.5.1](https://github.com/yimmy23/zotero-refs/releases/tag/v1.5.1).

### What it does

**References** load when you select an item. The entries printed in the PDF set the order and the numbers; Crossref, Semantic Scholar, OpenAlex and CNKI add DOIs, authors and venues. Without a PDF the online list is used, and offline the PDF alone. The PDF need not be open: choose Read PDF.

**Cited by** lists the papers of your library that cite this one first, then those found online, page by page.

**Related** lists items you related in Zotero first, then the recommendations of OpenAlex and Semantic Scholar. What both recommend comes first.

**The citation trail page** opens from the **Citation trail** button beside the section title. It shows in one picture whom a paper cites and who cites it. The **star map** places papers by year and by how often they are cited, and **arcs** draw every citation among them. Switch whenever you like, drag to see only some years, and choose a paper to go on from there. With Zest it is a page of the Zest workbench, without it a window of its own.

**Citations within your library.** Each entry shows how many papers of your library cite it and how often this paper mentions it. Only papers whose list Refs has read are counted.

### How to use it

| Action                          | Result                                                                       |
| ------------------------------- | ---------------------------------------------------------------------------- |
| Click, or Space                 | Details: title, authors, abstract, links, translation                        |
| Double-click, or Enter          | Opens the PDF if you have it, otherwise the web page                         |
| Right-click                     | Add to library, relate, copy, correct the citation, show in the PDF and more |
| `/`                             | Search                                                                       |
| More, beside the section title  | Sort, filter, copy the list, add all, read again, compact list               |
| Alt+click a citation in the PDF | Opens the destination in a split view and keeps your place                   |

Corrections are kept apart from the lists and survive reading them again. Retracted papers are marked in red and ask before they are added.

For everything else, see the [guide](docs/guide.en.md).

### Online services and keys

No key is required. Without one, OpenAlex allows a limited amount per day, so a free key from [openalex.org](https://openalex.org/) helps if you look up many papers. Zest uses the same key, so you enter it once. A Semantic Scholar key avoids rate limits. A CNKI account is only needed for the reference lists of Chinese papers.

If Zotero runs in Chinese, Japanese or Korean, or Translate for Zotero is installed, the hover card translates titles by itself: the one in view and those that follow in the list are sent to Microsoft Translator, and the one in view to your service in Translate for Zotero if that fails. You can switch that off or use Translate for Zotero instead. Abstracts are sent only when you click.

Keys and passwords are kept in Zotero's login manager, never in the settings file. An email address is optional. It is sent to Crossref, which then answers faster, and to Unpaywall only if you also tick the box for its free full texts. With Zest installed, the two plugins stay within each service's limits together.

For PDFs whose entries are hard to tell apart there is an optional [AI review](docs/ai-review.md#ai-review), off by default.

### For other plugins

`Zotero.Refs.api` offers the lists, the citations within the library and pages to embed: see [docs/api.md](docs/api.md).

### Licence

Refs is under the [PolyForm Noncommercial License 1.0.0](LICENSE): **no commercial use**. Personal study and research are fine, and so is use by schools, public research organizations, charities and government institutions. You may change and share it for noncommercial purposes if you pass on the licence and the copyright notice. The licence text is what counts.

Versions up to 1.5.1 were released under AGPL-3.0-or-later, and copies already obtained stay under it. Bundled third-party code keeps its own licence: see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

### Credits

Refs began as a reimplementation of [zotero-reference](https://github.com/MuiseDestiny/zotero-reference) by MuiseDestiny, and its first PDF parser was ported from there. It has been rewritten since. Thanks to [zotero-plugin-toolkit](https://github.com/windingwind/zotero-plugin-toolkit) and [zotero-plugin-scaffold](https://github.com/northword/zotero-plugin-scaffold). Data come from Crossref, OpenAlex, Semantic Scholar, arXiv, PubMed, CNKI and Connected Papers.

### Development

```bash
npm ci
npm run build   # .scaffold/build/refs.xpi
npm run check   # build, types and every offline test
npm start       # an isolated Zotero profile; copy .env.example to .env first
```

Read [AGENTS.md](AGENTS.md) before you change anything.
