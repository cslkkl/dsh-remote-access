# dsh-remote-station — 维护索引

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

## 当前交付与验证快照（v0.14.5 审计卡片二次精简已发 GitHub，npm 待登录发布）

- 包身份：npm 包名、Host export `name`、Cordis insert id/name、Client loader id 均为 `dsh-remote-station`；仓库 URL、`$DSH_HOME/dsh-remote-access` 状态/审计、`/dsh-remote-access/*` API、`remote_access_*` 工具、Client 内部 NS/KEY 与 Caddy 片段/日志路径保留旧名，保证真实部署与 UI 状态兼容。旧 npm 名是另一项目。
- 能力：Web/Desktop 原生面板、自动检测、三系统真机外观与连接态真实本机 DSH iframe 镜像、开通/停隧道/换密、启动开关、Web/Desktop 守护重启、设备与失败登录审计、可信/忘记/保留期。
- 门禁：`npm run check` 13/13、Prettier 全绿；`npm run smoke` 25 条；`npm test` 15 条（boot-loader 4 + Safari指纹归并/旧名单迁移 2）；`check-docs` 21 个受管 Markdown。
- 发布状态：`v0.14.5` GitHub Release 已上线，`dsh-remote-station-0.14.5.tgz` 31 文件、1057426 bytes、SHA-256 `03BA0B06C89FD804B01C5EE983A3B12883A734D1ECCCE48582A5281CBF8F2CC5`；CI 52311061783 成功；npm仍待登录。
- v0.14.5 审计 UI 二次精简：顶部 stats 只留设备总数/在线数；新设备只一条浅黄色 `dra-audit-review`（无重复数量、红警、按钮）；设备单行摘要（浏览器/系统+徽章+IP+最近活动+累计请求+信任/忘记），移除首末路径/时间 grid。401 失败登录由大红警告改为原生 `<details>` 默认折叠的中性行“N 次错误尝试已被密码拦截 · M 个来源”，展开才看前8来源与解释；名单/保留说明另收 `dra-audit-about` 折叠。隔离 Chromium 合成回归：initial failureOpen0/visibleRows0/summary“7次已被密码拦截·1来源”、review一次；标可信后 review0；新增设备 review+notice、可见3行；点 review 打开换密；展开失败→1行→忘记→失败块移除；errors0，截图 `assets/audit-panel.png`。
- `dsh-plugin-debugging` 实测发现并修复：v0.13.0 镜像 iframe 内仍注册侧栏「远程访问」，点击后在镜像内再生成嵌套镜像，可重复递归。v0.13.1 `apply()` 在 `window.top !== window.self` 时直接返回，不注册 locale/slot；隔离打包实机回归：iframe=DeepSeek Harness、440×875、真实欢迎/输入区，`nestedRemoteButtons=0`、`nestedFrames=0`、真实键入/Backspace 生效、连接详情 href 正常。最终网络环境出现 `ERR_NETWORK_CHANGED` 控制台噪声，非插件异常；功能断言全部通过。
- v0.14 面板信息层级：未配置只留一行准备条件+表单，正常检测只一行就绪、异常才显示 hint；Guide/八格检测卡移除。已配置优先当前连接+审计，`showRuntime/showTech` 默认隐藏开关/指标/备注，`editOpen` 默认收起整块表单；审计空失败块/无名单说明隐藏。隔离 Chromium 断言：未配置 guide=0/detectGrid=0/compactDetection=1/current=0/form=1；配置态 current=1/formCollapsed=true/runtimeVisible=0/technicalVisible=0，展开后 runtimeVisible=2/technicalVisible=1/edit form=1/compactDetection=1；审计/镜像回归通过。README `assets/panel.png` 已更新为脱敏新界面。
- v0.14 手机首屏实测：真实公网入口预热后 HTML gzip 56KB 约0.5–0.9s、主 JS gzip460KB 约2–5s；慢的主因是 DSH 两份合并插件包 gzip 后约7.1MB+6.1MB，首次经真实隧道约46s+21s（覆盖本机全部启用插件，本插件仅占小部分），非 DOM 渲染。优化：`spawnTunnel` 加 SSH `-C` 压缩原始上行；站点 `encode zstd gzip`（旧客户端回退）；浏览器 immutable 缓存保留。体积上限仍在，不能宣称首次13MB变零；需重启 DSH/新隧道与新 Caddy 片段才实际生效。
- v0.14.4 小肥鱼最终稿（用户确认“这张就可以了”）：用户指出v0.14.3挥手4指且要求只用最早网络原版参考图重新生成，不把已有挥手版当输入。下载 `improved-1.png` 后仅以它为图片输入，MCP `gpt-image-2.6` 两次生成；首次仍四指弃用，第二次 `xiaofeiyu-fivefingers-v2.png` 挥手五指清晰独立。压缩 `assets/xiaofeiyu.webp` 640×640约54KB（保留手部分辨率），data URI内嵌；Android/iOS实图 natural640x640、227/231px无溢出，更新 `assets/boot-screen.png`。`ATTRIBUTION.md` 写明仅原参考输入、挥手五指核对与CC BY-NC-SA4.0。
- v0.14.3 审计归并（自v0.14.2保留）：旧 `SHA256(ip+完整UA)` 把同一 iPhone Safari 的 OS27.2.1 正常 UA 与 OS18.7/Version27.2 桌面模式 UA 拆为同 IP 两条；现 ID=`SHA256(ip+browser+os)`，Safari 同家族合并，不同 Chrome/CriOS 仍分开。`canonicalizeAuditStore` 首次读旧名单自动归并 requests、最早/最新、可信任一、失败 attempts，原子写 version3。真实旧数据只读核对确认同一尾号.132 的两种 Safari UA；新逻辑隔离单测通过，真实旧名单待用户重启新进程自动迁移。面板改称「累计请求」并说明统计所有页面/资源/API成功请求，不是登录次数；副标题解释同 IP/Safari版本变化合并。
- v0.14 移动兼容回归：Android Chromium 412×915 + iOS WebKit393×852 CSS（iPhone UA/touch），真实隔离 DSH 均 title DeepSeek Harness/实际欢迎与可编辑区/键入成功/无 pageerror或失败请求；插件面板同一窄屏可渲染、单列、无横向溢出（WebKit 1px 小数舍入容差）。这是引擎/视口模拟，不是实体 Android/iPhone 或真实公网手机网络验收。
- 真实镜像回归（v0.13 候选，隔离 DSH Web + Chromium）：手机 iframe 同源 `src="/"`、title=`DeepSeek Harness`、实际视口 `440×875`，内容为 DSH 自己渲染的“探索未至之境”/真实输入框而非假首页；在 iframe 内点击真实可编辑区并键入，DSH 文本区收到按键（测试字符随后 Backspace 清除）；地址栏打开连接详情 href 正确，console/page errors=0；旧审计 UI 回归、未开通登录输入同步仍过。README 新 `assets/live-mirror.png` 为该隔离真实实例截图（203.0.113.10 合成 URL）。
- 真实本机 profile 迁移：备份后通过 CLI 添加 `dsh-remote-station` local link、移除旧依赖；profile `dependencies/bundles` 仅新名，`cordis.patch.yml` 原远程配置行 id/name 改为新名且保留敏感配置，`dsh --profile web --dump-config` exit0；原 `$DSH_HOME/dsh-remote-access` 状态/审计文件完整保留。正在运行的旧内存进程未重启，重启后加载新名。
- 真实 VPS 审计闭环：通过真实 DSH Host `POST /sessions/setup` 部署到用户 VPS；手动修正 caddy 日志属主并恢复 active 后，真实公网入口携带 gate cookie 的自测请求返回 HTTP 200；`GET /sessions` 真实读到 1 条已认证设备记录（ready=true、total=1、unknown=1、logLines=1）。用户 DSH 进程在重启后为 v0.10 代码；v0.11 新失败解析/忘记界面在隔离 DSH 与合成数据验证，需用户再重启才在真实面板显示。
- Caddy 真实事故：首次部署 root validate 留下 root 属主日志文件，导致 caddy permission denied/auto-restart 短暂不可用；已恢复并修复脚本预创建/双次 chown/600、reset-failed、重载后最多20秒稳定检查与失败回滚。复盘见 [docs/postmortem/2026-12-27-caddy-audit-log-permissions.md](docs/postmortem/2026-12-27-caddy-audit-log-permissions.md)。
- 浏览器合成回归（v0.11 候选）：新设备红警、标可信、新增设备通知、401 次数/高频警告、忘记失败记录后计数清零、换密表单打开，无控制台错误；截图 `assets/audit-panel.png` 仅保留文档 IP。
- 历史实机：官方签名 Desktop `0.4.0-rc.1`（Electron44.11.5/Node24.22.3）真实窗口加载并强杀恢复可见窗口/正常关闭不拉起；CLI Web `0.3.0-rc.4` 最终包回归、三样本与手机交互均过，细节在 git/Releases。

