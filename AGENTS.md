# dsh-remote-station — 维护索引

## 全局规则

- 零运行时依赖：Host 只 import `node:` 与仓内文件；Client 为原生模块加载器 bundle，只 `require('react')`；`npm test`、`npm run smoke` 校验。
- 复用宿主鉴权与 cookie 算法，不重写认证；`authority` 必须与实际 Host 头逐字一致。设计看 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)，文件路由看 [lib/README.md](lib/README.md)。
- `lib/` 即产物；改后跑 `npm run check`、`npm test`、`npm run smoke`。改 Client/Host 后从 tarball 在隔离 Web 做真实浏览器回归；测试用独立 `DSH_HOME`，不碰真实状态。
- 用户层用法只在 [README.md](README.md) 与 [docs/GUIDE.md](docs/GUIDE.md)；本文件只留当前仪表盘、约束与指针，发布历史放 git / GitHub Releases。
- 设计决策与调查依据放 [.agents/notes/](.agents/notes/)；事故复盘在 [docs/postmortem/](docs/postmortem/)。
- 客户侧 Agent 自动部署/交付看 [docs/AGENT-SETUP.md](docs/AGENT-SETUP.md)；人类上手看 [docs/GUIDE.md](docs/GUIDE.md)。

## 常用命令

```bash
npm run check        # 语法 + Prettier 只读检查
npm test             # node:test：审计归并/清理、Caddy、小肥鱼/启动页、传输脚本
npm run smoke        # apply、Client、Caddy、审计 API、SSH 错误与打包边界
npm run check:docs   # 本地相对链接与 lib/notes 双件；忽略 node_modules/.git/dist
npm run format       # Prettier 写回
gh workflow run publish.yml -f tag=vX.Y.Z  # 配置 npm Trusted Publisher 后由 OIDC 发布已有 tag
```

提交前 hooks 自动 Prettier、语法、smoke、docs；CI 只读跑 syntax → smoke → test → docs → lint，`npm ci --ignore-scripts`。完整链接/换行用 maintenance-flow 脚本并排除 `dist`。

## 当前快照（v0.14.8 无障碍与HTTP透明提醒 UX 优化已发 GitHub，npm等待写授权）

