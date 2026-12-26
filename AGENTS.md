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

- 本地门禁（0.4.0 自动检测版）：`npm run check` 11/11 文件语法通过且 Prettier 全绿；`npm run smoke` 20 条全过（含 Client 加载器、四机型、脱敏、自动信任 mock、`/preflight` 本地发现、远端探测成功/权限失败解析）；`check-docs` 扫描 20 个 Markdown 无问题；Markdown 链接校验 0 error / 0 warning；换行检查无不一致。
- 打包与真实页面（2026-12-26，DSH 0.3.0-rc.4）：`dist/dsh-remote-access-0.4.0.tgz` 22 个文件、567373 bytes、SHA-256 `2E46D89AEADA18E010A035B2B40E76E2545DE2205ADAA878DFA583EC1F3D75A1`。全新 `DSH_HOME` 安装 v0.4.0 并冷启动 `dsh web`：面板自动显示真实 OpenSSH 版本、本机 `id_ed25519` 与 SHA256 指纹、实际 DSH 端口，并自动把私钥路径回填进表单；输入 `127.0.0.1:9` 后无需点击，防抖预检更新为「SSH 端口不可达」并提示检查地址/端口/安全组 22，虚拟手机同步新地址，无控制台错误。
- 0.3.0 历史页面验证：真实隔离页面四机型切换、表单实时映射、390×844 单列无横向溢出、浅色与 `prefers-color-scheme: dark` 宿主 token 均通过；自动信任实际写入隔离 profile。0.4.0 新增检测区沿用同一 token/响应式规则，本轮重点回归自动检测逻辑。
- 面板 Host API 真机隔离验证：用合成状态文件（测试地址 203.0.113.10、无真实凭据）在隔离 profile 调 `POST /trust`，宿主 `configEditor` 实际把入口写入该隔离 profile 的 `cordis.patch.yml`，再次调用不重复写；`/state` 不返回合成 gateSecret/passwordHash/旧入口；未带宿主会话访问 `/dsh-remote-access/state` 返回 401；短密码 rotate 被拒绝、坏 JSON 返回 400。
- 真机链路（历史验证）：手机经自建 VPS 反代打开 DSH 页面 200、WebSocket `/api/remote.mux` 101。
- 0.4.0 本轮边界：真实浏览器验证了本机发现与 TCP 不可达路径；**已验证 root 的远端免密成功路径只做了解析函数单测**，未在真实 VPS 重跑；面板开通与换密成功路径继续复用真机工具 execute。预检只读、不安装 Caddy、不改服务器。
- 发布：`v0.4.0` Release 已上线并上传 tarball；`gh release download v0.4.0` 复核 567373 bytes、SHA-256 `2E46D89AEADA18E010A035B2B40E76E2545DE2205ADAA878DFA583EC1F3D75A1`，与本地一致；`v0.3.0`、`v0.2.1` 历史资产保留。
- GitHub Actions：0.4.0 功能提交的 [CI run 51971539347](https://github.com/cslkkl/dsh-remote-access/actions/runs/51971539347) 在 Node 24.22.3 上全绿：`npm ci`、语法、20 条冒烟、文档自检、格式检查。

## 待办

- [ ] 工具可见性：`apply()` 注册成功，但已存在的会话工具表不刷新；需重启并新开会话，未做热更新。
- [ ] 只覆盖 Debian/Ubuntu：安装脚本走 `apt-get`。
- [x] DSH 专属面板已交付：侧栏入口、整页表单、自动信任、状态/停隧道/换密、四机型虚拟手机实时预览。
- [ ] 未发布到 npm：公共包名被另一项目占用，目前只走 GitHub Release / Git。
- [ ] 静态预签 cookie 到期续签需使用者重新开通；面板自动信任依赖 `configEditor` 与未被更高层 patch 覆盖的 profile，失败时回退手工 YAML。
- [ ] 虚拟手机是状态驱动预览而非真实设备投屏；已连接/开通中分支缺真实在线 VPS 自动化截图。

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
- **`Get-NetTCPConnection` 在无管理员权限时把监听进程报成 PID 0**，据此判断"端口是否被占用"会误判并重复启动。用真实 TCP 连接探活。
