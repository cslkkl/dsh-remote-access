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
npm test             # node:test 单元回归：审计日志/失败尝试/保留期/Caddy 脚本
npm run check:docs   # 相对链接与文档双件自检
npm run check:pack   # 预览实际发布 tarball 的文件清单
npm run format       # Prettier 自动格式化
```

完整 Markdown 锚点、引用与换行检查使用维护者本机的 `maintenance-flow` 脚本；CI 运行语法、冒烟、`npm test`、文档自检与格式门禁。`dist/` 被忽略，不进入文档计数。

## 代码约束

- **零运行时依赖**：包清单不声明 `dependencies`；Host 半端只 import `node:` 内置模块或本仓相对路径；Client 半端是原生模块加载器 bundle，只从宿主模块表 `require('react')`，不 import 宿主 Client 包。需要新依赖时先在 issue 说明必要性。
- **产物即源码**：无构建步骤；改 `lib/` 后跑语法检查与冒烟，并实际从打包 tarball 安装一次验证加载。改 `lib/client/index.js` 还要在真实 DSH Web 与官方 Desktop 检查侧栏入口、页面渲染、三台模拟真机样本切换、鼠标交互与浅/深主题。Desktop 插件装到 `desktop` profile，需先启动一次应用初始化再完全退出；测试用独立 `DSH_HOME`，避免碰用户真实 profile。改 `supervisor.js` 需分别实测 Web 强制结束后的隐藏后台重启、Desktop 强制结束后的可见窗口恢复、正常退出标记与关闭开关。
- **注册即资源**：工具、定时器、子进程必须能在插件卸载时清理；隧道重试要能取消。
- **配置显式失败**：默认值集中在 `lib/config.js`，非法值抛错，不静默取默认。
- **面板走同源受鉴权 API**：`/dsh-remote-access/*` 保持 `auth: 'required'`；状态响应不回传哈希、cookie、旧入口密钥或私钥内容；生成的明文密码只出现在当次 `setup` 响应。自动信任只允许追加 `connection.trustedHosts`，不覆盖其它宿主配置。`/preflight` 保持只读，只读 `.pub` 指纹，远端探测只输出 `id -u`、系统名、Caddy 是否存在与监听状态。`/auto-start` 只接受布尔值，只写状态 `autoStart`；关闭时不强杀当前隧道，重启须跳过自动连接。`/auto-restart` 只接受布尔值，不能接收自定义命令或路径；守护只重启原 CLI，正常退出标记须阻止误拉起，关闭只结束守护自身。
- **界面只继承宿主 token**：Client 样式用 `--dsw-alias-*` 主题色与状态色，所有 UI 文案同时补 `zh` / `en`；自动检测要同时覆盖成功、缺失/失败与提示；三系统模拟真机是高保真可交互外观模拟，机身颜色可用品牌色、应用内容仍继承宿主 token；外观像按钮/输入框的元素必须是真实可聚焦控件并有点击反馈，消息演示必须标明不会发往真实 DSH，不伪装成真实投屏；窄屏保持单列无横向溢出。
- **认证契约谨慎改**：cookie authority、有效期、宿主签名密钥解析任一不一致都会静默 401；改动必须核对目标 DSH 版本并更新架构文档。
- **不把个人环境写进通用默认值**：个人路径、服务器地址、真实密钥、哈希与 cookie 一律不进入代码、测试或截图。

## 提交与 PR

- 提交信息用 Conventional Commits，例如 `fix(tunnel): ...`、`docs(guide): ...`、`feat(plugin): ...`。
- 一个 PR 聚焦一个主题；说明「改前是什么、改后是什么、怎么验证」，用户可见行为变化附复现步骤与测试结果。
- 新功能通常要同时覆盖：实现、`scripts/smoke.mjs` 用例、用户文档，以及适用时的架构说明。面板改动附真实页面验证结果与未覆盖的浏览器/主题边界。
- 发了新版本才改版本号；纯文档、测试或注释改动不单独发版。
- 文档一行一句、短段落、优先列表；相对链接要能解析，文件统一 LF 换行。
- 发布包用 `vX.Y.Z` 标签与 GitHub Release tarball，npm 分发名为 `dsh-remote-station`；旧名 `dsh-remote-access` 是另一个项目。
- npm 发布走 [Publish npm](.github/workflows/publish.yml) 的 GitHub OIDC：维护者在 npm 包 Trusted Publisher 登记 `cslkkl/dsh-remote-access` / `publish.yml` 后，可手动 `gh workflow run publish.yml -f tag=vX.Y.Z`；已存在版本只校验不覆盖，不用长期 npm token。

提交 PR 即表示你同意以仓库的 [MIT License](LICENSE) 授权你的贡献。
