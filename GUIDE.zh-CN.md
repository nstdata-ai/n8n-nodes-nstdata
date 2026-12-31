<p align="center">
  <img src="https://raw.githubusercontent.com/nstdata-ai/nstdata-mcp-server/45fd0e479df7509165e3e8d6adbc32503c5d1010/docs/assets/mcp-banner.png" alt="Nstdata — Power AI Agent with Internet Data" width="960">
</p>

<h1 align="center">Nstdata Crawl for n8n</h1>

<p align="center">
把表格或 Webhook 传来的网址抓取成 Markdown、HTML 或链接列表，交给下一个 n8n 节点。
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@nstdata-ai/n8n-nodes-nstdata"><img src="https://img.shields.io/npm/v/%40nstdata-ai%2Fn8n-nodes-nstdata?logo=npm" alt="npm 包版本"></a>
  <a href="https://github.com/nstdata-ai/n8n-nodes-nstdata/actions/workflows/check.yml"><img src="https://img.shields.io/github/actions/workflow/status/nstdata-ai/n8n-nodes-nstdata/check.yml?branch=main&amp;label=checks" alt="main 分支自动检查"></a>
  <a href="https://github.com/nstdata-ai/n8n-nodes-nstdata/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT 许可证"></a>
</p>

<p align="center">
  <a href="https://app.nstdata.io/"><img src="https://img.shields.io/badge/Dashboard-4F46E5?style=for-the-badge&amp;logo=googlechrome&amp;logoColor=white" alt="Nstdata 控制台"></a>
  <a href="https://docs.nstdata.io/zh-CN/docs/crawl/"><img src="https://img.shields.io/badge/Crawl_API_Docs-2563EB?style=for-the-badge&amp;logo=readthedocs&amp;logoColor=white" alt="Crawl API 文档"></a>
  <a href="https://discord.gg/sMsfTzCpe7"><img src="https://img.shields.io/badge/Join_our_Discord-5865F2?style=for-the-badge&amp;logo=discord&amp;logoColor=white" alt="加入 Discord"></a>
  <a href="https://x.com/nstdata"><img src="https://img.shields.io/badge/Follow_on_X-000000?style=for-the-badge&amp;logo=x&amp;logoColor=white" alt="在 X 上关注 Nstdata"></a>
</p>

