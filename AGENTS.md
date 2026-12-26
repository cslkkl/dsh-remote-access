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

- 本地门禁（0.10.0 登录设备审计版）：`npm run check` 13/13 语法通过且 Prettier 全绿；`npm run smoke` 22 条全过（新增日志聚合/401忽略/UA分类/可信合并/在线统计，及 `/sessions`、`/sessions/trust`、`/sessions/setup` API）；`check-docs` 扫描 25 个 Markdown 无问题；Markdown 链接校验 0 error / 0 warning；换行检查无不一致；naming 7 declarations 兼容。
- 最终包（2026-12-27）：`dist/dsh-remote-access-0.10.0.tgz` 26 个文件、906198 bytes、SHA-256 `B667783AE2D96388FD3E20CCAA8A671A7AFD4D1D76327D4DB63D688DF126EDEA`，含 `lib/audit.js`、`assets/audit-panel.png`、三系统模拟真机与全部 Web/Desktop 运行代码。
- 审计配置验证：下载官方 Caddy `v2.11.9` Windows amd64 到临时目录，用真实 `caddy hash-password` 生成 bcrypt 后执行 `caddy validate --config ... --adapter caddyfile`，带 `log { output file /var/log/caddy/dsh-remote-access-access.log { roll_size 2mb; roll_keep 3; roll_keep_for 168h } format json }` 的新站点配置返回 `Valid configuration`（exit0）。仅本地语法验证，未启动真实 Caddy 服务或连接真实 VPS。
- 审计真实浏览器 UI 验证（隔离 DSH Web v0.10.0 构建，使用 Playwright 拦截 `/sessions` 合成数据）：配置状态后「已登录设备审计」卡片自动加载，首屏 ready、total2/online1/unknown1、2设备行、徽章在线/新设备/离线/可信设备；点击新设备的「标为可信」调用 `/sessions/trust` 成功、红色警告消失、通知「已标为可信设备」。随后 fixture 新增 Microsoft Edge·Windows 新 IP，再点「检测登录设备」→ 未确认数1、warn 通知「发现新的未确认设备：Microsoft Edge · Windows · 203.0.113.88」、3行；点红色「更换密码并下线全部设备」打开换密表单（`#dra-rotate-pass` visible），无页/控制台错误。reviewed screenshot `assets/audit-panel.png`（仅保留文档 IP 203.0.113.x，合成数据）。
- 真实 Host API（未配置隔离状态）验证：`GET /dsh-remote-access/sessions` 返回 ok/audit `{ready:false,configured:false,devices:[],total:0}`；`POST /sessions/setup` 返回502 `{ok:false,error:"尚未开通..."}`。本轮未连接真实 VPS，因此实际 SSH tail `/var/log/caddy/...`、新设备上线通知、`deployAudit` 对真实 Caddy 的平滑重载只由纯解析单测、路由/UI 合成测试和 Caddy validate 覆盖；首次在真实 VPS 使用时按 `/sessions/setup` 返回和面板提示排障。
- 0.9.0 三系统模拟真机版：`dist/dsh-remote-access-0.9.0.tgz` 24文件835013 bytes哈希 `B263...`；真实 Web/Desktop 三台样本切换与交互已验证，细节保留在 git 历史提交76a7b30。
- 三系统模拟真机真实 Web 验证（隔离 DSH CLI `0.3.0-rc.4`/Chromium，v0.9.0 代码）：标签精确为 `["iPhone 18 Pro Max","小米 18 Pro Max","Mate 90 Pro Max"]` 且一行；切到三台分别得到 frame `dra-phone-frame os-ios/os-android/os-harmony`、`role=group`、无 aria-hidden。iOS：ARIA `iPhone 18 Pro Max · iOS 27`、状态栏 9:41/Wi‑Fi/信号/电池、`.dra-preview-os="iOS 27 · 6.9″ OLED · 2868 × 1320"`；Android：`小米 18 Pro Max · Android 17 · 澎湃OS 4`、状态栏09:41/5G/信号/电池、`6.9″ LTPO · 2624 × 1208`；HarmonyOS：`华为 Mate 90 Pro Max · HarmonyOS 7.0`、状态栏09:41/5G/电量86/电池、`6.9″ 双层 OLED · 2848 × 1320`。三台渲染尺寸约240×509、236×502、238×502，中框色/壁纸/地址栏各不同。真实鼠标点 iOS 用户名/密码 `iosuser`/`IosPass12345` 与主表单同步、type=password；空地址点登录按钮聚焦 `#dra-vps`；无 page/console 错误。截图审阅后脱敏本地路径/随机端口更新 Web/Desktop 资产。
- 三系统模拟真机真实 Desktop 验证：官方 Desktop `0.4.0-rc.1` 隔离安装 v0.9.0 构建，真实窗口无错误加载新版面板；真实鼠标切换 `[小米, 华为, iPhone]` 依次得到 `os-android/os-harmony/os-ios`、对应系统版本与物理规格、状态栏09:41/5G→09:41/5G/86→9:41；手机输入 `desktopuser`/`DesktopPass12345` 与主表单同步且密码遮罩、焦点落 `dra-vps`、按钮变「开通并登录」，无控制台错误。更新 `assets/desktop-panel.png` 为官方 Desktop 中三样本真实截图；测试后进程与临时文件/AppData 已清理。Desktop connected 合成状态分支仍未单独自动化，Web 端完整覆盖。
- 0.8.0 历史最终包：`dist/dsh-remote-access-0.8.0.tgz` 758358 bytes、SHA `5917...`；官方 Desktop `0.4.0-rc.1`（Electron44.11.5/Node24.22.3）随机端口自动跟随、强制杀 GUI 后守护恢复可见窗口、正常关闭不再拉起均实测，细节见 git 历史提交 b539948/发布 v0.8.0。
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
- 0.9.0 本轮边界：三台是真机规格驱动的高保真外观/触控模拟器，不是运行 iOS/Android/HyperOS/HarmonyOS 固件、不是实际手机投屏；屏幕尺寸/分辨率/系统名称来自公开资料（Apple iPhone 18 Pro Max 技术规格、Xiaomi 18 Pro Max 官方规格/报道、HUAWEI Mate 90 Pro Max 官网规格）。三台共享已验证状态机，主要验证在默认 iOS 上做真实输入/焦点；Android/HarmonyOS 皮肤和标签切换在 Web/Desktop 真实点击验证，未对每台重复全量聊天矩阵。Desktop connected 合成状态未单独自动化；手机聊天仍为本地演示。
- 发布：`v0.10.0` Release 已上线并上传 tarball；`gh release download v0.10.0` 复核 906198 bytes、SHA-256 `B667783AE2D96388FD3E20CCAA8A671A7AFD4D1D76327D4DB63D688DF126EDEA`，与本地一致；`v0.9.0`、`v0.8.0`、`v0.7.0`、`v0.6.0`、`v0.5.0`、`v0.4.0`、`v0.3.0`、`v0.2.1` 历史资产保留（v0.9.0 未单发 Release，其三样本改动随 v0.10.0 发布）。
- GitHub Actions：0.10.0 功能提交的 [CI run 51997764155](https://github.com/cslkkl/dsh-remote-access/actions/runs/51997764155) 在 Node 24.22.3 上全绿：`npm ci`、语法、22 条冒烟、文档自检、格式检查。

## 待办

- [ ] 工具可见性：`apply()` 注册成功，但已存在的会话工具表不刷新；需重启并新开会话，未做热更新。
- [ ] 只覆盖 Debian/Ubuntu：安装脚本走 `apt-get`。
- [x] DSH 专属面板已交付：Web 与官方 Desktop 通用，侧栏入口、整页表单、自动检测与自动信任、状态/停隧道/换密、已登录设备审计与新设备警告、随 DSH 启动自动连接/意外退出自动重启开关、iOS/Android/HarmonyOS 三台模拟真机。
- [ ] 未发布到 npm：公共包名被另一项目占用，目前只走 GitHub Release / Git。
- [ ] 静态预签 cookie 到期续签需使用者重新开通；面板自动信任依赖 `configEditor` 与未被更高层 patch 覆盖的 profile，失败时回退手工 YAML。
- [ ] 三系统模拟真机是高保真外观/触控模拟器，不是真实系统固件或投屏；继续/新建/发送消息为本地演示，真实会话需从连接详情打开；已连接态自动化用拦截响应驱动，未对真实在线 VPS 截图。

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
- **模拟真机只留三台，外观与逻辑分开**：`DEVICES` 只能有 `iphone18promax/os-ios`、`xiaomi18promax/os-android`、`mate90promax/os-harmony`；物理规格元数据与逻辑视口比例保持一致，三标签一行。OS 皮肤只改 frame/状态栏/地址栏/壁纸颜色，不改共享的 onField/onRequestSetup/onProbe/聊天状态机。不要宣称运行真实固件；消息演示免责声明保留。
- **设备审计是旁路告警，不是新认证层**：Caddy 站点必须在 `encode gzip` 后带 JSON `log` 输出 `/var/log/caddy/dsh-remote-access-access.log`，provision 确保目录属主 caddy/750；Host 只 tail 该日志，忽略 status401，读取 remote_ip/User-Agent/ts/status/method/uri，不读 Cookie/Authorization。`trusted` 仅本机 devices.json 告警偏好，绝不放行请求也不能单设备踢人；强制下线唯一路径仍是 rotate 新密码轮换 gateSecret/DSH cookie。已有配置用 `/sessions/setup` 平滑部署，不改密码/门禁值。
- **`Get-NetTCPConnection` 在无管理员权限时把监听进程报成 PID 0**，据此判断"端口是否被占用"会误判并重复启动。用真实 TCP 连接探活。
