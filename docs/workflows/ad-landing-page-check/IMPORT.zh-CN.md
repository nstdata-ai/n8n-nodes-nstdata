# 跨国家广告落地页核验 V4.1 导入与使用教程

[English](IMPORT.md) · **简体中文** · [演示结果说明](README.zh-CN.md) · [高清流程图](workflow.png)

## 1. 安装并导入

1. 请实例所有者或管理员按 [n8n 官方安装步骤](https://docs.n8n.io/integrations/community-nodes/installation/verified-install/)搜索并安装已验证的 [Nstdata Crawl](https://n8n.io/integrations/nstdata-crawl/) 社区节点。本次使用自托管 n8n 2.47.4 和 `@nstdata-ai/n8n-nodes-nstdata` 0.4.0。其他版本和 n8n Cloud 尚未实测。
2. 在 GitHub 打开 [V4.1 工作流文件](verify-ad-offers-by-market.json)，点击 **Download raw file**。如果浏览器直接展示 [JSON 原文](https://raw.githubusercontent.com/nstdata-ai/n8n-nodes-nstdata/main/docs/workflows/ad-landing-page-check/verify-ad-offers-by-market.json)，请保存为扩展名为 `.json` 的文件。
3. 在自己的 n8n 项目中新建空白工作流。打开右上角菜单，选择 **Import from File**，导入刚才的文件。[n8n 导入说明](https://docs.n8n.io/workflows/export-import/)
4. 画布应包含 1 张黄色总览便签、6 个白色分区和 19 个执行节点。工作流从 **Run preflight** 手动运行，无需发布、连接表格或广告账户，也不依赖其他工作流。

## 2. 先运行演示

打开 **Campaign settings**。保持 `mode=demo`、`onlyIds` 为空、`checkMarketSelector` 开启，点击 **Execute workflow**。演示使用六条内置广告，忽略自填的 `offers`，无需配置密钥。

| 操作 | 打开 Review launch list 核对 |
| --- | --- |
| 首次运行 | 总计 6 条，其中 1 条一致、3 条暂缓、2 条复核。1 条暂缓来自选择国家后的页面。 |
| 关闭 `checkMarketSelector`，再运行全部样例 | 1 条一致、2 条暂缓、3 条复核。 |
| 重新开启，`onlyIds` 填 `GB02` | 仅输出 1 条暂缓，原始页面价格未确认，英国页面存在已核实的价格冲突。 |

打开 **Download evidence CSV → Binary**，下载 `offer-review.csv`。首轮应有 6 行数据和 48 列。每次执行独立生成一份文件。改为自己的广告前，先清空 `onlyIds` 并恢复地区页开关。

## 3. 配置正式运行所需的两份凭据

所有密钥仅填入 n8n 的 Credentials。请勿写进报价行、网址、代码或请求头。

| 节点 | 配置方法 |
| --- | --- |
| **Submit a capture** 和 **Read Crawl result** | 选择同一份 Nstdata Crawl API 凭据。账号需有抓取额度和目标国家的代理使用权限。 |
| **Find offer evidence with DeepSeek** | 使用 n8n 内置 [DeepSeek API 凭据](https://docs.n8n.io/integrations/builtin/credentials/deepseek/)，填写可访问 [deepseek-flash](https://api-docs.deepseek.com/quick_start/pricing/) 的 DeepSeek 密钥。保留模板中的接口地址与认证方式。 |

公开版使用 `deepSeekApi`。如果原先将密钥保存在 OpenAI 兼容凭据里，请在 n8n 新建一份 DeepSeek 凭据并选中它。无需注册 OpenAI 账号。

## 4. 填入待检查的广告

在 **Campaign settings** 中替换整个 `offers` 字段。一行一条广告，用半角竖线分隔，以 `#` 开头的行会被忽略。前 8 列必填，跳过中间的可选项时保留分隔符。以下两行只演示格式。正式运行前请改成你有权核验的公开 HTTPS 地址，`.example` 示例域名会被拒绝。

~~~text
# ID|country|URL|plan|amount|currency|billing|unit|trial|card|term|eligibility
AD1|GB|https://studio.example/business|Studio Business|10|GBP|month|seat||||
AD2|US|https://studio.example/business|Studio Business|12|USD|month|seat|14d|no|month|new
~~~

| 字段 | 填写方法 |
| --- | --- |
| ID | 唯一编号，1 至 41 个字符，以英文字母或数字开头，可包含短横线和下划线。 |
| country、URL | 填两位国家代码和广告原始落地页。英国填 `GB`。去掉网址片段，不使用登录链接、签名链接和带个人追踪信息的网址。 |
| plan | 页面上显示的套餐名称。仅在核验明确标注的起步价时使用 `@starting`。 |
| amount、currency | 正常价格及大写币种代码，金额必须为正数，最多两位小数。免费试用或首期折扣结束后按正常价填写。 |
| billing、unit | 付款周期填 `month`、`year` 或 `once`。计价单位填 `seat`、`plan` 或 `item`。年付但展示月均价时填月均金额，周期填 `year`。 |
| trial、card | 试用时长可填 `14d` 或 `3m`。要求银行卡填 `yes`，明确承诺无需银行卡填 `no`。 |
| term、eligibility | 合约期限填 `month` 或 `year`。仅限新客填 `new`，所有用户均可享受填 `all`。广告未承诺的可选条件留空。 |

支持的国家代码为 `US GB DE JP CA AU FR ES IT NL IN SG BR NZ IE`。币种为 `USD CAD GBP EUR JPY AUD SGD INR BRL NZD`。可选地区和文本语言覆盖范围不同，核验规则主要覆盖英语、德语和日语。

## 5. 先用一条真实广告试跑

1. 在 `onlyIds` 填入新列表中的一个 ID，切换 `mode` 为 `live`。执行前核对下表中的开关。
2. 对照原页面检查引用、币种和付款周期，地区链接上的证据另行核实。保存 CSV。
3. 多条 ID 用英文逗号分隔，清空则跑全批。每批最多 20 行、5 个国家、25 个首轮任务。每种国家和网址组合计算一次，开启地区探测后每个国家另加两次。后续补查会增加调用。

| 设置 | 默认行为 |
| --- | --- |
| `checkRoutes` | 默认开启。多国家运行必须开启。对比 Cloudflare 共用地址和按国家区分的两次探测。两次探测与目标网页是不同请求。 |
| `renderJavaScript` | 默认关闭。动态页面可开启首次渲染。**Submit a capture** 里的 **Render JavaScript** 读取任务标记，保留表达式。出口探测不渲染。 |
| `checkMarketSelector` | 默认开启。发现符合规则的国家入口时，可增加普通和渲染抓取以核实冲突。只允许原始链接参与判断时关闭。 |
| `extraCaptureLimit` | 默认每批最多 12 次替代提交。设为 0 可禁止因丢失提交回执而重新付费抓取。首次抓取、探测及计划内补查仍可能计费。 |

## 6. 复核证据和处理异常

- **原始页面**。看 `entryResult`、`priceOnEntry`、`evidence`、`marketEvidence`。即使价格正确，缺少必要条款仍可能需要复核。
- **地区选择**。当 `scope=MARKET_SELECTOR` 时，检查 `selectorURL`、`selectorPrice`、`selectorEvidence`。该规则只处理适用的简单月付方案，需确认同站国家入口和普通抓取、渲染抓取的证据一致。地区页只能触发暂缓。
- **地区信号**。检查 `sharedCountry`、`uniqueCountry`、`cacheCheck` 和 `traceReuse`。两个国家展示相同内容可能完全正常。出口探测无法证明目标页请求的实际 IP，证据不足时请人工确认。
- **等待与间隔**。每次发出一个操作，同时最多保持 3 个在途任务。一次执行内，同一网址再次提交前，从上次提交回执和最后读取结果的较晚时点起至少间隔 16 秒。这个间隔不保证服务端缓存已失效。
- **抓取异常**。已取得 ID 的任务最多读取 6 次。丢失提交回执时，单任务最多额外提交 2 次，并受整批上限约束。识别到 Crawl HTTP 401、402、403、429 或 503 时停止剩余队列。已完成的任务仍可能产生结果。复跑前先检查权限、余额和服务状态。
- **模型异常**。模型返回为空或格式异常时，规则仍可利用已核实的页面原文。执行成功也可能包含 `REVIEW`，需要逐项查看。

用 `reviewIds` 查看待复核项，用 `retestIds` 同时选中暂缓和复核项。复制到 `onlyIds` 后重跑。新的运行可能再次产生费用。

## 费用与数据流向

正式运行会将网址和国家交给 Nstdata。Cloudflare 接收通过 Crawl 发出的出口探测，DeepSeek 接收选取的页面片段、套餐名、计费周期和片段标记。请只使用公开且无敏感信息的输入，分享 CSV 前检查其中的 ID、网址和引文。原始执行数据请保密。工作流不会更改广告账户，也不核验登录后优惠、结账总价、法律合规或广告平台审核结果。
