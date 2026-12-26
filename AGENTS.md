# dsh-remote-access — 维护索引

## 全局规则（本项目特有）

- 零运行时依赖是硬约束：清单不声明 `dependencies`，任何 `import` 都指向 `node:` 内置模块或本仓文件；`scripts/smoke.mjs` 会检查两者。发布包无编译步骤，`lib/` 即产物。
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
- 改文档 → `npm run check:docs` + 上面那条链接校验。
- 改 `cordis.patch.yml` / `package.json` → `dsh --profile web --dump-config` 确认能合成。

## 验证快照

- 本地门禁：`npm run check` 9/9 文件语法通过且 Prettier 全绿；`npm run smoke` 17 条全过；`npm run check:docs` 无问题；Markdown 链接校验 0 error / 0 warning；换行检查无不一致。
- 打包与隔离安装（2026-12-26，DSH 0.3.0-rc.4）：`dist/dsh-remote-access-0.2.1.tgz` 15 个文件；在全新 `DSH_HOME` 用 `dsh plugin --profile web add <tgz>` 安装成功，`--dump-config` 合成出插件行，DSH 元数据读取器返回 `en` / `zh` 标题、描述与 SVG 图标；冷启动真实 `dsh web --no-open --port 0`，插件 `apply()` 写入执行日志。
- 真机链路（历史验证）：手机经自建 VPS 反代打开 DSH 页面 200、WebSocket `/api/remote.mux` 101。
- 发布：公开仓库 [cslkkl/dsh-remote-access](https://github.com/cslkkl/dsh-remote-access) 的 `v0.2.1` Release 已上传 tarball；用 `gh release download` 下载后大小 29423 bytes、SHA-256 `51F9DF5659F4BAB9DDF7F6E5B64750C531CE85EBB97F9DF8E160345EDF0ECC85`，与本地包一致；该远端下载件在全新 `DSH_HOME` 安装并合成插件行成功。
- GitHub Actions：[CI run 51942914838](https://github.com/cslkkl/dsh-remote-access/actions/runs/51942914838) 在 Node 24.22.3 上全绿：`npm ci`、语法、17 条冒烟、文档自检、格式检查；该运行的 `headSha` 对应 `v0.2.1` 标签提交。

## 待办

- [ ] 工具可见性：`apply()` 注册成功，但已存在的会话工具表不刷新；需重启并新开会话，未做热更新。
- [ ] 只覆盖 Debian/Ubuntu：安装脚本走 `apt-get`。
- [ ] 无图形界面：全部操作依赖 agent 工具。
- [ ] 未发布到 npm：公共包名被另一项目占用，目前只走 GitHub Release / Git。
- [ ] 宿主 `connection.trustedHosts` 与静态预签 cookie 到期续签仍需使用者侧配合，插件未自动化。

## 活跃坑

- **authority 必须与 Host 头逐字一致**：浏览器访问 `https://1.2.3.4/` 发 `Host: 1.2.3.4`（默认端口省略），签成 `1.2.3.4:443` 直接 401。
- **cookie 有效期不能超过宿主 `cookieMaxAgeDays`**：默认 30 天，签 365 天会被拒。要先调大宿主配置；静态预签到期后要重新 `setup` / `rotate`。
- **`remote_access_rotate` 必须带新密码**：浏览器缓存 Basic 凭据，只换 cookie 会自动重新认证；新密码必须与旧密码不同才等于撤销访问。
- **纯 Basic Auth 对 WebSocket 不可用**：升级请求不带凭据，401 反复触发认证挑战。当前只在首次登录用 `basic_auth`，后续靠 `dshgate` cookie；见 [当前方案](.agents/notes/2026-12-26-basic-auth-with-session-cookie.md) 与[历史依据](.agents/notes/2026-11-16-gate-cookie-over-basic-auth.md)。
- **宿主信任列表必须包含手机入口**：Caddy 保留原始 Host；未把公网 IP/域名加入 `connection.trustedHosts` 时 `/api` 返回 403。
- **npm 同名包不是本插件**：公共 npm 的 `dsh-remote-access` 由另一项目占用；只从 GitHub Release tarball、Git 地址或源码目录安装。
- **`Get-NetTCPConnection` 在无管理员权限时把监听进程报成 PID 0**，据此判断"端口是否被占用"会误判并重复启动。用真实 TCP 连接探活。
