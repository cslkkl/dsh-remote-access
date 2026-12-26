# dsh-remote-access — 维护索引

## 全局规则（本项目特有）

- 零运行时依赖是硬约束：清单不声明 `dependencies`；Host 的任何 `import` 都指向 `node:` 内置模块或本仓文件；Client `lib/client/index.js` 是原生模块加载器纯 JS bundle，只从宿主模块表 `require('react')`，不 import 宿主 Client 包。`scripts/smoke.mjs` 会检查。发布包无编译步骤，`lib/` 即产物。
- 不碰 DSH 宿主的认证实现，只复用它的 cookie 算法；算法一旦与 `dsh-client-connection/lib/index.js` 不一致就静默 401。
- 面向用户的默认值走 `lib/config.js`，不写死在调用点。
- 设计决策与依据 → [.agents/notes/](.agents/notes/)
- 架构与防错清单 → [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- 模块手册 → [lib/README.md](lib/README.md)
- 用户门面 → [README.md](README.md)、[docs/GUIDE.md](docs/GUIDE.md)、[CONTRIBUTING.md](CONTRIBUTING.md)、[SECURITY.md](SECURITY.md)

## 常用命令

```bash
npm run check        # 语法 + 格式检查（门禁全集）
npm run smoke        # 离线冒烟：模块加载、apply 注册、Caddy 模板、包清单/元数据/零依赖
npm run check:docs   # 文档网络自检：本地链接 + 双件配对
npm run check:pack   # 预览实际打包内容
npm run format       # prettier 批量格式化
```

文档链接与锚点的完整校验（GitHub 语义）用 maintenance-flow 的脚本：

```bash
cd ~/.agents/skills/maintenance-flow
python check-markdown-links.py <项目目录> --fragments --refs
```

检查选择：

- 改 `lib/*.js` → `npm run check` + `npm run smoke`。
- 改 `lib/client/index.js` → `npm run check` + `npm run smoke`，并从打包 tarball 装进隔离 DSH Web，用浏览器核验侧栏入口、实时预览、390px 窄屏、浅/深主题与控制台错误。
- 改文档 → `npm run check:docs` + 上面那条链接校验。
- 改 `cordis.patch.yml` / `package.json` → `dsh --profile web --dump-config` 确认能合成。

## 验证快照

- 本地门禁（0.8.0 Web+Desktop 版）：`npm run check` 12/12 语法通过且 Prettier 全绿；`npm run smoke` 21 条全过（新增 engines 双版本、守护 desktop 模式读取与过期 PID 判 inactive、`/auto-restart` 布尔/状态、Client、自动信任与预检）；`check-docs` 扫描 24 个 Markdown 无问题；Markdown 链接校验 0 error / 0 warning；换行检查无不一致；naming 7 declarations 兼容。
- 最终包（2026-12-27）：`dist/dsh-remote-access-0.8.0.tgz` 24 个文件、758358 bytes、SHA-256 `5917C9DA4F2ECF862072964E93F69DAA1901294DBC047A400FECCF6F08057E89`，含 `assets/desktop-panel.png` 与 `lib/supervisor.js`。
- 最终包真实 Web 回归（DSH CLI `0.3.0-rc.4` / Node 24.22.3，隔离 `DSH_HOME`）：最终 tarball 安装启动 `dsh web --no-open --port 0`，真实 Chromium 打开面板，`GET /state.runtime={kind:"web",origin:"http://127.0.0.1:61333",localPort:61333}`（实际随机端口自动覆盖），两个开关、虚拟手机登录输入与主表单双向同步 `webuser`，无控制台错误。
- 官方 Desktop 实机（Windows x64）：从官方 `https://download.deepseek.com/desktop/dsh-latest-windows-x64.exe` 下载，文件 `deepseek-harness-0.4.0-rc.1-win-x64.exe`，313304568 bytes、SHA-256 `7C958EACA7F116AF43B3A22CFEFA0F432DBDDCBB7DB39C7AC277CFE906792A24`；Authenticode `Valid`，签名者 Hangzhou DeepSeek Artificial Intelligence Co., Ltd.，产品版本 `0.4.0-rc.1`。用 7z 解出到临时目录（未安装到系统），隔离 `DSH_HOME` 启动真实 `DeepSeek Harness.exe`：Electron `44.11.5` / Node `24.22.3` / Chrome `152.0.7977.169`，窗口标题 `DeepSeek Harness`、URL `dsh-app://app/`。官方 exe 的 Electron RunAsNode Host 是 GUI 主进程子进程；`DSH_PROFILE=desktop`、Electron Runtime 与原生 `webServer.getOrigin()` 均工作。
- Desktop 最终 tarball 安装加载：官方 Desktop 随附 `resources\runtime\cli\bin\dsh.cmd plugin --profile desktop add dist/dsh-remote-access-0.8.0.tgz` 成功（首次启动初始化后退出）；面板侧栏「远程访问」count=1，真实渲染自动检测（OpenSSH、id_ed25519 指纹、本机 DSH 随机端口）、两个 switch、可交互手机；`GET /state.runtime={kind:"desktop",origin:"http://127.0.0.1:59622",localPort:59622}`，无 page/console 错误。真实鼠标在 Desktop 虚拟手机输入 `desktopuser` / `DesktopPass12345` 与主表单同步且密码 type=password；空地址点手机登录按钮使 `document.activeElement.id="dra-vps"`；主表单填地址后手机按钮变「开通并登录」。Desktop 可交互手机未完成合成 connected 分支（Playwright `route` 捕不到 dsh-app 转发请求）；connected 聊天/抽屉由 Web 真实浏览器合成状态验证，同一 Client bundle 在 Desktop 实机渲染加载。
- Desktop 守护实测：在真实 Desktop 面板点击第二个开关，状态 `mode=desktop`，守护用官方 exe 的 `ELECTRON_RUN_AS_NODE=1` 运行，监视顶层 GUI PID（示例 guard22780→main2156）。只强杀 GUI main2156 后，守护存活并以同官方 exe、清除 RunAsNode 环境、`windowsHide:false` 启动新 main22408；`supervisor.json` 变 watching/restarts=1/childPid=22408，`tasklist` 显示新进程窗口标题 `DeepSeek Harness`，Host apply.log 记录新 PID29904加载；正常 `CloseMainWindow()` 关闭新窗口后主进程与守护退出、`supervisor.stop` 存在、未再重启。另一次运行时持久 `autoRestart=true` 启动自动布置 guard13256→main2396，正常 `app.close()` 后 guard/main 均退出、marker=true、restarts=0。所有测试进程与下载/解包临时文件、测试创建 AppData 已清理；用户真实 DSH web PID29352 未被重启。
- 0.7.0 历史 Web 守护实测：隔离 DSH 9312→强杀后 guard23524 存活并后台启动28704、restarts=1、apply.log新PID、单守护；写给正常退出标记后结束子进程无再拉起。0.7→0.8 均保留 Web 路径，最终包 Web regression 已过。
- 0.6.0 历史自启动开关验证：真实浏览器首开关初始开启，点击后状态/说明/通知更新并写 `autoStart=false`；进程重启后 `autoStart=false, autoReconnect=false, tunnelAlive=false`；再 POST 开启变 true/autoReconnect=true。当时隔离 profile 未配置真实 VPS，只验开关状态与托管标志。
- 0.5.0 历史页面验证：真实浏览器鼠标/键盘覆盖可交互手机输入/同步/真实表单提交触发、继续会话/新建对话/回车与点击发送/返回/连接详情抽屉/关闭，无控制台错误；连接状态和 `/setup` 成功用拦截合成响应。0.4.0 真实自动检测、0.3.0 四机型/390px/深浅主题验证见 git 历史。
- 面板 Host API 真机隔离验证：用合成状态文件（测试地址 203.0.113.10、无真实凭据）在隔离 profile 调 `POST /trust`，宿主 `configEditor` 实际把入口写入该隔离 profile 的 `cordis.patch.yml`，再次调用不重复写；`/state` 不返回合成 gateSecret/passwordHash/旧入口；未带宿主会话访问 `/dsh-remote-access/state` 返回 401；短密码 rotate 被拒绝、坏 JSON 返回 400。
- 真机链路（历史验证）：手机经自建 VPS 反代打开 DSH 页面 200、WebSocket `/api/remote.mux` 101。
- 0.8.0 本轮边界：实测范围为 Windows x64：DSH CLI Web `0.3.0-rc.4` 与官方签名 Desktop `0.4.0-rc.1`，未测 Linux/macOS Desktop、第三方社区 Electron 壳、真实公网手机/VPS 开通（未重新连接用户真实 VPS）。Desktop 正常关闭窗口实测能写停止标记不误拉起；Web 正常 Ctrl+C 历史用标记+结束验证，未自动化真实 Ctrl+C。重启守护不是 OS 服务，不保证电脑重启后自动布置；Desktop 重新拉起使用同 exe 默认参数并继承 env，实测 `DSH_HOME` 隔离 profile。手机聊天仍为本地交互演示。
- 发布：`v0.8.0` Release 已上线并上传 tarball；`gh release download v0.8.0` 复核 758358 bytes、SHA-256 `5917C9DA4F2ECF862072964E93F69DAA1901294DBC047A400FECCF6F08057E89`，与本地一致；`v0.7.0`、`v0.6.0`、`v0.5.0`、`v0.4.0`、`v0.3.0`、`v0.2.1` 历史资产保留。
- GitHub Actions：0.8.0 功能提交的 [CI run 51990058993](https://github.com/cslkkl/dsh-remote-access/actions/runs/51990058993) 在 Node 24.22.3 上全绿：`npm ci`、语法、21 条冒烟、文档自检、格式检查。

## 待办

- [ ] 工具可见性：`apply()` 注册成功，但已存在的会话工具表不刷新；需重启并新开会话，未做热更新。
- [ ] 只覆盖 Debian/Ubuntu：安装脚本走 `apt-get`。
- [x] DSH 专属面板已交付：Web 与官方 Desktop 通用，侧栏入口、整页表单、自动检测与自动信任、状态/停隧道/换密、随 DSH 启动自动连接/意外退出自动重启开关、四机型可交互虚拟手机。
- [ ] 未发布到 npm：公共包名被另一项目占用，目前只走 GitHub Release / Git。
- [ ] 静态预签 cookie 到期续签需使用者重新开通；面板自动信任依赖 `configEditor` 与未被更高层 patch 覆盖的 profile，失败时回退手工 YAML。
- [ ] 虚拟手机是可交互 UI 模拟器而非真实设备投屏；继续/新建/发送消息为本地演示（明确标注），真实会话需从连接详情打开；已连接态自动化用拦截响应驱动，未对真实在线 VPS 截图。

## 活跃坑

- **authority 必须与 Host 头逐字一致**：浏览器访问 `https://1.2.3.4/` 发 `Host: 1.2.3.4`（默认端口省略），签成 `1.2.3.4:443` 直接 401。
- **cookie 有效期不能超过宿主 `cookieMaxAgeDays`**：默认 30 天，签 365 天会被拒。要先调大宿主配置；静态预签到期后要重新 `setup` / `rotate`。
- **`remote_access_rotate` 必须带新密码**：浏览器缓存 Basic 凭据，只换 cookie 会自动重新认证；新密码必须与旧密码不同才等于撤销访问。
- **纯 Basic Auth 对 WebSocket 不可用**：升级请求不带凭据，401 反复触发认证挑战。当前只在首次登录用 `basic_auth`，后续靠 `dshgate` cookie；见 [当前方案](.agents/notes/2026-12-26-basic-auth-with-session-cookie.md) 与[历史依据](.agents/notes/2026-11-16-gate-cookie-over-basic-auth.md)。
- **宿主信任列表必须包含手机入口**：Caddy 保留原始 Host；未把公网 IP/域名加入 `connection.trustedHosts` 时 `/api` 返回 403。
- **npm 同名包不是本插件**：公共 npm 的 `dsh-remote-access` 由另一项目占用；只从 GitHub Release tarball、Git 地址或源码目录安装。
- **Client 清单在 DSH 启动时计算**：只改浏览器刷新不加载新面板；升级或改 `dsh.client` / `lib/client/index.js` 后要重启 `dsh web`。
- **面板状态接口必须保持脱敏**：`describePanelState` 只输出公开字段；不要把 `gateSecret`、`passwordHash`、cookie 或旧 `?k=` 入口加回 `/state`。自动信任改动 `connection` 行后依赖宿主 HMR，验证时看隔离 profile 的 `cordis.patch.yml`。
- **`/preflight` 必须只读**：只读取本机 `.pub` 指纹与远端 `id -u` / 系统 / Caddy / 监听状态；不读取私钥正文、不安装 Caddy、不改服务器或 `trustedHosts`、不发送密码。Client 自动预检要防抖、取消旧请求，失败提示不要当成开通失败。
- **`autoStart` 与 `autoReconnect` 不是同一个量**：前者是跨重启持久开关，后者是本次进程是否允许自动重连。启动回调必须 `autoReconnect = autoStartEnabled` 再 `autoTunnel()`；关闭 `autoStart` 只写状态，不能杀当前隧道；`setup` 写状态时必须保留当前 `autoStartEnabled`。
- **自重启是外部守护，不是插件自复活**：`supervisor.js` detached/stdio ignore；Web 守护隐藏后台、用原 Node/CLI entry/argv/cwd/env 并监视 Host PID；Desktop Host 是 Electron RunAsNode，守护用同 exe + `ELECTRON_RUN_AS_NODE=1`，必须监视 `process.ppid` 顶层 GUI PID，重启 spawn 时从 env 删除 `ELECTRON_RUN_AS_NODE` 并设 `windowsHide:false` 才能恢复真实可见窗口。PID 从 parent 轮询切到 owned ChildProcess 后指数退避。正常拆插件会写 `supervisor.stop`，重新 enable/apply 必须清掉；状态/停止只针对守护自身，不能杀当前 DSH；`setup`/`rotate` 必须保留 `autoRestart`。
- **Desktop 的 Host 端口每次启动会变**：`webServer.getOrigin()` 是唯一可信实际值；`refreshEffective`、`setup`、`/status`、隧道需使用 `runtimeLocalPort` 覆盖旧配置/状态，不能用 Electron GUI 的 `dsh-app://app` 或写死3080。插件宿主是 Electron RunAsNode 子进程，不能以 `process.versions.electron` 单独判 CLI/Desktop，守护自身带 `--supervisor`。
- **`Get-NetTCPConnection` 在无管理员权限时把监听进程报成 PID 0**，据此判断"端口是否被占用"会误判并重复启动。用真实 TCP 连接探活。
