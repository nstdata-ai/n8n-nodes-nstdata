# 网站迁移后的商品错跳检测

[中文导入教程](IMPORT.zh-CN.md) · [English](README.md) · [下载工作流 JSON](https://raw.githubusercontent.com/nstdata-ai/n8n-nodes-nstdata/main/docs/workflows/product-redirect-audit/audit-product-redirects.json)

网站迁移后，旧商品链接能打开，也可能指向了另一件商品。这个 n8n 模板用迁移前的货号核对最终页面的主商品，生成按落地页分组的修复清单，列出该改、该保留和需要补证据的入口。

![从迁移清单、跳转检查到分组修复和 CSV 导出](workflow.png)

## 先看两条同样返回 200 的链接

演示中，A02 和 A03 都跳到售卖 A103 的页面。推荐区出现了 A102，直接搜索整个页面容易漏掉这次错跳。

| 旧链接 | 预期货号 | 主商品货号 | 处理方式 |
| --- | --- | --- | --- |
| A02 | A102 | A103 | FIX，只修改 A02 的跳转规则 |
| A03 | A103 | A103 | PASS，保留当前规则，修复后一起复测 |

安装 [Nstdata Crawl](https://n8n.io/integrations/nstdata-crawl/) 后导入 [JSON](audit-product-redirects.json)，无需凭据即可运行离线演示。在 **Review findings** 查看 **repairPlan**。把 **repairDemo** 设为 true，**onlyIds** 填入 `A02,A03` 再运行。两条都应通过。

## 如何核验真实店铺

1. 在 **Audit settings** 填入旧网址、原货号和已批准的替代货号，每批最多 20 行。
2. n8n 逐跳检查已批准的域名，Nstdata Crawl 读取商品页。多个入口指向同一网址时共享一次采集。
3. 工作流核对主商品和所选规格。证据冲突、规格不明时保留人工复核。
4. 下载 CSV，按 **repairPlan** 修复并复测。若 **accessCheckIds** 有记录，即使商品匹配，也需单独确认本地访问情况。

本模板只读，不自动修改店铺。演示使用虚构数据，正式运行可能消耗额度。在自托管 n8n 2.47.4 和 Nstdata Crawl 0.4.0 上验证，配置方法和适用边界见[中文导入教程](IMPORT.zh-CN.md)。
