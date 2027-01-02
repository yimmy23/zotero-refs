# Refs

## 2.1.0

“引文脉络”页的年份线换成了星图：横向是年份，越往上被引次数越多，线条是文献之间真实的引用关系。右上角可以换成弧线图，会记住你的选择。鼠标停在圆点或列表的一行上，会亮出它引用了谁、被谁引用。圆点、作者名和数字不再互相重叠。界面用语逐条核对过，“还没有收”改为“未在文库”，“被引用”改为“施引文献”。四位数以上的被引次数不再被截断。更新后，插件列表里马上显示新图标。

引用关系来自 OpenAlex，普通文献每篇约多 2 次请求，查过的不会重复查询；关闭自动读取时不会自动查询。

The year line on the Citation Trail page is now a star map: years run from left to right, papers cited more often stand higher, and the lines are real citations between the papers. You can switch to an arc diagram at the top right, and your choice is remembered. Point at a dot or at a row of the list to see what it cites and what cites it. Dots, names and numbers no longer overlap. The wording was checked line by line. Citation counts of four digits and more are no longer cut off. The plugin list shows a new icon right after an update.

The citations between papers come from OpenAlex, at about two more requests for an ordinary paper, and nothing is asked twice. With automatic reading off, nothing is asked by itself.

## 2.0.1

能读懂用分号隔开作者的参考文献（MDPI、ACS 的写法），不再把作者当成题名。“引文脉络”的列表更紧凑，题名更宽。列表晚加载或收起区段时，侧栏不再自己滚动。设置页底部显示正确的构建时间。冬日小惊喜只会自己出现一次，想再看可以在设置里打开。

References that separate their authors with semicolons, as MDPI and ACS do, are read correctly; an author is no longer taken for the title. The Citation Trail lists are denser and give titles more room. The side pane no longer scrolls by itself when a list arrives late or a section is closed. The settings show the real build time. The winter surprise comes by itself only once; turn it on in the settings to see it again.

## 2.0.0

参考文献、被引用和推荐合并成一个“引文脉络”区段，默认用紧凑列表，同样的高度能看到更多文献。新增按年份排列的引文脉络页，并显示每条文献在文库里被几篇引用、在正文里被提到几次。没有打开的 PDF 也能读取。你改正过的引文单独保存，重新读取后仍然有效。与 Zest 2.0 互相读取和跳转。联网来源连不上时，不再反复重试。使用教程见 docs/guide.zh-CN.md。

旧的引用图谱已移除，由引文脉络页代替。需要 Zotero 10 或更高版本，Zotero 7 到 9 请继续使用 1.5.1。密钥和密码移到 Zotero 的登录管理器，不再内置联系邮箱。协议改为 PolyForm Noncommercial 1.0.0，禁止商业使用。

References, citing papers and recommendations are now one Citation Trail section with a compact list that shows more papers at once. A new page lays out a paper's citations by year. Entries show how many papers in your library cite them and how often the text mentions them. PDFs are read without being open. Your corrections are kept apart and survive reading a list again. Refs and Zest 2.0 read from and lead to each other. When an online source can't be reached, it is not tried over and over. There is a guide in docs/guide.en.md.

The old citation graph is gone; the trail page takes its place. Zotero 10 or later is required: stay on 1.5.1 with Zotero 7 to 9. Keys and passwords moved to Zotero's login manager, and no contact address is built in. The licence is now PolyForm Noncommercial 1.0.0: no commercial use.

## 1.5.1

「全部导入」不会再被其他通知打断，结束时会列出没能导入的条目。列表为空时会说明原因，打开 PDF 后参考文献自动加载，切换条目后标题上的数量保持正确。界面更接近 Zotero 原生样式，窄侧栏里能看到更多题录，悬浮卡会显示你设置的标签颜色。

Import All is no longer interrupted by other notifications and names the references it could not import. Empty lists say why, references load once the PDF is opened, and section counts stay correct when you switch items. The panels look more like Zotero, show more of each citation in a narrow pane, and hover cards show your tag colours.

## 1.5.0

修复参考文献页上的表格被识别为文献条目的问题（#16）。条目会显示并保留作者、年份和刊名，打开后未修改也不再丢失信息。DOI 字段可以填写链接或带「doi:」前缀。导入的会议论文和图书章节会保留会议或图书名称。新增日语、韩语、西班牙语、俄语、法语、意大利语、德语、繁体中文和塞尔维亚语（拉丁字母）界面。

Tables printed on a bibliography page are no longer read as references (#16). Rows show and keep authors, year and venue, including after the editor is opened and closed unchanged. The DOI field accepts links and a "doi:" prefix. Imported conference papers and book chapters keep the proceedings or book title. Added Japanese, Korean, Spanish, Russian, French, Italian, German, Traditional Chinese and Serbian (Latin) interfaces.

## 1.4.1

修复设置页中密钥保存状态、验证结果与按钮挤在一起的问题。窄窗口下输入框自动换行，并移除重复的显隐按钮。

Fixed crowded API key controls in settings. Key fields now stack below their descriptions in narrow panes, and the duplicate visibility button has been removed.

## 1.4.0

参考文献悬浮卡可显示 Zest 1.6.0 或更高版本提供的期刊评价。操作说明只自动显示一次。设置中可查看密钥保存状态、验证文献服务密钥并测试大模型 API 连接。

Reference cards can display journal metrics from Zest 1.6.0 or later. Quick tips appear once. Settings show key save status and let you verify provider keys and test the AI review API.

## 1.3.0

升级后的 PDF 识别算法结合版式与上下文判断参考文献分界，新增「大模型」设置页和复核教程。

Refs uses layout and context to improve PDF reference segmentation. The new AI review tab includes a setup guide.
