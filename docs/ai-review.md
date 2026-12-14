# Refs 1.3.0 大模型复核教程

[English guide](#ai-review-in-refs-130)

**日常阅读保持关闭即可。** 如果一条文献被拆成两条，或相邻两条文献合在一起，可以启用在线复核。它只判断某一行是不是新条目的开头，无法为扫描页做 OCR，也不会生成题名、年份或 DOI。

## 第一次使用

1. 在 Zotero 打开 **设置 → Refs → 大模型**。
2. 选择复核方式。电脑上已有可用的 Codex 或 Claude Code 时，直接选对应的 CLI。只有 API 密钥时，按下表选择服务。
3. 打开一篇分段有误的 PDF。在右侧「参考文献」面板**长按「刷新」1 秒**，也可选择「更多 → 重新获取 · 跳过缓存」。如果只想从当前页向前查找，选择「更多 → 从 PDF 当前页向前解析」。
4. 出现「正在复核参考文献分段…」说明 Refs 已开始尝试复核。完成后，对照 PDF 原页检查相邻两条的作者、年份和 DOI 是否各自完整。设置会自动保存。

![Zotero 11 中的 Refs 大模型设置，选择 Codex CLI 后显示对应的三步教程](images/ai-review-zh.png)

## 选择一种连接方式

| 复核方式                                                                                  | 如何配置                                                                                                                            |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| [Codex CLI](https://github.com/openai/codex)                                              | 安装命令行工具后，在终端运行 `codex login`。已登录可跳过。模型 ID 和程序路径先留空。                                                |
| [Claude Code CLI](https://code.claude.com/docs/en/cli-reference)                          | 安装后在终端运行 `claude auth login`。已登录可跳过。模型 ID 和程序路径先留空。                                                      |
| [OpenAI API](https://developers.openai.com/api/docs/guides/structured-outputs)            | 填写模型 ID 和 OpenAI API 密钥。选择支持 Responses API 和结构化输出的模型，插件已内置地址。                                         |
| [Anthropic API](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) | 填写模型 ID 和 Anthropic API 密钥。选择支持 Messages API 和结构化输出的模型，插件已内置地址。                                       |
| 兼容 OpenAI 的 API                                                                        | 填写服务商提供的模型 ID，再输入完整的 HTTPS 地址。地址格式通过后才可填写密钥。服务须支持 Chat Completions 的严格 JSON Schema 输出。 |

**地址示例**　`https://api.example.com/v1/chat/completions` 仅用于展示格式，请替换为服务商提供的实际地址。只填到 `/v1`、末尾多一个斜杠或带查询参数都会被拒绝。密钥单独填写。

**切换服务时**　模型 ID 会保留。请核对新服务的模型 ID，切回 CLI 时可清空以使用默认模型。CLI 使用命令行工具的登录状态，无需在 Refs 中再粘贴密钥。

## 怎样判断是否需要排查

| 现象               | 检查方法                                                                                                                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 没看到复核提示     | 先确认 PDF 已打开、选择了服务并跳过缓存。自动刷新、普通单击和 Ctrl 或 ⌘ 加单击都不会调用在线复核。只有发现符合复核条件的疑似错分时才会请求，即使已启用，也可能不发请求。                          |
| 命令行程序找不到   | macOS 或 Linux 运行 `command -v codex` 或 `command -v claude`。Windows 运行 `where.exe codex` 或 `where.exe claude`，选择相应的 .exe 文件。将可执行文件的绝对路径填入「程序路径」，无需附加参数。 |
| 提示「复核未完成」 | 本机结果会保留。CLI 请检查登录状态。API 请核对密钥、模型 ID、可用额度和结构化输出支持。兼容服务还需核对完整地址。                                                                                 |
| 想停用或删除密钥   | 选择「关闭」会保留配置。要删除密钥，先选中对应服务和地址，清空密钥框，按 Tab 离开输入框，再关闭复核。                                                                                             |

## 复核会发送什么

每次手动操作最多发送 2 个请求，每个请求最多包含 20 个待核对的位置。每处取目标行及其前后各最多两行，发送相对缩进、行距、宽度、词形和标点编码。复核请求不含 PDF、引文原文、文件路径或实际文献标识符。API 密钥按服务或完整接口地址分别保存在 Zotero 登录管理器中。命令行工具也可能使用在线服务并消耗配额。

这里的开关仅控制分段复核。Crossref、OpenAlex 等题录来源按各自设置工作。

## 为什么先在本机分段

例如，上一行以 “phase” 结尾，下一行从 “3 trial” 开始。如果稍后在左侧编号位置又出现 “3.”，前一个 3 更可能属于上一条题名。Refs 会结合编号、缩进和上下文，避免从错误的位置切开。

| 方法              | 擅长的情况                                           | 局限                                                   |
| ----------------- | ---------------------------------------------------- | ------------------------------------------------------ |
| 编号与版式规则    | 连续编号、稳定缩进，判断快，容易查错                 | 缺号、换栏和行首数字容易干扰判断                       |
| 逻辑回归          | 用少量版式、词形和标点特征快速估计新条目起点         | 难以单独判断跨多行的作者表和长题名                     |
| 双向 GRU（BiGRU） | 同时看前后行，判断当前行是续行还是新文献             | 陌生版式仍可能误切，难以直接解释某一次判断             |
| Viterbi 概率解码  | 根据相邻行的关系为整段选择连贯的切分，减少孤立误切   | 短文献连续出现时，有时会把它们合并                     |
| 在线大模型        | 对本机难以判定的位置提供额外判断，也可回答「不确定」 | 增加等待和潜在费用，只能根据编码判断，无法恢复缺失原文 |

连续编号清晰时优先保留规则结果。遇到适合复核的无编号书目，Refs 同时比较逻辑回归和 BiGRU 在直接判断、概率解码后的四组结果。本机还会检查页脚、跨栏和跨页位置。反复出现的卷页、年份、作者和缩进组合能帮助补回漏切。其余分歧需要四组预测一致且出版证据充分才会自动调整。可选复核也覆盖规则与模型共同漏掉的可疑位置。调整前会分段核对出版信息和标识符。

## AI review in Refs 1.3.0

Leave review off when entries look correct. If a long citation splits in two or two references run together, online review can help decide which lines start new entries. It cannot perform OCR or supply missing metadata.

1. Open **Settings → Refs → AI review**. Choose one service below.
2. Open the PDF. Under **References**, hold **Refresh** for one second or choose **More → Fetch again · bypass cache**. **More → Parse from current PDF page** also allows review.
3. “Reviewing reference boundaries…” appears when Refs attempts a review. Check the result against the original PDF. Regular clicks, Ctrl- or Cmd-clicks and automatic refreshes skip review. Even a forced refresh can complete locally if no uncertain boundary qualifies for review.

![Refs in Zotero 11 showing the Codex CLI setup](images/ai-review-en.png)

| Service                                                                                   | Setup                                                                                                                                                                                                                                                            |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Codex CLI](https://github.com/openai/codex)                                              | Run `codex login` if needed. Leave the model and executable fields blank to start.                                                                                                                                                                               |
| [Claude Code CLI](https://code.claude.com/docs/en/cli-reference)                          | Run `claude auth login` if needed. Leave both fields blank to start.                                                                                                                                                                                             |
| [OpenAI API](https://developers.openai.com/api/docs/guides/structured-outputs)            | Enter an API key and a model ID supporting structured outputs with the Responses API.                                                                                                                                                                            |
| [Anthropic API](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) | Enter an API key and a model ID supporting structured outputs with the Messages API.                                                                                                                                                                             |
| OpenAI-compatible API                                                                     | Enter the model ID, full HTTPS endpoint and key. Replace the example `https://api.example.com/v1/chat/completions` with your provider’s URL. The endpoint must support strict JSON Schema output. Omit query strings, embedded credentials and trailing slashes. |

If review fails, Refs keeps the local result. Check the CLI sign-in, executable path or API key, model access and quota. To locate the executable, run `command -v codex` or `command -v claude` on macOS or Linux. On Windows, use `where.exe codex` or `where.exe claude` and select the matching .exe. Check the model ID when switching services. Clear it to use the CLI default.

Each refresh may make up to two requests of 20 uncertain positions each. For each position, Refs sends coded layout, word shapes and punctuation for the target line and up to two lines on either side. The review request excludes the PDF, original citation text, paths and identifier values. Charges may apply. Metadata services operate independently.

Zotero’s login manager stores keys separately by service or endpoint. Choosing Off retains saved keys. To remove one, select the same service and endpoint, clear the key and press Tab before turning review off.
