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

- 本地门禁（0.6.0 自启动开关版）：`npm run check` 11/11 文件语法通过且 Prettier 全绿；`npm run smoke` 20 条全过（含 `/auto-start` 布尔校验、状态 `autoStart` 更新、Client 加载器、自动信任与预检）；`check-docs` 扫描 22 个 Markdown 无问题；Markdown 链接校验 0 error / 0 warning；换行检查无不一致。
- 打包与真实页面（2026-12-27，DSH 0.3.0-rc.4）：`dist/dsh-remote-access-0.6.0.tgz` 22 个文件、578605 bytes、SHA-256 `6F227D145169E2654EC4053F40429F30190E5814A14B42FD14E95C27908B722B`。
- 自启动开关浏览器/持久化验证：全新隔离 `DSH_HOME` 安装 v0.6.0，在真实浏览器打开面板，`role=switch` 初始 `aria-checked=true`；鼠标点击后变为 false，提示「已关闭：下次启动 DSH 不再自动连接」，说明更新为关闭文案；Host 实际写入 `{version:1,autoStart:false}`。结束进程并重启 DSH 后 `GET /state` 返回 `autoStart=false, autoReconnect=false, tunnelAlive=false`；再 `POST /auto-start {"enabled":true}` 返回 `enabled=true, autoStart=true, autoReconnect=true`，文件更新为 true。该隔离 profile 未配置真实 VPS，所以验证了开关状态与托管标志，未实际拉起真实隧道。
- 0.5.0 历史页面验证：真实浏览器鼠标/键盘覆盖可交互手机输入/同步/真实表单提交触发、继续会话/新建对话/回车与点击发送/返回/连接详情抽屉/关闭，无控制台错误；连接状态和 `/setup` 成功用拦截合成响应。0.4.0 真实自动检测、0.3.0 四机型/390px/深浅主题验证见 git 历史。
- 面板 Host API 真机隔离验证：用合成状态文件（测试地址 203.0.113.10、无真实凭据）在隔离 profile 调 `POST /trust`，宿主 `configEditor` 实际把入口写入该隔离 profile 的 `cordis.patch.yml`，再次调用不重复写；`/state` 不返回合成 gateSecret/passwordHash/旧入口；未带宿主会话访问 `/dsh-remote-access/state` 返回 401；短密码 rotate 被拒绝、坏 JSON 返回 400。
- 真机链路（历史验证）：手机经自建 VPS 反代打开 DSH 页面 200、WebSocket `/api/remote.mux` 101。
- 0.6.0 本轮边界：开关关闭后不强杀当前隧道是设计行为；重启跳过自动连接通过状态标志验证；人工 `setup` 保持关闭值并仅临时连接由代码路径保证。手机内聊天仍为本地交互演示。
- 发布：`v0.6.0` Release 已上线并上传 tarball；`gh release download v0.6.0` 复核 578605 bytes、SHA-256 `6F227D145169E2654EC4053F40429F30190E5814A14B42FD14E95C27908B722B`，与本地一致；`v0.5.0`、`v0.4.0`、`v0.3.0`、`v0.2.1` 历史资产保留。
- GitHub Actions：0.6.0 功能提交的 [CI run 51980228085](https://github.com/cslkkl/dsh-remote-access/actions/runs/51980228085) 在 Node 24.22.3 上全绿：`npm ci`、语法、20 条冒烟、文档自检、格式检查。

## 待办

- [ ] 工具可见性：`apply()` 注册成功，但已存在的会话工具表不刷新；需重启并新开会话，未做热更新。
- [ ] 只覆盖 Debian/Ubuntu：安装脚本走 `apt-get`。
- [x] DSH 专属面板已交付：侧栏入口、整页表单、自动检测与自动信任、状态/停隧道/换密、随 DSH 启动自动连接开关、四机型可交互虚拟手机。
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
- **`Get-NetTCPConnection` 在无管理员权限时把监听进程报成 PID 0**，据此判断"端口是否被占用"会误判并重复启动。用真实 TCP 连接探活。
