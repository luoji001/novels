# 拾页书城 · information-novle

本地小说站点，独立于 `../information-novle-harness` 运行。TypeScript、Next.js App Router、PostgreSQL 16、Prisma、Auth.js、Tailwind CSS。读者页面和发布管理共用一个 Web 进程，排期由另一进程处理；网站不访问 Agent 的模型配置或创作目录。当前面向本地验收，不要直接暴露到公网。

## 本地启动

需要 Node.js 24 LTS 或兼容版本、pnpm 12、本机 Docker Compose。开发环境已在 macOS arm64、Node 26 验证。两个目录默认同级，或用 `AGENT_DIR` 指向 Agent 仓库。

```sh
pnpm install --frozen-lockfile
pnpm local
pnpm dev
```

在第二个终端同一目录运行 `pnpm worker`（每 10 秒检查到期任务）；也可运行 `pnpm worker --once` 单次检查。构建版使用 `pnpm build`，再运行 `pnpm start`，开发版、构建版请勿同时占用 3210。

- [书城](http://127.0.0.1:3210/) · [登录](http://127.0.0.1:3210/login) · [管理后台](http://127.0.0.1:3210/admin)
- `pnpm local` 首次创建权限 0600、Git 忽略的 `.env`，初始化管理员 `admin`，密码见 `ADMIN_PASSWORD`。重复执行不会重设密码。普通读者用登录页的注册按钮。切勿分享整个 `.env`。
- 本机 PostgreSQL 为 `127.0.0.1:55439`，Compose 项目 `shiye-local`，数据保存在独立卷。`docker compose stop db` 暂停并保留数据；重新运行 `pnpm local` 恢复。不要删除 `.env` 或数据卷。Web 仅监听回环地址，手机模拟不等于局域网真机访问。
- `pnpm local` 导入 11 本示例书（节选文字，非完整长篇）。封面背景来自 Unsplash，原始图片地址和转换脚本见 `scripts/photos.mjs`，图片已存于 `public/art`，页面不需要联网加载。正式使用前请替换为自己的内容和封面。

## 试用自动发布

Agent 需先安装依赖并编译核心模块，详见 [Agent 发布指南](../information-novle-harness/docs/publisher.md)。两个项目间传输的只有书籍资料、封面、最终正文及校验信息，不分享数据库。以下命令在**网站目录**执行，读取本地发布凭证，不向终端打印：

```sh
# 建立临时 InkOS 工作区，模拟模型决策，走真实写作管线和发布 HTTP，生成十章待审核的联调样书
pnpm agent:sync --demo-ten

# 将真实工作区中一本已审书的变更同步到本地（替换 book-id）
pnpm agent:sync --book book-id
pnpm agent:sync --book book-id --chapter 3
pnpm agent:sync --book book-id --retry
```

1. 打开后台 → 点书名 → 预览待审章节。新书默认人工审核；未公开任何章节时，前台也读不到书籍封面。
2. 第 1 章点“立即发布”。其余新稿可逐章定时，或勾选确认后批量排期（每次最多 100 章），默认北京时间每天 `08:00,20:00`。可配置其他逗号分隔的 `HH:mm`。模式调整只影响**后续**新稿；已有排期不会改动。
3. 自动模式只会公开符合条件的连续新章。缺失前章时后续任务保留，待补齐后由 Worker 重试。若前章晚于后章到期，补齐后可能集中发布，请在后台留意排期。整书下架只控制公开访问，不暂停排期。
4. 人工模式下已公开章节的修订仍转人工确认；自动/定时模式下修订已公开章节将自动发布替换旧版，旧版归档保留并可随时在后台回滚。驳回后需在 Agent 中修改、复审并产生新版本。书名等资料的新版推送会更新站点对应字段。
5. 读者可匿名阅读、点正文隐藏工具、左右键或滑动切章。登录后同步章节与段落位置；游客进度和个人阅读样式存在浏览器。阅读量按打开章节计，不是独立人数。

## 复测

```sh
pnpm exec playwright install webkit
pnpm verify
```

需要本机 Chrome、Docker、已构建的 Agent 核心包。`pnpm verify` 执行 Vitest、构建与类型检查、Playwright 端到端测试，最后将临时数据库的 `pg_dump` 恢复到另一空库核对。独立容器使用随机端口、临时凭证和内存卷，测试后停止并自动移除；不使用示例库或真实模型。`pnpm test:e2e` 只跑构建产物，请确保先构建最新版本。

覆盖：十章创作落盘与同步、审稿指纹、失败补发、同版本并发、旧稿拒绝、审核与回滚、缺章和定时任务、封面、下架、权限、书架、跨设备续读、320–1440px Chrome 视口和 WebKit iPhone 13 触摸模拟。无真实付费模型质量、物理手机、生产负载或公网部署验收。

## 当前边界

单一受信任发布来源 `inkos`，`PUBLISHER_TOKEN` 与管理员登录分开；站点校验正文与摘要一致，但信任发布器提供的审稿结论。封面限 5 MiB，转 WebP 后存 PostgreSQL。排期保存在版本表，访问量保存在事件表。大规模使用前另行设计凭证轮换、请求限流、统计清理、图片分发、离机备份、HTTPS 与内容合规流程。未接入支付、读者评论、离线阅读、推荐模型或云端服务。
