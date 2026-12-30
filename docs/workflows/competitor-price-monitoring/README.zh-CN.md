# 在 Google Sheets 中监测竞品价格与套餐变化

[English](README.md) · **简体中文**

竞品月费仍是 9 美元，每月可用额度却从 1,000 次降到了 500 次。按用满额度计算，每次使用的成本翻了一倍。这个 n8n 工作流会检查公开定价页，把新旧报价、套餐额度和网页原文放在一起，方便产品、运营和市场团队核实变化。

**[导入与测试教程](IMPORT.zh-CN.md)** · [工作流 JSON](monitor-prices-and-quotas.json) · [监测表模板](State.csv) · [变化记录表模板](Changes.csv)

准备一份空白的私有 Google 表格即可开始。第一次手动运行会创建两个工作表，并检查 [CurrencyBeacon](https://currencybeacon.com/pricing) 和 [Open Exchange Rates](https://openexchangerates.org/signup) 的公开定价页。默认预览模式会写入表格，在 n8n 内显示拟发送的消息。试用时无需注册 Slack 或配置邮箱。

**第一次运行看哪里？** 打开 **Run summary**，确认 `outcome` 为 `OK`，两行都是 `Baseline`。监测范围涵盖 4 个 CurrencyBeacon 套餐和 3 个 Open Exchange Rates 付费套餐。打开表格的 `summary` 列核对月费和请求额度。首次运行只建立比较基线，零条变化是正常结果。

如果一页失败，另一页仍可单独建立基线。打开 `captureSummary` 查看任务 ID、失败阶段、错误码及重试记录。默认仅对明确失败且符合条件的任务补抓一次，可能额外计费。[查看重试规则和恢复步骤](IMPORT.zh-CN.md#重试与错误排查)

[下载 V7.5 工作流 JSON](https://raw.githubusercontent.com/nstdata-ai/n8n-nodes-nstdata/main/docs/workflows/competitor-price-monitoring/monitor-prices-and-quotas.json) · [查看完整工作流图](workflow.png)

![V7.5 六个功能分区及真实连接示意图](workflow.png)

## 计算新额度对应的用量临界点

打开第 6 区的 **Run summary → allowanceReview → cuts**。清单只收录本轮新增、已确认的同价减量事件，按用满额度时的单位成本涨幅排序，缺少可比数字的项目排在后面。旧通知重发、单独涨价、价格无法比较的额度变动都不会进入这份清单。

假设月费一直是 10 美元，月额度从 62,500 次降到 50,000 次。额度减少 20%，满额使用时每次请求的成本上升 25%。过去使用率超过 80% 的客户可能受影响。原来每月使用 55,000 次的客户，现在会超出新额度 5,000 次。这个例子的历史值由测试构造。

- `previousUsageThresholdPct` 是新额度相当于原额度的大致百分比。实际判断应核对客户用量和新上限。
- `fullUsageUnitCostChangePct` 假设前后都用满额度。实际账单还取决于用量和超额收费。缺少可比数据时对应数值为 null。
- `priorEvidence`、`latestEvidence` 和 `source` 用于复查历史证据、当前原文和定价页。按 `eventId` 在变化表中查找同一条记录。

清单为空时，先看 `outcome`、`needsReview` 和 `warnings`。首次建档、没有变化和证据不足都可能出现空清单。监测成功时，仍需单独检查 `delivery` 才能确认通知状态。

[双套餐示例和预期输出](IMPORT.zh-CN.md#双套餐对照示例)

## 哪些变化值得关注

以下为虚构示例。比较时需要先确认套餐、币种和计费周期是否一致。

| 之前 | 现在 | 如何判断 |
| --- | --- | --- |
| 9 美元含 1,000 次 | 9 美元含 500 次 | `quota_cut_same_price` 表示同价减量，额度下降 50%，用满时的单位成本上涨 100% |
| 每月 20 美元，支持 5 个并发请求 | 每月 24 美元，并发数不明 | 若启用了并发监测，记录涨价事件 `price_increase`，同时标记并发数待复核 |
| 月付 39 美元 | 年付折合每月 39 美元 | 付款承诺不同，先核实计费条款 |
| 已核实的套餐条件 | 条件相同 | 相同数值不会重复生成事件 |

## 工作流如何运行

```mermaid
flowchart TD
    A["手动检查或每日定时运行"] --> B["读取 Google Sheets 中启用的监测行"]
    B --> C["Nstdata Crawl 分批抓取公开定价页"]
    C --> D{"可以复用近期完整快照吗？"}
    D -->|可以| H["更新监测行状态"]
    D -->|需要重新提取| E["DeepSeek 从网页片段提取套餐"]
    E --> F["核对原文，比较计费条件一致的套餐"]
    F --> G["记录可确认的变化，标出待复核项"]
    G --> H
    H --> I["查看运行摘要和可选通知"]
```

1. **划定范围。** 每个页面和产品范围各占一行。可以在 `focus` 填写 `Core API plans. Main quota: included requests per month. Exclude add-ons.`，让工作流关注每月包含的请求次数，排除附加包。
2. **抓取网页。** Nstdata Crawl 支持渲染 JavaScript。尚未完成的任务会按编号继续查询。页面规范化后的内容不变且完整快照验证未满 7 天时，可以跳过模型提取。
3. **核对证据。** DeepSeek 提取候选值，工作流对照网页原文，再按套餐、币种、计费周期和计价单位比较。额度缺失时，能确认的涨价仍会记录。
4. **保存历史。** 先核对变化记录的写入结果，再更新用于下次比较的基线。重复运行时，相同的变化不应重复记账。Slack 和邮件发送默认关闭。

## 跑完看哪里

| 位置 | 建议查看的内容 |
| --- | --- |
| `PriceWatch_State` 监测表 | 每个监测对象占一行。查看 `state`、`last_issue`、`summary`。已保存的套餐数据在 `plans_json` 中。 |
| `PriceWatch_Changes` 变化记录表 | 每条事件占一行。将 `old_value`、`new_value` 与新旧证据 `prior_evidence`、`current_evidence` 和来源 `pricing_url` 对照。`_setup` 只是初始化标记。 |
| n8n 的 **Run summary** | 查看检查数量、异常提示、抓取状态、模型用量，以及新事件对应的 `slackPreview` 和 `emailPreview`。 |

**即使没有新事件，也要检查每行状态。** `Baseline` 表示首次成功建立比较基线。`Unchanged` 和 `No material change` 表示本次没有发现新的可比变化。`Waiting` 表示任务尚未完成。`Review` 可能表示只保存了部分信息，或者套餐匹配有疑问。待复核的行也可能包含已确认的价格变化。

## 适用范围与数据隐私

地域差异、月付年付切换、隐藏档位、促销和按量计费器都会影响抓取结果。首次观察到某档套餐也可能是因为此前没有展示。做决策前，请打开来源页面核实。`market` 字段只提供分析语境，不会改变抓取地区。

仅监测获准采集的公开页面。Nstdata 接收网址和渲染选项，DeepSeek 接收筛选后的页面片段、监测范围与市场信息，Google Sheets 保存任务编号、快照和证据。消息中可能包含私有表格链接。请限制表格编辑权限，密钥只保存在 n8n 凭据中。

V7.5 使用自托管 n8n 2.47.4、Nstdata Crawl 0.4.0 和 `deepseek-flash` 测试。[导入教程](IMPORT.zh-CN.md) 包含凭据配置、前两次运行检查、初始化恢复和定时设置。