- 发布：GitHub [v0.14.5](https://github.com/cslkkl/dsh-remote-access/releases/tag/v0.14.5) 与官方 npm `dsh-remote-station@0.14.5` 当时均已上线（npm latest仍为0.14.5），`maintainers=cslkkl`；npm 下载 tarball 1,057,426 bytes，SHA-256 `03BA0B06C89FD804B01C5EE983A3B12883A734D1ECCCE48582A5281CBF8F2CC5`，与本地及 GitHub 资产一致。registry 另有 npm 引导占位 `0.0.0-stage`，不在 latest。
- 热修发布：`v0.14.6` GitHub Release 已上线，CI 52322521433 成功；npm 官方 latest 仍为0.14.5，自动发布遇EOTP等待浏览器写授权。 `dsh-remote-station-0.14.6.tgz` 31 文件/1057802 bytes/SHA-256 `10A2DA96E06521E86F50CAB3297810CBDC67E89CE5ADF791259DC77DC87ED7FE`；tarball SHA-256 `10A2DA96E06521E86F50CAB3297810CBDC67E89CE5ADF791259DC77DC87ED7FE`。真实公网入口确认200且含boot标记，但隔离延迟插件复现：`#root`先出现24字符加载占位壳、控件0，旧判定仅看子节点数会提前淡出露白；现改为真实控件门控+360ms稳定，延迟期间加载页持续显示，正常Android WebKit加载后移除且可输入，errors0。
- 门面发布：`v0.14.7` GitHub Release 已上线，CI 52333535279 成功；`dsh-remote-station-0.14.7.tgz` 31 文件、869843 bytes、SHA-256 `1B5446D92BCEDFFEA44D90DF8B9B03375A0067664BF0EC9CCD8C8C006AF4951B`；README 全新首屏生图主视觉、npm 徽章、7条能力、真实预览、按角色入口；GitHub description/homepage 已更新指向 npm。npm 仍未发布，待维护者完成写授权。
- UX发布：`v0.14.8` GitHub Release 已上线，CI 52339762283 成功；`dsh-remote-station-0.14.8.tgz` 31文件/870805 bytes/SHA-256 `7D0C855F26A0A3871A15378F0EBFCB2AEA036ECEE3DF17B1E81D3F32A6529649`。连接详情抽屉加 aria-modal/haspopup/expanded，自动聚焦关闭按钮，Escape关闭并焦点还原地址栏；HTTP明文主卡入口下显示单一浅黄提醒，HTTPS时不显示；手机详情说明改为操作真实本机会话。隔离Chromium回归 focused=sheet-close,Escape sheet0/focusBack=true/expanded=false,httpWarning显示，旧 disclosures/phase回归过，errors0；深色面板实图可读；smoke新增静态回归至26。
- 门禁：`npm run check` 语法 13/13 + Prettier 全绿；`npm test` 15 条；smoke 26 条；check-docs 24 个受管 Markdown；维护脚本链接 54 links 0 error/warning、换行一致；naming compatible（旧工具/路由前缀告警为兼容保留）。
- 门面：README 首屏用生图 MCP 宽幅云海主视觉 `assets/hero.webp`（1600×900、约156KB）与人工排版标题/中文标语/安装命令胶囊；GitHub 社交卡 `assets/social-preview.png` 1280×640；角色参考与 CC 条款记于 [assets/ATTRIBUTION.md](assets/ATTRIBUTION.md)。README 以价值→7条能力→真实预览→安装→边界→角色入口组织，旧 hero.png 已移除。
- 包身份：npm、Host export `name`、Cordis insert id/name、Client loader id 为 `dsh-remote-station`；仓库 URL、`$DSH_HOME/dsh-remote-access`、`/dsh-remote-access/*`、`remote_access_*` 工具、Client 内部 NS/KEY、Caddy 片段/审计日志/备份路径为兼容既有部署而保留旧名。
- 功能：Web/Desktop 原生面板；自动检测；三系统真机外观与连接态真实本机 DSH iframe；开通/停隧道/换密；启动与退出守护开关；紧凑设备审计、可信/忘记、保留期。
- 面板：未配置只显示一行准备条件 + 表单，检测默认一行就绪或异常提示；已配置优先当前连接与审计，修改表单、运行开关、技术指标默认折叠。每台设备一行摘要；新设备只有一条浅黄色提示；401 默认折叠成中性“已被密码拦截”，展开最多8来源；名单说明另折叠。
- 小肥鱼：最终稿经用户确认（挥手五指放大核对）。产出仅由最早网络原参考 `fornarwhal/deepseek-whale-girl-icon/improved-1.png` 经 imagegen MCP 重新生成；640×640 WebP 由 `lib/boot-mascot.js` 内嵌，零请求加载页。上游署名与 CC BY-NC-SA 4.0 条款见 [assets/ATTRIBUTION.md](assets/ATTRIBUTION.md)，代码 MIT 不覆盖该美术。
- 审计身份：ID=`SHA256(remote_ip + 浏览器 + 系统家族)`，完整 UA 仅展示；旧 v2 名单自动归并到 v3，保留最早/最新、累计请求、可信与失败 attempts。`累计请求` 含页面/资源/API/WS，不是登录次数。
- 真实验证边界：曾对用户真实 VPS 完成审计部署/入口探针并恢复过一次 Caddy 日志属主事故；v0.14 的 SSH `-C` 与 zstd/gzip 仍未在新隧道实机复测。浏览器兼容为 Android Chromium 412×915 + WebKit 393×852 CSS 模拟，非实体真机；Desktop 仅 Windows 官方 `0.4.0-rc.1`，未复测最终版 iframe。

## 待办

- [ ] 逐设备强制下线：需独立设备会话令牌/服务端撤销表；当前只有换密轮换全部会话，`trusted` 仅本地提醒。
- [ ] 真实手机首次冷加载与 v0.14 传输优化复测：需重启后的新隧道及重新部署 Caddy 片段；公网入口长期用域名 HTTPS，当前实测配置仍为 HTTP。
- [ ] 401 无自动限速/封禁/后台通知；失败来源仅显示前8，保留期自动清理。
- [ ] Desktop `dsh-app://` iframe、Linux/macOS Desktop、第三方壳及其它 DSH 版本未测；最终版仅隔离 Web 回归。
- [ ] 浏览器/Desktop/守护 E2E 仍是忽略目录里的手动脚本，CI 只有纯函数/静态回归；未接 Playwright。
- [ ] `lib/client/index.js` 约3.8千行手写单体；拆源文件/构建步骤属长期重构，保持零运行依赖。
- [ ] v0.14.8 npm 发布：`.github/workflows/publish.yml` 已入库；维护者在 npm 包 Settings→Trusted Publisher 登记 GitHub `cslkkl` / `dsh-remote-access` / `publish.yml` 并允许 direct `npm publish` 后，运行 `gh workflow run publish.yml -f tag=v0.14.8`；成功后更新 README/GUIDE npm latest并验证 tarball/provenance。旧的交互式 `npm publish` 仍可应急，但需浏览器写授权。
- [ ] npm 引导版本 `0.0.0-stage` 待观察是否自动回收；需要时由维护者决定是否 unpublish。
- [ ] 维护规范债：本地有 Prettier+hooks，无 ESLint/typecheck；纯 JS 无编译，不把一次性全量规则塞进本次发布。

## 活跃坑

- **authority/Host**：默认端口省略；签 cookie 多带端口会 401。cookie 寿命固定，不超过宿主配置。
- **认证与 dshgate**：Caddy basic_auth 仅首次/401；后续靠 dshgate 与预签名 DSH cookie，纯 Basic 对 WebSocket 不足。换密必须轮换全部会话凭据。
- **Client 注册时机**：模块清单启动时计算，改了 Client 要重启 DSH 才稳定；镜像 iframe 内 `window.top !== window.self` 必须跳过本插件 UI 注册，避免嵌套递归。真实镜像只挂同源 `src="/"`，旧假首页/假聊天已删。
- **Desktop**：Host 是 Electron RunAsNode 子进程；实际随机端口由 `getOrigin()` 覆盖。守护监视 GUI `ppid`，重启去 RunAsNode、`windowsHide:false`，正常关闭写停止标记。不是 OS 服务。
- **Caddy 部署**：root `validate` 会创建 root 属主日志文件；validate 前后都 chown `caddy:caddy`、chmod600，reset-failed，重载后等 active 稳定，失败回滚旧配置并恢复服务。审计只读日志字段，不读 Cookie/Authorization。
- **审计**：401 与成功设备分桶；同 IP+浏览器/系统家族合并，NAT 可能误合并、换 IP/浏览器新建，不是密码学令牌。旧名单 v3 迁移只看本机文件。
- **启动页**：只顶层 ≤860px 显示；必须等 `#root` 出现真实按钮/输入/可编辑区/弹窗、文字≥24字符且连续稳定360ms才淡出；仅24字符占位壳/控件0时保持加载页。镜像 iframe 自行移除；无外部请求/假百分比。小肥鱼来自图生图参考并受 CC BY-NC-SA，不要按纯原创/可商用素材宣传。
- **网络与测试**：真实入口冷加载耗时在 DSH 合并插件大包（gzip后约13MB跨两份），不在加载页绘制；测速会占本机上行。Windows WebKit 受宿主125%缩放，以物理视口折算得393 CSS，非真iOS设备。
