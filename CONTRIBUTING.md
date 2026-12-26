# 贡献指南

欢迎修文档、报问题和提 PR。这个仓库维护的是可直接安装的 DSH Host 插件，改动尽量小而完整。

## 开始之前

- 先读 [AGENTS.md](AGENTS.md) 的全局约束与文档地图；架构契约在 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。
- 用户安装、开通、配置与排障说明在 [docs/GUIDE.md](docs/GUIDE.md)；改对外行为时同步该文档和根 [README.md](README.md)。
- 安全问题不要公开开 issue，按 [SECURITY.md](SECURITY.md) 私下报告。

## 本地开发

要求 Node `^24.22.3 || >=26.13.1`。项目无编译步骤，`lib/` 就是发布产物；`dsh plugin --profile web add ./` 可把工作区直接装进一个测试 profile。

```bash
npm ci --ignore-scripts
npm run check        # node --check + Prettier 只读检查
npm run smoke        # 离线冒烟：注册、配置、cookie、Caddy、包清单、SSH 错误处理等
npm run check:docs   # 相对链接与文档双件自检
npm run check:pack   # 预览实际发布 tarball 的文件清单
npm run format       # Prettier 自动格式化
```

完整 Markdown 锚点、引用与换行检查使用维护者本机的 `maintenance-flow` 脚本；CI 运行语法、冒烟、文档自检与格式门禁。

## 代码约束

- **零运行时依赖**：包清单不声明 `dependencies`；`lib/` 只 import `node:` 内置模块或本仓相对路径。需要新依赖时先在 issue 说明必要性。
- **产物即源码**：无构建步骤；改 `lib/` 后跑语法检查与冒烟，并实际从打包 tarball 安装一次验证加载。
- **注册即资源**：工具、定时器、子进程必须能在插件卸载时清理；隧道重试要能取消。
- **配置显式失败**：默认值集中在 `lib/config.js`，非法值抛错，不静默取默认。
- **认证契约谨慎改**：cookie authority、有效期、宿主签名密钥解析任一不一致都会静默 401；改动必须核对目标 DSH 版本并更新架构文档。
- **不把个人环境写进通用默认值**：个人路径、服务器地址、真实密钥、哈希与 cookie 一律不进入代码、测试或截图。

## 提交与 PR

- 提交信息用 Conventional Commits，例如 `fix(tunnel): ...`、`docs(guide): ...`、`feat(plugin): ...`。
- 一个 PR 聚焦一个主题；说明「改前是什么、改后是什么、怎么验证」，用户可见行为变化附复现步骤与测试结果。
- 新功能通常要同时覆盖：实现、`scripts/smoke.mjs` 用例、用户文档，以及适用时的架构说明。
- 发了新版本才改版本号；纯文档、测试或注释改动不单独发版。
- 文档一行一句、短段落、优先列表；相对链接要能解析，文件统一 LF 换行。
- 发布包以 `vX.Y.Z` 标签和 GitHub Release tarball 分发；同名 npm 包属于另一个项目，发布前先确认分发渠道。

提交 PR 即表示你同意以仓库的 [MIT License](LICENSE) 授权你的贡献。
