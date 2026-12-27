# dsh-remote-access — 维护索引

## 全局规则

- 零运行时依赖：Host 只 import `node:` 或仓内文件；Client 是原生模块加载器 bundle，只从宿主模块表 `require('react')`。`scripts/smoke.mjs` 与 `tests/` 检查。
- 不重写 DSH 认证实现，只复用 cookie 算法；`authority` 必须与实际 Host 头逐字一致。架构见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)，模块见 [lib/README.md](lib/README.md)。
- `lib/` 即产物；改后跑 `npm run check`、`npm run smoke`、`npm test`。改 Client 还要从 tarball 在隔离 Web/Desktop 回归。用户门面见 [README.md](README.md) 与 [docs/GUIDE.md](docs/GUIDE.md)。
- 设计记录见 [.agents/notes/](.agents/notes/)；历史发布细节以 git 与 GitHub Releases 为准，本文件只留当前仪表盘。

## 常用命令

```bash
npm run check        # 语法 + Prettier 只读检查
npm run smoke        # 离线冒烟：注册、Client、Caddy、审计 API、SSH 错误处理
npm test             # node:test：审计聚合/失败/保留期、Caddy 部署脚本
npm run check:docs   # 相对链接与双件；忽略 node_modules/.git/dist
npm run format       # Prettier 写回
```

提交前保留 hooks：`.pre-commit-config.yaml` 自动 Prettier、语法、冒烟与文档自检；CI 只读运行 syntax/smoke/test/docs/lint。完整链接/锚点/换行用 maintenance-flow 脚本并排除 `dist`。

## 当前交付与验证快照（v0.11.0 已发布）

- 能力：Web/Desktop 原生面板、自动检测、三系统可交互模拟真机、开通/停隧道/换密、启动开关、Web/Desktop 守护重启、设备与失败登录审计、可信/忘记/保留期。
- 门禁：`npm run check` 13/13、Prettier 全绿；`npm run smoke` 22 条；`npm test` 9 条；`check-docs` 20 个受管 Markdown；链接 20 文件/42 links/0 warning；换行无不一致；naming 7 declarations。
- 最终构建与发布：`v0.11.0` Release 已上线；`gh release download` 复核 `dsh-remote-access-0.11.0.tgz` 938050 bytes、SHA-256 `C34359521298D0AD39613EB1D38B38221FD06E50ACA402E9C682977D4457F90E` 与本地一致；CI [52072377916](https://github.com/cslkkl/dsh-remote-access/actions/runs/52072377916) 成功（含新 `npm test`）。
- 真实 VPS 审计闭环：通过真实 DSH Host `POST /sessions/setup` 部署到用户 VPS；手动修正 caddy 日志属主并恢复 active 后，真实公网入口携带 gate cookie 的自测请求返回 HTTP 200；`GET /sessions` 真实读到 1 条已认证设备记录（ready=true、total=1、unknown=1、logLines=1）。用户 DSH 进程在重启后为 v0.10 代码；v0.11 新失败解析/忘记界面在隔离 DSH 与合成数据验证，需用户再重启才在真实面板显示。
- Caddy 真实事故：首次部署 root validate 留下 root 属主日志文件，导致 caddy permission denied/auto-restart 短暂不可用；已恢复并修复脚本预创建/双次 chown/600、reset-failed、重载后最多20秒稳定检查与失败回滚。复盘见 [docs/postmortem/2026-12-27-caddy-audit-log-permissions.md](docs/postmortem/2026-12-27-caddy-audit-log-permissions.md)。
- 浏览器合成回归（v0.11 候选）：新设备红警、标可信、新增设备通知、401 次数/高频警告、忘记失败记录后计数清零、换密表单打开，无控制台错误；截图 `assets/audit-panel.png` 仅保留文档 IP。
- 历史实机：官方签名 Desktop `0.4.0-rc.1`（Electron44.11.5/Node24.22.3）真实窗口加载并强杀恢复可见窗口/正常关闭不拉起；CLI Web `0.3.0-rc.4` 最终包回归、三样本与手机交互均过，细节在 git/Releases。

## 待办

- [ ] **逐设备强制下线未实现**：仍需独立设备会话令牌 + 服务端撤销表；当前只有 `trusted` 告警分类与换密全部下线。401≥5 只是观察，不是限速/封禁；独立令牌/限速/后台通知需后续设计。
- [ ] v0.11 固定脚本尚未通过新代码进程重新部署真实 VPS（旧脚本在已修正属主后幂等成功）；用户重启后可在面板再点「部署登录检测」验证新脚本稳定返回。
- [ ] Desktop connected 合成状态、Linux/macOS Desktop、第三方壳、其他 DSH 版本未自动化/未测。
- [ ] 真机模拟器仅高保真外观/触控模拟；聊天为本地演示，非固件/投屏。
- [ ] `lib/client/index.js` 仍约4千行手写单体；拆源文件与可重复构建是长期重构，不应为拆分引入运行时依赖。
- [ ] 浏览器/Desktop/守护验证仍是隔离手动+忽略脚本；仓库已固化纯函数/脚本单测，但完整 E2E 自动化未进 CI。

## 活跃坑

- **authority/Host**：默认端口从 Host 头省略；签带端口会 401。cookie 寿命不得超过宿主配置。
- **认证与 dshgate**：纯 Basic 对 WebSocket 不行，首次 basic_auth 后靠 `dshgate` 与预签名 DSH cookie；换密需新密码并轮换全部。
- **Client 清单启动时计算**：改 Client 必须重启 DSH；本机真实进程重启前仍旧版。测试用独立 `DSH_HOME`，别碰用户真实 profile/进程。
- **Desktop**：Host 是 Electron RunAsNode 子进程；`runtime.kind` 不要只看 electron。随机回环端口由 `getOrigin()` 覆盖 tunnel/status/setup。守护监视 GUI `ppid`，重启移除 `ELECTRON_RUN_AS_NODE` 且 `windowsHide:false`；正常关闭写停止标记。不是 OS 服务。
- **审计是旁路观测**：Caddy JSON log `/var/log/caddy/dsh-remote-access-access.log`，2mb/3份/168h；只读 remote_ip/UA/ts/status/method/uri，不读 Cookie/Authorization。root `validate` 会创建日志文件，必须在 validate 前后 chown `caddy:caddy`、600，并确认 Caddy active 稳定再报成功。401 与已认证设备分桶，设备90天/200台、失败7天/100个；trusted/forget 不改认证。
- **模拟真机**：只允许 iPhone18 Pro Max/iOS、小米18 Pro Max/Android·澎湃OS、Mate90 Pro Max/HarmonyOS 三台，物理比例/规格分开，共享交互状态机；不要宣称真实固件。
- **Windows 端口探活**：管理员缺失时 `Get-NetTCPConnection` 可误报 PID0，使用真实 TCP 连接。