## 待办

- [ ] **npm 首次公开发布待用户登录认证**：在仓库执行 `npm login --registry=https://registry.npmjs.org/`，然后 `npm publish --registry=https://registry.npmjs.org/ --access public`（2FA 账号加 `--otp`）；发布后验证 `npm view dsh-remote-station version` 与 README 安装命令。
- [ ] **逐设备强制下线未实现**：仍需独立设备会话令牌 + 服务端撤销表；当前只有 `trusted` 告警分类与换密全部下线。401≥5 只是观察，不是限速/封禁；独立令牌/限速/后台通知需后续设计。
- [ ] v0.11 固定脚本尚未通过新代码进程重新部署真实 VPS（旧脚本在已修正属主后幂等成功）；用户重启后可在面板再点「部署登录检测」验证新脚本稳定返回。
- [ ] Desktop connected 合成状态、Linux/macOS Desktop、第三方壳、其他 DSH 版本未自动化/未测。
- [ ] v0.14 的 SSH `-C`/Caddy zstd/gzip 尚未通过重启后的真实新隧道重测实际提速；现有真实运行态仍是旧隧道参数/旧 Caddy 片段，待用户重启/部署一次。真实 Android/iPhone 真机及首次公网冷加载仍需用户实测。
- [ ] 真机外壳仍非固件/远端手机投屏；Web 的真实 DSH iframe 镜像已实机验证，官方 Desktop `dsh-app://` iframe 路径与连通态未复测；若宿主阻止 iframe，连接详情仍可打开真实入口。
- [ ] `lib/client/index.js` 仍约4千行手写单体；拆源文件与可重复构建是长期重构，不应为拆分引入运行时依赖。
- [ ] 浏览器/Desktop/守护验证仍是隔离手动+忽略脚本；仓库已固化纯函数/脚本单测，但完整 E2E 自动化未进 CI。

