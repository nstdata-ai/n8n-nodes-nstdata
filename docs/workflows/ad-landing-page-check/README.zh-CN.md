# 跨国家广告落地页核验

[English](README.md) · **简体中文**

[下载 V4.1 工作流 JSON](https://raw.githubusercontent.com/nstdata-ai/n8n-nodes-nstdata/main/docs/workflows/ad-landing-page-check/verify-ad-offers-by-market.json) · [导入与使用教程](IMPORT.zh-CN.md) · [查看高清流程图](workflow.png)

一条英国广告承诺每位用户每月支付 10 英镑。点击后，首页要求选择国家，选英国后同一套餐显示每月 15 英镑。投放团队该改广告、换链接，还是先核实当地报价？

这套 n8n 工作流会建议暂缓这条广告，附上英国页面的冲突证据，同时保留“原始链接价格未证实”的判断。它只提供投放建议，不会连接或改动广告账户。

![工作流六个分区、共享抓取队列、离线演示和两个结果出口](workflow.png)

## 先看六条演示

安装 [Nstdata Crawl 节点](https://n8n.io/integrations/nstdata-crawl/)并导入[工作流](verify-ad-offers-by-market.json)。保持 **Campaign settings → mode** 为 `demo`，执行工作流。六条广告均为虚构示例，演示无需密钥，也不调用外部 API。

打开 **Review launch list**，预期得到 **1 条一致、3 条暂缓、2 条复核**。在 **Download evidence CSV → Binary** 下载 `offer-review.csv`，应有 6 行数据、48 列。

| 广告 | 结果 | 判断依据 |
| --- | --- | --- |
| UK01 | 暂缓 | 页面展示月均价格，实际要求按年付款。 |
| DE01 | 暂缓 | 广告承诺无需银行卡，试用页要求填写银行卡。 |
| US01 | 一致 | 套餐、价格、计费和广告声明的试用条件一致。 |
| JP01 | 复核 | 页面要求先选国家，未显示可核实的报价。 |
| CA01 | 复核 | 两次地区探测结果不同，目标页面显示美国方案。 |
| GB02 | 暂缓 | 选择英国后显示 15 英镑，广告写 10 英镑，原始页面仍未确认价格。 |

要复现开头的场景，在 `onlyIds` 填入 `GB02` 后重新运行。结果应为 `entryResult=REVIEW`、`scope=MARKET_SELECTOR`、`result=HOLD`。关闭 `checkMarketSelector` 再跑，结果变成 `REVIEW`。地区页可以提供冲突证据，只有原始落地页能支持“一致”的结论。

## 工作流的六个分区

1. **校验广告内容**。核对输入，合并网址和国家都相同的抓取任务。
2. **抓取与恢复**。正式模式提交公开页面，按任务 ID 查询结果，错开同一网址的连续抓取。
3. **核验地区证据**。对照出口探测与页面地区标识，必要时核对原站提供的国家入口。
4. **准备证据**。演示使用内置示例，正式模式截取目标套餐附近的价格原文。
5. **核实套餐条款**。DeepSeek 协助选择引文，工作流再用规则核对币种、价格、付款周期、计价单位和附加条件。
6. **汇总与复测**。查看结果，下载证据，筛选需要重测的广告编号。

## 如何使用结果

| 结果 | 后续操作 |
| --- | --- |
| MATCH · 一致 | 本次访问的原始页面支持广告声明。保存证据和检查时间。 |
| HOLD · 暂缓 | 存在可核实的冲突。先看 `scope`，区分原始页面和选择国家后的页面。 |
| REVIEW · 复核 | 检查地区信号、页面和缺失条款，补齐证据后再决定是否投放。 |

`reviewIds` 只列待复核项，`retestIds` 同时包括暂缓和复核项。将后者复制到同一批广告的 `onlyIds`，即可只重跑相关广告。每次运行独立生成文件，离开编辑器前请保存 CSV。

## 适用范围

已测试自托管 n8n 2.47.4、`@nstdata-ai/n8n-nodes-nstdata` 0.4.0 和 `deepseek-flash`。社区节点安装见 [n8n 官方说明](https://docs.n8n.io/integrations/community-nodes/installation/verified-install/)。正式运行需要 Crawl 和 DeepSeek 凭据，可能产生费用。

本模板核验公开文本，规则主要覆盖英语、德语和日语。它无法确认个人结账价格、每次请求实际使用的出口 IP 或广告平台的最终审核结果。输入限制、数据流向和故障排查见[中文导入教程](IMPORT.zh-CN.md)。
