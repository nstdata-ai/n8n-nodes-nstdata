# 导入与测试商品错跳检测工作流 V1.3

店铺迁移后，旧链接能打开，仍可能进入另一款商品。这个工作流用迁移前的货号核对落地页主商品，标出疑似错误、允许的替代商品以及需要人工判断的链接。工作流只读取公开页面并生成 CSV，不会修改店铺。

[工作流介绍](README.zh-CN.md) · [下载 JSON](https://raw.githubusercontent.com/nstdata-ai/n8n-nodes-nstdata/main/docs/workflows/product-redirect-audit/audit-product-redirects.json) · [English](IMPORT.md)

![工作流分组及恢复路径](workflow.png)

## 先看一个容易漏掉的错跳

1. 下载上方 JSON 并保存为 .json 文件。若浏览器显示纯文本，可使用“另存为”。使用自托管 n8n，请管理员按[官方安装说明](https://docs.n8n.io/integrations/community-nodes/installation/verified-install/)安装 [Nstdata Crawl](https://n8n.io/integrations/nstdata-crawl/)。本次验证版本为 n8n 2.47.4 和 `@nstdata-ai/n8n-nodes-nstdata` 0.4.0。n8n Cloud 未实测。
2. 新建空白工作流，从右上角菜单选择 **Import from File** 并选中 JSON。保持 **Audit settings** 中的 `mode` 为 `demo`，点击 **Execute workflow**。演示不需要 API 凭据。
3. 打开 **Review findings**，应有 3 条 PASS、4 条 FIX、2 条 REVIEW。演示结果中 A02 和 A03 都指向 A103。A02 的旧货号仅在推荐区出现，因此即便返回 200，A02 仍应为 FIX。
4. 将 `repairDemo` 设为 true，`onlyIds` 设为 A02。再次运行只会输出这一行，修复后 A02 已通过。之后将开关复原、清空行号。

## 换成自己的店铺

在 **Read product pages** 与 **Resume Crawl tasks** 中选择同一份 Nstdata Crawl API 凭据。账号需要提交抓取和读取结果的权限。正式运行会消耗额度。只有公开的目标 URL 需交给 Crawl，原始目录和对照货号由 n8n 用来核对。避免在链接和表格中填写私人数据、签名参数或密钥。

在 **Audit settings** 集中配置。以下示例仅展示格式，域名和商品需要换成自己的真实数据。

```csv
id,old_url,expected_id,approved_id
R01,https://old.example.org/item/123,SKU001,
R02,https://old.example.org/item/124,SKU002,SKU244
```

| 设置 | 填写要求 |
| --- | --- |
| approvedHosts | 用逗号分隔旧站、中转站和新站的确切域名，例如 old.example.org,shop.example.org。不写协议、端口或路径。 |
| catalogCsv | 保留四列表头。每次 1–20 行，每行一个唯一行号、旧 HTTPS 链接、原货号、可选的已批准替代货号。无替代时保留最后的逗号。 |
| onlyIds | 首次填 R01 试跑，留空跑全批。多个行号用英文逗号分隔。 |
| publicFallback | 默认开启。在已经发生跳转的公开目标上，本地请求失败或收到 403、408、502、503、504 时允许 Crawl 独立核验。只想接受本地可访问结果时关闭。 |
| renderJS 和 waitForSelector | 默认静态。动态商品页可开启 JS，先留空选择器。`h1`、`body`、`html`、`*` 按空值处理。需要时再加明确的商品选择器。 |
| mode | 准备完成后切为 live，手动执行。 |

货号区分大小写并保留前导零。请用同一种编号体系。主款编号与颜色、尺寸等变体编号不可混用。链接只允许受信任的公开域名及有限的商品查询参数。域名配置不能代替网络出站控制。

## 阅读核验结果

**Review findings** 会给出汇总。**Download audit CSV** 生成文件，打开 Binary 面板下载，货号列按文本导入。优先查看 `wrongIds` 和 `sharedTargets`。将 `retestIds` 复制到 `onlyIds` 可复验异常和需要保护的同组链接。

| 结果 | 含义及处理 |
| --- | --- |
| PASS | 主商品与原货号或已批准的替代货号一致。使用远端证据时仍应单独检查访客是否能打开。 |
| FIX | 主商品错配、缺页、循环、首页或分类页等。改规则前核对停售与替代政策。 |
| REVIEW | 访问失败、证据冲突、缺少原始货号或规格未确认。补充证据后再核对。 |

`status_path` 和 `last_http` 记录本地路径与终点，`local_retry` 记录之前的临时错误。Crawl 的状态另列为 `crawl_http`。核验路径看 `verification_path`，取证记录看 `capture_history`。例如本地 403、Crawl 200 的条目即使核对出主货号，也不能据此断言本地访问恢复。此类错配会在 `remoteMismatchIds` 单列，不计入 `skuMismatchAt200`。

## 异常处理边界

- 最多跟随五个路径步骤。无响应或临时 408、502、503、504 且没有 Retry-After 时，整条路径额外尝试一次。未批准的跳转、登录挑战和 404 不会进入远端补查。
- 同一目标在本批去重。Crawl 初次等待设置为 65 秒。已取得任务号的中断或未完成任务，每轮等待 8 秒后再查原任务，通常最多两次。若第二次查询仍遇到连接中断或超时，允许最后一次结果读取。限流且无任务号时只允许明确的拒绝重提一次。未确认是否提交成功时不重发。已有执行被强制结束或实例重启后不会跨执行自动续跑。
- 如果未取得远端结果，在没有相反证据的情况下，会核对本地 200 页的主标题、可见标签和独立商品字段。缺少主标题时，需要唯一正文名称、厂商编号、结构化货号与商店编码相互印证。无法交叉验证、发现冲突或两端均无法访问时保留复核。原任务号仅在执行节点中使用，导出的 CSV 不包含任务号。重新手动运行会重新提交，可能产生费用。
- 本模板主要处理服务端跳转和英文商品标识。页面可能按地区、库存或默认规格变化。它不核验商品价格、库存，也不替商家批准替代关系。

## 怎样避免修好一条旧链接却弄坏另一条

打开 **Review findings**，在演示里找 A02 与 A03。它们现在落到同一款商品。A02 需要修，A03 应保留。**repairPlan** 按目标页汇总，优先列出需修记录多、受影响入口多的组。只调整 `fixIds`，保护 `keepIds`，先核对 `verifyIds`。把这一组的 `retestIds` 填回 **onlyIds**，把 `repairDemo` 设为 true 重跑，检查两条入口都正确。正式模式需先在站点上自行修复。

CSV 的 `result` 判断商品与路由，`route_access` 记录本地最后一跳的访问情况。即使远端商品匹配，本地 403 仍会进入 `accessCheckIds`。按 `release_action` 分工，CHECK_REDIRECT 查跳转规则，VERIFY_ACCESS 查本地可达性，VERIFY_PRODUCT 查商品证据，KEEP 代表本轮身份与本地 200 匹配。即使是 KEEP，只要同组有需修入口也应在修复后复测。查看 `retest_group` 可直接取得组内编号。HTTP 200 只能说明本次请求已收到响应，无法保证所有访客都能访问。网站不会被自动修改。
