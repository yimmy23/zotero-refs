# Refs

## Unreleased

修复参考文献页上的表格被识别为文献条目、并遮挡其下方真实文献的问题（#16）。没有印刷引文的条目现在会显示作者、年份和刊名，打开后未修改的条目不再丢失元数据。DOI 字段填写为链接或带「doi:」前缀时，会先整理成标准 DOI 再查询。仅凭元数据导入的会议论文和图书章节会保留会议或图书名称。新增日语、韩语、西班牙语、俄语、法语、意大利语、德语、繁体中文和塞尔维亚语（拉丁字母）界面。

Tables printed on a bibliography page are no longer read as references, and the real entries below them are found (#16). Rows without a printed citation now show authors, year and venue, and opening the editor without changing anything keeps their metadata. A link or "doi:" prefix in the DOI field is now reduced to the plain DOI before lookups. Conference papers and book chapters imported from metadata alone keep the proceedings or book title. Added Japanese, Korean, Spanish, Russian, French, Italian, German, Traditional Chinese and Serbian (Latin) interfaces.

## 1.4.1

修复设置页中密钥保存状态、验证结果与按钮挤在一起的问题。窄窗口下输入框自动换行，并移除重复的显隐按钮。

Fixed crowded API key controls in settings. Key fields now stack below their descriptions in narrow panes, and the duplicate visibility button has been removed.

## 1.4.0

参考文献悬浮卡可显示 Zest 1.6.0 或更高版本提供的期刊评价。操作说明只自动显示一次。设置中可查看密钥保存状态、验证文献服务密钥并测试大模型 API 连接。

Reference cards can display journal metrics from Zest 1.6.0 or later. Quick tips appear once. Settings show key save status and let you verify provider keys and test the AI review API.

## 1.3.0

升级后的 PDF 识别算法结合版式与上下文判断参考文献分界，新增「大模型」设置页和复核教程。

Refs uses layout and context to improve PDF reference segmentation. The new AI review tab includes a setup guide.