[English](https://github.com/nstdata-ai/n8n-nodes-nstdata#readme) · [简体中文](https://github.com/nstdata-ai/n8n-nodes-nstdata/blob/main/GUIDE.zh-CN.md)

---

## 先选择你的 n8n 部署方式

- **自托管 n8n。** 在画布上点加号，搜索 **Nstdata Crawl**。有安装权限的所有者或管理员可以从节点面板安装。若要安装指定 npm 版本，也可按下方步骤使用对应的安装包。
- **n8n Cloud。** 在画布上搜索 **Nstdata Crawl** 并选择官方认证节点。如果工作区还没安装，请让所有者或管理员点击 **Install**。把节点加到画布后，选择自己的 Crawl API Key 凭据。Cloud 中可用的版本以节点面板为准。[n8n 官方目录](https://n8n.io/integrations/nstdata-crawl/)

安装后，每条输入记录对应一个网页抓取任务。你可以在当前节点等正文，也可以把任务 ID 传给下游稍后查询。[每日咖啡晨报示例](#示例工作流--每日咖啡晨报)展示了如何把商品页整理成一封定时邮件。

## 包名和已有工作流

完整包名是 `@nstdata-ai/n8n-nodes-nstdata`。如果已经使用旧包，先导出并备份工作流。在 JSON 副本中，将 Nstdata 节点的 `type` 从 `n8n-nodes-nstdata.nstdataCrawl` 改成 `@nstdata-ai/n8n-nodes-nstdata.nstdataCrawl`。在测试实例安装新包、导入副本，选好 Crawl 凭据并验证成功后，再切换生产环境。两个包注册的凭据类型相同，同一实例保持一个包启用。

## 下载 0.4.0

[下载仓库 ZIP](https://github.com/nstdata-ai/n8n-nodes-nstdata/archive/refs/heads/main.zip)，解压后在包含这个 README 的目录打开终端。ZIP 里有源码、安装脚本，以及已经编译好的 [0.4.0 安装包](https://github.com/nstdata-ai/n8n-nodes-nstdata/raw/refs/heads/main/downloads/nstdata-ai-n8n-nodes-nstdata-0.4.0.tgz)，可以直接安装。下文命令适用于 macOS、Linux 或 Windows 的 WSL 环境。

以下专属节点安装步骤适用于已启用社区节点的**自托管 n8n**，需要能操作部署 n8n 的电脑或容器。已在 **n8n 2.47.4** 上验证。

## 方式一 · Docker 或 Docker Compose

1. 运行 `docker ps`，找到运行 n8n 主程序的容器名。下例使用 `n8n-local`。官方镜像的数据目录为 `/home/node/.n8n`；将它挂载到持久卷或宿主机目录后，重建容器也能保留节点。
2. 在刚解压的仓库目录运行下列命令。请把第一行改成你的容器名，并等当前工作流执行完毕后再重启。

```sh
container=n8n-local
archive=nstdata-ai-n8n-nodes-nstdata-0.4.0.tgz
docker cp "downloads/$archive" "$container:/tmp/$archive"
docker exec -i -u node "$container" sh -s -- "/tmp/$archive" /home/node/.n8n < scripts/install-local.sh
docker restart "$container"
```

3. 重新打开 n8n 编辑器，点击 **Add node（添加节点）**，搜索 **Nstdata Crawl**。如果另外部署了执行工作流的 worker，请在各个执行进程使用相同版本的节点，并重启对应进程。

## 方式二 · 直接在电脑上运行 n8n

如果是用 Node.js 在本机启动 n8n，先等当前工作流执行完毕并停止服务。用平时启动 n8n 的系统用户，在解压后的仓库目录运行下列命令。若数据目录经过自定义，请把 `$HOME/.n8n` 换成实际存在的目录。脚本使用系统中的 `node`、`tar` 和 `sh`。

```sh
sh scripts/install-local.sh downloads/nstdata-ai-n8n-nodes-nstdata-0.4.0.tgz "$HOME/.n8n"
```

按原来的命令或服务管理方式重新启动 n8n，刷新编辑器并搜索 **Nstdata Crawl**。这两种安装方式都会把节点放到选定数据目录下的 `nodes/node_modules/@nstdata-ai/n8n-nodes-nstdata`。

## 连接你的 Nstdata 账号

1. 登录 [Nstdata 控制台](https://app.nstdata.io/)，获取具有 Crawl 权限的 API Key。
2. 在画布上添加 **Nstdata Crawl**，凭据类型使用 **Nstdata API Key**。打开凭据选择框，选择 **Create new credential（新建凭据）**，输入 Key 并点击 **Save（保存）**。
3. 看到 **Connection tested successfully** 就表示 Key 验证成功。连接测试读取账号信息。执行抓取时，服务会使用这把 Key 所属账号的 Crawl 权限与额度。

其他工作流可以直接选择这份已保存的凭据。如果你已有 n8n 的 **Simplified Custom Auth** 凭据，并已将 Nstdata Key 配置到 `X-API-Key` 请求头，可选择 **Reuse HTTP Request Credential** 复用。

## 第一次抓取网页

连接 **Manual Trigger（手动触发）→ Nstdata Crawl**。操作选择 **Scrape a Page**，URL 填 `https://example.org/`，输出选择 **Markdown**，返回方式保留 **Wait for Content**，然后执行工作流。成功时，输出中会有 `status: "completed"`、`taskId` 和 `markdown`。下一节点用 `{{ $json.markdown }}` 就能读取正文。

| 节点操作 | 输入 | 输出 |
| --- | --- | --- |
| Scrape a Page · 抓取网页 | 每条记录一个 HTTP(S) 地址，如 `{{ $json.url }}` | 所选格式的内容，或立即返回任务 ID |
| Get Scrape Result · 查询结果 | 已提交任务的 `taskId` | 当前任务状态，完成后返回结果 |
| Read Referenced Content · 读取引用 | `markdownRef` 或 `htmlRef`，以及对应内容类型 | `markdown` 或 `html` 字段里的正文 |
| Prepare Knowledge Document · 网页转知识库文档 | 每项传一个 URL，也可以填写同一页面已有的任务 ID 续查 | 页面标题、Markdown 正文和带原文链接的分段数组 `chunks` |
| Crawl Website | 起始网址、最大页数和深度 | 站点任务 ID |
| Get Website Crawl Results | 站点任务 ID 和可选游标 | 状态、每页 Markdown 和下一批游标 |

提交动态页时可以打开 JS 渲染；默认关闭，等待时间可设为 1000–30000 毫秒，默认 5000 毫秒。多页抓取默认最多三页、深度一。轮询同一个站点任务 ID，完成后每批读取两页。

等待超时时，节点会保留原任务 ID，并返回 `timedOut: true`。把该 ID 传给 **Get Scrape Result** 可以续查。再次执行 **Scrape a Page** 会创建新任务，可能再次使用额度。下游节点应先判断任务已完成，再读取正文。服务端返回内容截断标记时，输出会带上 `truncated: true`。

### 0.4.0 的抓取选项

在 **Scrape a Page**、**Prepare Knowledge Document** 或 **Crawl Website** 里设置。选项只在新提交的任务中生效，查询已有任务不会重新抓取。旧工作流可沿用原配置。

| 选项 | 用法 |
| --- | --- |
| 代理国家 · Proxy Country | 填写两位国家代码，如 `US`、`DE` 或 `JP`。留空沿用服务默认路由。代理流量可能单独计费，网站也可能根据语言或 Cookie 选择地区。 |
| 移除网页元素 · Remove Selectors | 填写 CSS 选择器，如 `nav, footer, .ad`，在提取前移除匹配的内容。 |
| 等待指定元素出现 · Wait for Selector | 先开启 JS 渲染，再填写 CSS 选择器。可与渲染等待时间一起使用。关闭 JS 时忽略此设置。 |
| 使用 Cookie · Use Cookies | 默认关闭。只在你有权访问的站点使用专用凭据，避免把 Cookie 写进工作流。 |

**试一次动态网页。** 输入 `https://quotes.toscrape.com/js/`，代理国家填 `US`，开启 JS 渲染并设为 `3000` 毫秒，等待 `.quote`，移除 `.tags`。运行后检查正文中的作者和名言，标签栏应已移除。这个公开示例无需登录。

**可选的 Cookie 示例。** 新建一份 **Nstdata API Key** 凭据，填写 API Key，在 **Cookies JSON** 中保存下面的示例。选择这份凭据并在节点里打开 **Use Cookies**。复用 HTTP Request 凭据时不提供此开关。

```json
[{"domain":"quotes.toscrape.com","name":"locale","value":"en"}]
```

每项必须有 `domain`、`name`、`value`。只接受与提交网址主机名完全匹配的域名、HTTPS 和默认端口 443。默认 `path` 为 `/`，`httpOnly` 为 `true`，`secure` 必须为 `true`。多页任务会将设置用于站点抓取。启用后，Nstdata 会收到 Cookie 并用于向目标站点发送请求。只使用低权限、短期 Cookie，避免个人登录凭证。限制可使用凭据和查看结果的成员，网页可能回显私人数据。

### 把网页作为知识库的资料来源

[下载可导入的示例工作流](examples/webpage-to-knowledge.json)，导入后选用自己的 Crawl 凭据即可运行。

上游传入 URL，在 Nstdata Crawl 中选择 **Prepare Knowledge Document**。节点默认请求主体内容的 Markdown，按标题和段落切分，保留代码块和表格。先筛选 `knowledgeStatus = ready`，再用 **Split Out** 拆分 `chunks`。每段都有正文 `text`、标题层级 `headings`、页面地址 `sourceUrl` 和引用链接 `citation`，可以交给文档加载器或数据库。只有标题带有明确的页内链接时，引用才会定位到该章节。单个过长的代码块或表格会标记 `oversize: true`，由下游决定如何处理。

遇到截断、空正文、目标 HTTP 错误或任务仍在运行时，分段数组为空。等待超时可用原 URL 和返回的 `taskId` 填入 **Existing Task ID** 续查，避免重复提交。向量化和写库由下游节点完成。

## 示例工作流 · B2B 企业客户信息补全与智能筛选

在 Google Sheets 填入企业官网，通过 n8n 表单提交产品介绍和目标客户画像。硬性条件每行填一条，必须覆盖的市场单独填。Nstdata Crawl 抓取官网后，工作流将企业信息、原文证据和跟进建议写回原行。明确违反任一硬性条件时得 0 分。没有明确冲突但证据不足时，分数留空，标记为 `Review`。

先用[读写检查表](docs/workflows/b2b-lead-qualification/leads-check.csv)验证表格权限，这一步不会调用抓取服务或模型。再用[五家公开企业样例](docs/workflows/b2b-lead-qualification/leads-test.csv)测试完整流程。

[工作流与评分说明](docs/workflows/b2b-lead-qualification/README.zh-CN.md) · [中文导入教程](docs/workflows/b2b-lead-qualification/IMPORT.zh-CN.md) · [工作流 JSON](docs/workflows/b2b-lead-qualification/nstdata-b2b-google-sheets-v8.json)

## 示例工作流 · 网站迁移后的商品错跳检测

旧链接即使返回 HTTP 200，也可能跳到错误商品。用迁移前的货号核对主商品，排除推荐区干扰。多个入口共用一个落地页时，按组列出需要修改和应该保留的链接。安装节点后无需凭据即可运行离线演示。

[工作流介绍](https://github.com/nstdata-ai/n8n-nodes-nstdata/blob/main/docs/workflows/product-redirect-audit/README.zh-CN.md) · [导入和复测](https://github.com/nstdata-ai/n8n-nodes-nstdata/blob/main/docs/workflows/product-redirect-audit/IMPORT.zh-CN.md) · [下载工作流 JSON](https://raw.githubusercontent.com/nstdata-ai/n8n-nodes-nstdata/main/docs/workflows/product-redirect-audit/audit-product-redirects.json)

## 示例工作流 · 每日咖啡晨报

这份工作流从 Counter Culture Coffee 的目录选出最多三款有 12 oz 规格在售的咖啡，用 Nstdata Crawl 读取商品页，再把商品图片、价格和简报发到邮箱，邮件附带完整的 HTML 文件。

1. 保存[咖啡晨报工作流 JSON](docs/workflows/coffee-shelf.n8n.json)。在 GitHub 上打开文件后，点击 **Download raw file** 下载。
2. 在已安装 **Nstdata Crawl** 节点的自托管 n8n 里新建空白工作流。点编辑器右上角 **… → Import from File（从文件导入）**，选择刚下载的 JSON。
3. 分别打开 **Nstdata Crawl · 读取商品页** 和 **核对已有任务**，都选用自己的同一份 **Nstdata API Key** 凭据。
4. 打开 **发送咖啡简报**，选择自己的 SMTP 凭据，将示例发件地址换成邮箱服务允许的发件人，将收件地址换成自己的邮箱。只想预览的话，可以先在 **生成咖啡简报** 点 **Execute step**，在 **Output → JSON** 查看 `html` 和 `emailHtml`。
5. 测试投递时选择手动触发器 **活动现场运行**，点击 **Execute workflow**。在收件箱打开附件 **coffee-shelf.html** 即可查看完整简报。要每天发送，再保存并发布工作流，使用 **每天 09:00** 触发器（上海时区）。

## 后续更新与回退

下载目标版本的仓库和 `downloads/` 中对应的安装包，将上面的文件名换成新版本，然后重复安装步骤。脚本会先检查安装包，并在替换时打印旧版节点的备份路径。它只替换节点文件，已保存的工作流和凭据保存在 n8n 数据目录中。建议保留上一次验证可用的安装包。

重启后，打开节点检查已保存凭据，再抓取一个网页验收。需要回退时，使用旧版安装包重复安装并重启。如果搜不到节点，请检查实际数据目录、`nodes/node_modules/` 中的安装位置和 n8n 启动日志。如果凭据验证失败，请核对 Key，并确认 n8n 能连接 `api.nstdata.io`。

## 从源码构建

开发者可在已安装 Node.js 和 npm 的环境中运行以下命令。项目使用 n8n node CLI 和 TypeScript，测试通过模拟 API 响应运行。`npm pack` 会在当前目录生成本地安装包，可用同一脚本安装。

```sh
npm ci
npm run lint
npm test
npm pack
```

[Crawl API 文档](https://docs.nstdata.io/docs/crawl) · [n8n 自托管节点安装文档](https://docs.n8n.io/integrations/creating-nodes/deploy/install-private-nodes/) · [MIT 许可证](LICENSE)
