# 导入与测试竞品价格监测工作流

[English](IMPORT.md) · **简体中文**

[工作流介绍](README.zh-CN.md) · [工作流 JSON](monitor-prices-and-quotas.json) · [监测表模板](State.csv) · [变化记录表模板](Changes.csv)

在 GitHub 打开 [V7.5 工作流 JSON](monitor-prices-and-quotas.json)，点击 **Download raw file** 保存到本地。首次导入只需这份 JSON。两个 CSV 供手动建表或恢复时使用。建议用空白的私有表格完成前两次测试。

[查看六个分区及连线](workflow.png)

## 首次导入

1. 请实例管理员按[官方安装指南](https://docs.n8n.io/integrations/community-nodes/installation/verified-install/)安装 [Nstdata Crawl](https://n8n.io/integrations/nstdata-crawl/)，本次测试使用 0.4.0，包名为 `@nstdata-ai/n8n-nodes-nstdata`。在管理凭据的 n8n 项目中新建空白工作流，点击右上角 **… → Import from File**，选择 [JSON](monitor-prices-and-quotas.json)。画布包含 43 个执行节点、1 张黄色总览和 6 张白色分区便签。从第 1 区手动运行，在第 6 区查看 **Run summary**。预览时保持第 5 区的发送节点禁用，暂不发布。[n8n 导入说明](https://docs.n8n.io/workflows/export-import/)
2. 在 n8n 凭据管理中分别保存[已开通 Crawl 的 Nstdata API 密钥](https://app.nstdata.io/)、[DeepSeek](https://docs.n8n.io/integrations/builtin/credentials/deepseek/) 和 [Google 服务账号](https://docs.n8n.io/integrations/builtin/credentials/google/service-account/)。Google 项目需启用 Sheets API 和 Drive API，把一张空白私有表格以编辑者权限分享给该服务账号。
3. 两个 Crawl 节点选同一份 Nstdata 凭据，**Extract plans with DeepSeek** 选择 DeepSeek 凭据，模型使用 `deepseek-flash`。在画布第 2 区纵向排列的 6 个 Google Sheets 节点里选择同一份服务账号凭据。若编辑器没有自动匹配，在未绑定的节点分别选择。预览无需 Slack 或邮箱账号。
4. 在 **Monitor settings** 的 `spreadsheetId` 粘贴完整 Google 表格链接或 ID，保留 `preview`。点 **Check now**。首次会建立 `PriceWatch_State` 和 `PriceWatch_Changes`，仅在两张表都是新建时写入示例。默认抓取 [CurrencyBeacon](https://currencybeacon.com/pricing) 和 [Open Exchange Rates](https://openexchangerates.org/signup) 的公开定价页，预览也会产生 API 用量并写表。
5. 查看 **Run summary** 与状态表的 `state`、`last_issue`、`summary`。首次正常结果为两行 `Baseline`，`outcome` 为 `OK`，变化表只有初始化标记 `_setup`。第二次执行时，价格和额度都没变就不应新增事件。即使价格不变，页面内容改变仍可能触发模型。
6. 如初始化因网络中断而缺列或只建好一个页签，保留历史数据，换两个全新页签名再手动运行。也可在 Google Sheets 中选择 **文件 → 导入 → 上传 → 插入新的工作表**，将 [State.csv](State.csv) 与 [Changes.csv](Changes.csv) 分别导入同一文档的两个新页签，在设置里填入对应名称。定时运行不会自动建立页签。

## Monitor settings 参数表

第一次预览时，这个节点只需填写表格地址。Google、Crawl 和 DeepSeek 凭据分别在对应节点选择。

| 字段 | 默认值和作用 |
| --- | --- |
| `spreadsheetId` | 填入空白私有表格的完整网址或 ID。 |
| `monitorTab`、`changeTab` | `PriceWatch_State` 保存监测状态，`PriceWatch_Changes` 保存变更事件。两个名称要不同，首次自动填入示例需两个页签均为新建。 |
| `mode`、`channels` | 默认 `preview` 预览，`off` 关闭通知，`live` 请求实发。渠道可选 `slack`、`email` 或默认的 `both`。 |
| `slackChannelId` | 仅实发 Slack 时填写接收频道 ID。 |
| `emailFrom`、`emailTo` | 仅实发邮件时填一位已授权的发件人和一位收件人。 |
| `batchSize` | 每批页面数量，默认 4，可选 1～4。 |
| `firstPollSeconds` | 提交新任务后首次查询前等待的秒数，默认 4，可选 1～15。 |
| `maxPolls` | 每批最多查询轮次，默认 7，可选 1～10。到达时间限制可能提前结束。 |
| `retryFailedCapture` | 默认 `true`。若要避免临时抓取失败后再次付费抓取，设为 `false`。 |

第 2 区负责读取和写入两个页签，第 6 区核验写入结果并决定下一步。一次运行可能多次返回这两区，最后在第 6 区下方的 **Run summary** 查看结果。

## 开启 JavaScript 渲染

双击第 3 区的 **Submit pricing tasks**，在 **Parameters** 中确认 **Operation** 为 **Scrape a Page**。**URL** 下方就是 **Render JavaScript**。另一个节点 **Fetch by task ID** 只取结果，没有这个选项。

请保留模板中的表达式 `{{ $json.render }}`。在 `PriceWatch_State` 的 E 列（`render_js`）按网站设置，价格由 JavaScript 加载时填 `yes`，静态页面填 `no`。开启后，模板会让 Crawl 等待 3.5 秒再提取内容。单独新建 Crawl 节点时，使用 **Fixed** 模式即可手动打开开关。

## 重试与错误排查

首次试用时，两张表都应使用新名称。已有监测表会继续使用原来的行。要单独试新版示例，可在 **Monitor settings** 中同时更换 `monitorTab` 和 `changeTab`，保留原表及历史记录。

示例只核对月付套餐。每张卡片需要同时显示套餐名、月价和 API 请求额度。两个站点均关闭 JS 渲染。以网页实际内容为准，示例不预填价格。若指定的 4 个或 3 个套餐缺失、金额冲突或模型核对不一致，该行进入 `Review` 并保留原基线。监测其他页面时，请按实际内容重写 G 列的 `focus`，只在结构匹配时沿用 `Monthly API cards.` 前缀。

打开 **Run summary**。先看 `outcome`、`needsReview` 和 `warnings`。若显示 `Partial`、`Review required` 或 `No checks`，不要把零变化当作已全部核实。按 `monitor_id` 将 `captureSummary` 与表格的 `last_issue` 对照。

| 现象 | 下一步 |
| --- | --- |
| `submit` 且无法确认任务 ID | 先在 Crawl 核对任务历史。该行暂停提交，确认可以重新抓取后只清空这一行的 `last_issue`，再点 **Check now**。 |
| `lookup` 或 `read` 暂时失败 | 网络异常、HTTP 429 或常见 5xx 会退避后查询原 ID。默认每个任务所在批次最多查 7 轮。查看 `lookupErrors`。若停在 `Waiting`，36 小时内保持配置不变再次运行可续查原任务。 |
| `capture` 且任务明确为 `failed` | 本轮新任务返回 `internal_error` 或指定的超时码，且还有轮询时间时，只补抓该页一次。该次可能计费。将 `retryFailedCapture` 设为 `false` 可关闭补抓。可在 `priorAttempts` 和 `taskId` 核对前后任务。 |
| `content`、验证页、空正文或页面不完整 | 核对 `targetHttp`、`markdownChars` 和 `errorCode`。检查原页是否仍公开且能看到价格。即使 HTTP 为 200，页面也可能只显示验证提示。 |

`apiHttp` 是节点提供的 Crawl 接口错误状态，`targetHttp` 是目标网页的状态。缺少相应信息时为 `null`。单批最多 4 页。任务重试不适用于被拒绝的凭据、未确认的提交或验证页。正常页面会独立保存。

## 快速排查

| 遇到的问题 | 优先检查 |
| --- | --- |
| 找不到节点或没有 **Render JavaScript** | 检查安装的包名及版本，重新打开编辑器 |
| 无法访问表格 | 核对表格链接、服务账号的编辑权限和 6 个节点的凭据 |
| 没有通知预览 | 查看 `events`、`warnings` 和监测表。首次基线、没有变化或抓取未完成时，预览可能为空 |
| `No checks` 或 `checked=0` | 确认监测表已有数据，D 列为 `yes`，A 列的 ID 唯一。检查 `warnings` 和 **Prepare monitors**。使用旧模板时请停用旧工作流，导入新版并沿用原页签。 |
| 某一行显示 `Review` | 打开 `last_issue`，先对照原网页和证据，再决定是否调整监测范围 |

## 第 2 区需要配置的六个节点

| 节点 | 用途 |
|---|---|
| Create missing tabs | 手动执行时检查并创建缺失的页签 |
| Insert starter rows | 初始化两张新表，每次插入都会回读，读取结果为空时才允许重试一次 |
| Read sheet rows | 读取监测列表、历史事件，复核写入和通知状态 |
| Save changes before alerting | 按唯一事件 ID 保存变化，先记录再更新基线 |
| Update monitor rows | 按监测 ID 更新状态，有快照时才传快照字段 |
| Update delivery flags | 仅实发路径使用，记录待发送事件的占用和发送回执 |

同一个节点在一轮中可能执行多次。无需手工修改列映射和分支顺序。出现回读不一致时，流程会停止后续操作。请按异常信息检查对应行，避免盲目重试。

## 添加目标

将两条示例行的 `enabled` 都设为 `no`。新增监测对象时只填 A 到 G 列，H 到 T 留空。监测范围、网址、地区语境、渲染选项发生变化时，停用旧行并给新行分配新 ID。

| 列 | 填写方式 |
|---|---|
| monitor_id | 字母开头，最多 60 位，允许字母、数字、点、下划线、短横线。大小写视为相同 |
| competitor | 公司或产品名，最多 80 个字符 |
| pricing_url | 公开 HTTPS 定价页，不带查询参数、片段或登录信息 |
| enabled | yes 启用，no 暂停 |
| render_js | 动态页填 yes，静态页可填 no |
| market | 默认 default，仅作为分析语境，不改变访问地区 |
| focus | 英文描述套餐范围，最多 420 个字符。可用 `Main quota: included credits per month.` 指定主要额度 |

已知套餐名称时，可在 `focus` 末尾写入 `Expected plans: Free, Starter, Pro`，名称与页面保持一致。需要比较并发请求上限时，可加上 `Track concurrency`。仅在页面提供可比的并发限制时使用。

## 读懂结果

- **Review** 需要人工复核。即使额度缺失，已确认的价格变动也可能写入变化表。旧额度或并发数的证据保留在 `plans_json` 的 `quotaAnchor` 或 `concurrencyAnchor` 中。额度恢复后依据上一次有效证据核对，跨缺口的减少不直接标为同价减量。
- **Waiting** 表示任务仍在运行或暂时无法读取结果，后续运行可按任务编号续查。提交未确认时先核对 Crawl 记录。
- **Changes** 记录新旧值、证据与网址。`quota_cut_same_price` 表示同价减量。核对币种、按月或按年付费、计价单位以及额度重置周期。套餐改名、币种和计费条件不清时需复核。
- 页面指纹与完整快照相同、验证未满 7 天时可跳过模型。促销、动态页面和只展示部分信息都会影响覆盖范围。

## 计算新额度对应的用量临界点

打开第 6 区的 **Run summary → allowanceReview → cuts**。清单只收录本轮新增、已确认的同价减量事件，按用满额度时的单位成本涨幅排序，缺少可比数字的项目排在后面。旧通知重发、单独涨价、价格无法比较的额度变动都不会进入这份清单。

假设月费一直是 10 美元，月额度从 62,500 次降到 50,000 次。额度减少 20%，满额使用时每次请求的成本上升 25%。过去使用率超过 80% 的客户可能受影响。原来每月使用 55,000 次的客户，现在会超出新额度 5,000 次。这个例子的历史值由测试构造。

- `previousUsageThresholdPct` 是新额度相当于原额度的大致百分比。实际判断应核对客户用量和新上限。
- `fullUsageUnitCostChangePct` 假设前后都用满额度。实际账单还取决于用量和超额收费。缺少可比数据时对应数值为 null。
- `priorEvidence`、`latestEvidence` 和 `source` 用于复查历史证据、当前原文和定价页。按 `eventId` 在变化表中查找同一条记录。

清单为空时，先看 `outcome`、`needsReview` 和 `warnings`。首次建档、没有变化和证据不足都可能出现空清单。监测成功时，仍需单独检查 `delivery` 才能确认通知状态。

### 双套餐对照示例

以下为模拟条款，用于核对网页证据与模型结果一致时的判断。实际示例网站可能一直不调价。

| 套餐 | 首次记录 | 第二次记录 | 预期结果 |
| --- | --- | --- | --- |
| Starter | 每月 10 美元含 100 次请求 | 每月 10 美元含 80 次请求 | 1 条 `quota_cut_same_price` 事件 |
| Team | 每月 50 美元含 1,000 次请求 | 每月 50 美元含 1,000 次请求 | 0 条事件 |

打开 **Run summary → allowanceReview → cuts**。Starter 的 `allowanceChangePct` 为 −20，`fullUsageUnitCostChangePct` 为 25，`previousUsageThresholdPct` 为 80。第三次读取相同条款时不应新增事件。

需要自行复现时，可用自己管理的公开测试页。分别用两个标题展示套餐名，每个标题下分行写月费和额度，例如 `$10/month` 与 `100 API requests`。正文至少保留 150 个可读字符。使用独立测试表，G 列填入 `Monthly API cards. Expected plans: Starter, Team`。保持预览模式，在首次建档后只修改测试页上 Starter 的额度，网址和监测 ID 保持不变。等 Crawl 能读取到新正文后复跑，对照前后两条证据。

## 通知和定时

默认 `preview` 会写表，只在 **Run summary** 展示本次新事件的预览。`off` 只记录变化。两个发送节点默认禁用。试用无需注册 Slack 或设置邮箱。

- 在 **Monitor settings** 的 `channels` 选择 `slack`、`email` 或 `both`。
- Slack 需在 **Notify Slack** 绑定机器人凭据并启用节点，填写 `slackChannelId`，将机器人邀请进目标频道。
- 邮件需在 **Notify Email** 绑定 SMTP 凭据并启用节点，填写 `emailFrom` 和 `emailTo`，各限一个地址。
- 核对待发记录与接收目标后，再将 `mode` 改为 `live`。预览记录不会补发。遇到 `sending` 或 `check_delivery`，先核实服务商回执，避免重复发送。

默认定时为 Asia/Shanghai 每天 08:00，发布前按需调整。每对页签只保留一个写入者，避免重叠运行。Nstdata 接收网页地址，DeepSeek 接收页面片段和分析语境，Google Sheets 保存证据。仅用允许采集的公开页面，限制表格编辑权限，不要在任何输入列填写密钥或私人内容。
