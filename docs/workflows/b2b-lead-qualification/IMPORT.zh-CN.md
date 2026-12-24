# B2B 企业客户筛选工作流导入与测试教程

[English](IMPORT.md) · **简体中文**　|　[工作流与评分说明](README.zh-CN.md) · [工作流 JSON](nstdata-b2b-google-sheets-v8.json) · [读写检查表](leads-check.csv) · [企业样例](leads-test.csv) · [空白表](leads-template.csv)

准备一个 n8n 项目、一份有编辑权限的私有 Google 表格，以及 Google、Nstdata Crawl 和模型服务的凭据。先在 `Check` 工作表验证读写权限，再切换到 `Sample` 测试 5 家企业，最后用 `Leads` 处理自己的名单。

**费用提示**　`Check` 样例按原样运行时不会调用抓取服务或模型。`Sample` 和正式名单会访问真实网站，可能产生抓取和模型费用。

## 1. 下载文件并安装 Nstdata Crawl

在 GitHub 打开下表中的文件，点击 **Download raw file** 下载原文件。如果拿到的是 ZIP 压缩包，请先解压。

| 文件 | 导入位置 |
| --- | --- |
| [nstdata-b2b-google-sheets-v8.json](nstdata-b2b-google-sheets-v8.json) | 只把这一份工作流文件导入 n8n。 |
| [leads-check.csv](leads-check.csv) | 导入 Google 表格，工作表命名为 `Check`，用于验证读写。 |
| [leads-test.csv](leads-test.csv) | 工作表命名为 `Sample`，用于抓取和评分测试。 |
| [leads-template.csv](leads-template.csv) | 工作表命名为 `Leads`，已预填 100 个可用编号，供你填写企业官网。 |