## 活跃坑

- **authority/Host**：默认端口从 Host 头省略；签带端口会 401。cookie 寿命不得超过宿主配置。
- **认证与 dshgate**：纯 Basic 对 WebSocket 不行，首次 basic_auth 后靠 `dshgate` 与预签名 DSH cookie；换密需新密码并轮换全部。
- **Client 清单启动时计算**：改 Client 必须重启 DSH；本机真实进程重启前仍旧版。测试用独立 `DSH_HOME`，别碰用户真实 profile/进程。
- **Desktop**：Host 是 Electron RunAsNode 子进程；`runtime.kind` 不要只看 electron。随机回环端口由 `getOrigin()` 覆盖 tunnel/status/setup。守护监视 GUI `ppid`，重启移除 `ELECTRON_RUN_AS_NODE` 且 `windowsHide:false`；正常关闭写停止标记。不是 OS 服务。
- **审计是旁路观测**：Caddy JSON log `/var/log/caddy/dsh-remote-access-access.log`，2mb/3份/168h；只读 remote_ip/UA/ts/status/method/uri，不读 Cookie/Authorization。root `validate` 会创建日志文件，必须在 validate 前后 chown `caddy:caddy`、600，并确认 Caddy active 稳定再报成功。401 与已认证设备分桶，设备90天/200台、失败7天/100个；trusted/forget 不改认证。
- **真机外观与真实镜像**：只允许 iPhone18 Pro Max/iOS、小米18 Pro Max/Android·澎湃OS、Mate90 Pro Max/HarmonyOS 三台，物理比例/规格分开。未开通的登录表单是模拟预览；连接态必须挂同源 `<iframe src="/">`，iframe CSS 视口为逻辑440/436/438px 宽（高度扣状态栏/地址栏），绝不能恢复仿造 DSH 首页或假聊天。操作真实本机 DSH；仍非固件/远端屏幕投屏。官方 Desktop iframe 路径待复测。
- **Windows 端口探活**：管理员缺失时 `Get-NetTCPConnection` 可误报 PID0，使用真实 TCP 连接。