在 n8n 点击 **+**，搜索 **Nstdata Crawl**。如果还没安装，请选择 [Nstdata Crawl 节点](https://n8n.io/integrations/nstdata-crawl/)并安装。没有安装权限时，请让实例所有者或管理员[启用并安装已验证的社区节点](https://docs.n8n.io/integrations/community-nodes/installation/verified-install/)。

npm 包名为 `@nstdata-ai/n8n-nodes-nstdata`。模板已在 n8n 2.47.4 和节点包 0.4.0 上验证导入。

## 2. 把工作流导入 n8n

1. 在可以使用相关凭据的项目中新建空白工作流。
2. 打开右上角 **…** 菜单，选择 **Import from File** 或 **Import JSON**，具体名称取决于编辑器版本。选择刚才下载的工作流 JSON。可参阅 [n8n 导入说明](https://docs.n8n.io/workflows/export-import/)。
3. 先看左上角的黄色配置说明。画布共 42 项，包括 34 个执行节点、1 张黄色总览和 7 张白色分区便签。第 1 区有 **Start a batch** 和 **Sheet settings**，第 6 区核对写回结果，第 7 区显示批次汇总。如果 Crawl 节点显示未知，请先检查节点包是否安装成功。
4. 测试阶段保持工作流未发布。保留原有的英文节点名和表达式，其他节点会按名称引用它们。

## 3. 准备一份 Google 表格

新建一份[空白 Google 表格](https://sheets.new)。选择 **文件 → 导入 → 上传**，上传 `leads-check.csv`。导入位置选择 **插入新工作表**，将底部新出现的标签重命名为 `Check`。用同样的方法把另外两份 CSV 导入**同一份表格**，分别命名为 `Sample` 和 `Leads`。可参阅 [Google 表格导入说明](https://support.google.com/docs/answer/40608?hl=zh-Hans)。

检查每个工作表的第 1 行。表头应从 **A 列到 U 列**，共 21 列。前三列依次为 `lead_id`、`website`、`status`，最后一列为 `run_id`。如果内容全挤在 A 列，请重新导入，分隔符选择逗号。

回到 n8n，打开 **Sheet settings**，在 **Fields to Set** 下设置以下三项。

| 字段 | 第一次测试填写 | 说明 |
| --- | --- | --- |
| `spreadsheetId` | 你的表格文件 ID | 复制表格网址中 `/d/` 和 `/edit` 之间的部分。不要粘贴整个网址或 `gid`。 |
| `tabName` | `Check` | 表格底部的工作表名称，注意大小写和空格。 |
| `limit` | `10` | 每批处理 1–50 行。重复和无效网址也占名额。 |

例如，网址为 `https://docs.google.com/spreadsheets/d/YOUR_SHEET_ID/edit#gid=123` 时，只填 `YOUR_SHEET_ID` 对应的实际内容。4 个 Google Sheets 节点会自动读取这组设置。

## 4. 为 8 个节点绑定 3 类凭据

在 n8n 的 **Credentials** 中创建或选择凭据。密钥仅填在凭据中，避免放进表单、表格、工作流 JSON 或截图。

| 凭据 | 需要逐个选择凭据的节点 |
| --- | --- |
| Google Sheets（4 个） | **Read lead rows**、**Refresh before write**、**Update matching leads**、**Read back saved rows** |
| Nstdata Crawl API（3 个） | **Read page and discover links**、**Retry entry once**、**Read selected pages** |
| OpenAI（1 个） | **Enrich and assess with OpenAI** |

### Google Sheets

选择以下一种方式，4 个节点使用同一份有表格编辑权限的凭据。

**方式一 · 服务账号（模板默认）**

已有可用的服务账号凭据时，将这份测试表格共享给服务账号邮箱，权限设为**编辑者**，再在 4 个节点中选中该凭据即可。

如果需要新建[服务账号凭据](https://docs.n8n.io/integrations/builtin/credentials/google/service-account/)，按以下步骤操作。

1. 在同一个 Google Cloud 项目中启用 [Sheets API](https://console.cloud.google.com/apis/library/sheets.googleapis.com) 和 [Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com)，创建[专用服务账号](https://console.cloud.google.com/iam-admin/serviceaccounts)。无需授予整个项目的编辑权限。
2. 如果组织允许创建密钥，选择 **Keys → Add key → Create new key → JSON**，妥善保管下载的文件。**服务账号 JSON 含私钥，切勿用它导入工作流。**
3. 在 n8n 新建 **Google Service Account API** 凭据。将 `client_email` 填入 **Service Account Email**，将 `private_key` 的完整值填入 **Private Key**。保留首尾标记行和实际换行，去掉 JSON 外层引号和逗号，然后保存。
4. 在 Google 表格点击**共享**，将该服务账号邮箱添加为这份文件的**编辑者**，常规访问权限保持受限。如果组织限制访问“我的云端硬盘”，可使用获准的共享云端硬盘或下方的 OAuth2 方式。

**方式二 · OAuth2**

在 4 个 Google Sheets 节点中将 **Authentication** 改为 **OAuth2**。使用 n8n Cloud 时，如有 **Sign in with Google** 按钮，可直接登录。自托管用户请参阅 [Google OAuth2 配置说明](https://docs.n8n.io/integrations/builtin/credentials/google/oauth-single-service/)，将 n8n 显示的重定向地址原样复制到 Google 的 Web 应用客户端设置中。4 个节点均选择同一份授权凭据。

### Nstdata Crawl 和模型

- 在 [Nstdata 控制台](https://app.nstdata.io/)获取 API Key，创建 **Nstdata Crawl API** 凭据，绑定全部 3 个抓取节点。记得配置重试节点 **Retry entry once**。
- 创建 [OpenAI 凭据](https://docs.n8n.io/integrations/builtin/credentials/openai/)，选择账号有权调用的模型。模板中的 `gpt-4.1-mini` 为示例。开启 **Output Content as JSON**，关闭 **Simplify Output**，保留包含 JSON 内容的完整响应。
- 使用 OpenAI 兼容服务时，在凭据里填写 **Base URL**，在模型节点填写服务商提供的模型 ID。确认接口支持 JSON 输出，且能从 `choices[0].message.content` 读取结果。保存工作流。

## 5. 验证 Google 表格读写

确认 `tabName` 为 `Check`，点击 **Execute workflow** 运行整个工作流。仅执行触发器时，提交表单后就会停止。打开标题为 **Which companies meet your requirements?** 的表单，填写前两项。以下中文示例可以直接复制，两轮测试使用相同内容。

**Your product or service（产品或服务）**

> 我们提供数据采集 API，帮助客户采集公开的商品价格、库存和搜索结果，用于日常监测和客户报告。

**Ideal customer profile（目标客户画像）**

> 目标客户是定期为客户监测价格、库存或搜索结果的 B2B 软件商和数字营销机构。排除消费食品品牌和连锁餐厅。

**第一次测试时，后两项留空。** 使用自己的名单时，再根据需要填写。

- **Hard requirements · one per line（硬性条件）**。每行一个可以单独验证的条件。例如第一行填“必须提供面向企业的软件”，第二行填“排除连锁餐厅”。画像中带有明确限制词的语句也可能被识别。必须核验的条件建议单独填写。
- **Required operating markets · all must match（必须覆盖的经营市场）**。填 `Spain` 表示必须在西班牙经营或服务当地客户。填 `Spain, Canada` 表示两个市场都要覆盖。若只需满足其中一个，请分批评估。总部或注册地要求请另列为硬性条件。

条件合计最多 10 项，每项最多 300 个字符。硬性条件栏总长最多 900 个字符，经营市场栏最多 160 个字符。地区核验能识别的中英文表述和地名别称有限，生僻地名建议用官网上的写法。若证据不足且没有其他明确冲突，该行会进入 `Review`，分数留空。

点击一次 **Enrich pending rows**，保持页面打开，等待结果。可参阅 [n8n 表单测试说明](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.formtrigger/)。

| 行编号 | `Check` 表中的预期结果 |
| --- | --- |
| C01 | `Done` 和 `KEEP EXISTING ROW` 保持原样。 |
| C02 | `status` 为 `Duplicate`，`issue` 为 `duplicate_url`。这条网址与 C01 属于同一主机名。 |
| C03 | `status` 为 `Invalid`，`issue` 为 `invalid_url`。 |

使用上面的中文示例，汇总页应显示**已核对写入 2 / 2、已评分 0、跳过 1**。这一步只验证读写，尚未验证模型和抓取服务。再次运行并提交相同表单，应显示“没有待处理的网址”。

## 6. 用 5 家公开企业测试完整流程

在 **Sheet settings** 将 `tabName` 改为 `Sample`，`limit` 保持 `10`。保存后重新运行整个工作流，提交第 5 步的相同内容。该步骤可能需要几分钟。

- **T01–T05** 是真实企业。检查 `Done` 行是否有行业、分数、原文证据和下一步建议。未评分时查看 `issue`。
- **T06** 应标为 `Duplicate`，**T07** 应标为 `Invalid`。**T08** 的 `KEEP EXISTING ROW` 应保持不变。
- 如果所有更新都通过核验，预计显示**已核对写入 7 / 7**。其中两行是重复和无效标记，实际评分数最多为 5。请参考[状态与评分说明](README.zh-CN.md)检查未评分的行。

## 7. 换成自己的企业名单

将 `tabName` 改为 `Leads`。从 `L001` 开始，每行在 `website` 列填一个公开官网，保留唯一的 `lead_id`，`status` 留空。先将 `limit` 设为 `1`，检查第一条结果后再提高批量上限。

汇总页出现“留待下批”时，再次提交表单即可继续。如需重评已完成的行，请先备份旧结果，再将该行的 `status` 改为 `Retry` 并重新提交。只编辑表格不会启动工作流。

**分享正式表单前请先设置访问权限。** 模板默认未开启表单身份验证。请在 **Start a batch** 配置身份验证，仅允许可信用户使用，保存并发布后再分享 **Production URL**。导入多份模板时，为每份设置不同的表单路径。能提交表单的人也能触发付费请求和表格更新。

## 常见问题

| 现象 | 排查方法 |
| --- | --- |
| 节点未知或找不到操作 | 确认安装的包名和版本。安装后重新打开工作流。 |
| 无头浏览器打开测试表单时返回 HTTP 401 | **Start a batch** 默认会过滤自动化访问。请在普通浏览器里打开 n8n，点击 **Execute**，填写弹出的测试表单。 |
| 汇总页显示无法读取表格 | 打开 **Read lead rows**。如在读到第一行前连接就已中断，确认本次执行结束后再试。若在写回阶段出错，先核对已保存的行。 |
| RS256 或私钥格式错误 | 确认填入完整的 `private_key`，包含首尾标记和真实换行。`private_key_id` 只是编号。 |
| 403、404 或读取失败 | 核对表格 ID、工作表名称、两个 Google API、文件共享权限及 4 个节点所选账号。 |
| 能读不能写 | 检查编辑权限和受保护区域。保留 21 列表头、`lead_id` 匹配设置及原字段映射。 |
| 没有待处理的网址 | 检查所选工作表、网址和状态。空网址会跳过，已完成行需设为 `Retry` 才会重跑。 |
| `Review` 或 `Waiting` | 结合 `issue` 和[状态说明](README.zh-CN.md)确认原因，处理后仅重试相关行。 |
| 待写入行变更或部分写入未核对 | 暂停并发运行，先检查原行、`run_id` 和 `checked_at`。部分更新可能已成功。 |
| 表单关闭或超时 | 再次提交前，先查看 n8n 执行记录和目标工作表。遇到较慢的网站时，减小每批行数。 |
