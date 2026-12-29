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

## 当前快照（v0.15.0 纯CSS三机机壳重构已发 GitHub 与官方 npm（OIDC provenance））

- 纯CSS机壳重构发布：`v0.15.0` GitHub Release 已上线（正式版，target cab63d9，CI 52485882035 success；Publish npm run 52486039389 success event=release）；官方 npm latest=0.15.0、shasum `1a3c36e93ae6eddf3f998e4db23210e1a5636139`、provenance URL `https://registry.npmjs.org/-/npm/v1/attestations/dsh-remote-station@0.15.0`。`dist/dsh-remote-station-0.15.0.tgz` 32文件/899202 bytes/SHA-256 `26F4B69B125A6B1206C3418E1DB179A26F6C7C6F9315348CAC91B8D928D327EF`。用户真机反馈 v0.14.13/14 生图壳+黑边比之前更差，要求回退到纯 CSS 机壳并在旧代码基础上整体重构；已移除 `SHELL_ART`、`assets/shell-*.webp`、`.dra-phone-shell/.dra-phone-bezel/.has-shell`、`shell:` 元数据、`tests/shell-art.test.mjs` 及文档中生图壳段落，保留 P1 修复与连接详情级焦点陷阱/closeSheet。三机重写：iPhone 曜石黑铝 rim11 outer68 inner57、96×28 岛 top9 r14；小米 Cosmic Blue rim9 outer48 inner39、12px 孔 top10；Mate 玫瑰金/墨棕 rim10 outer54 inner44、13px 孔 top10；独立 `.dra-phone-key` 侧键 5/3/2 枚；镜头/挖孔/顶部淡高光 glass 移入 screen 内；黑玻璃由 screen 外阴影 `--glass-ring` 5/4/5px 画在 padding 内（不覆盖 iframe）；共用固定 stage 尺寸；iOS 状态栏改为条→Wi‑Fi→电池，Android/Harmony 5G→条→电池，移除粉色电池/86；README panel.png 重截，GUIDE/ARCHITECTURE/SECURITY 同步，新增 `tests/phone-shell.test.mjs` 4条（test21/smoke28/docs24/links56 全绿）。正式 tarball 隔离回归：三机 css-shots 成功、live iframe 440×875、FOCUS_TRAP/关闭还原过、Android/WebKit 手机面板过、errors0。
- 机壳边框修复发布：`v0.14.14` GitHub Release 已上线（正式版，target afb76ef，CI 52473339535 success；Publish npm run 52473418765 success event=release；该生图壳方案随即因真机反馈被 v0.15.0 回退）；官方 npm latest=0.14.14、shasum `6e3eac9a60c54c6a71581400efcc2d708503eea4`、provenance URL `https://registry.npmjs.org/-/npm/v1/attestations/dsh-remote-station@0.14.14`。`dist/dsh-remote-station-0.14.14.tgz` 35文件/998876 bytes/SHA-256 `AF66988CC1CC9EB860CED8A7FF429CD399CA30C141FF93850B3B0DF9F068787C`。修复 v0.14.13 生图机壳在白底 iframe 内容下金属外框与背景融合、看起来缺边：新增 `.dra-phone-bezel` 在真实内屏边缘叠 3px 黑色内圈（z-index 3，位于 UI 上方、挖孔/玻璃下方），外框加 1px 暗描边；机壳素材、几何、iframe 440×875 视口均未变。README `panel.png` 重截更新；GUIDE/ARCHITECTURE 补黑边说明；`shell-art.test.mjs` 增 bezel 断言（test20/smoke28/docs24/links56 全绿）。隔离 tarball 回归：三机 shellLoaded=true/600、live iframe 与 FOCUS_TRAP/关闭还原通过、Android/WebKit 手机面板通过、errors0。
- 生图机壳发布：`v0.14.13` GitHub Release 已上线（正式版，target 085e7c8，CI 52468538021 success；Publish npm run 52468656953 success event=release）；官方 npm latest=0.14.13、shasum `ca44e22933818dd352737f1273467749636ce545`、provenance URL `https://registry.npmjs.org/-/npm/v1/attestations/dsh-remote-station@0.14.13`。`dist/dsh-remote-station-0.14.13.tgz` 35文件/997309 bytes/SHA-256 `9E001E49D656874655622AC2F96B2338B15A006D237B1BAF60346C9AD6C71EBF`。三机外框从纯 CSS 换为本地生图 MCP `gpt-image-2.6` 生成的透明机壳：iPhone/小米/Mate 各一张 941×1672 白底空壳→去白底裁切为 600px 宽透明 WebP（14922/16466/18156 bytes），`SHELL_ART` data URI 内嵌；按机壳内屏量取 `shell.outerW/H` 与 `screenLeft/Top` 让真实 UI 覆盖内屏，iframe 逻辑视口仍 440×875；README `panel.png` 预览更新；GUIDE/ARCHITECTURE/ATTRIBUTION/tests README 同步并声明 AI 近似外观非官方产品图；连接详情补 Tab 焦点陷阱与关闭/遮罩焦点还原；新增 `tests/shell-art.test.mjs` 3 条（alpha/尺寸/内嵌/清单），test20、smoke28。隔离 tarball 全套浏览器回归：三机 `shellLoaded=true/naturalWidth=600`、live iframe 440×875、`FOCUS_TRAP={shiftTabFocus:sheet-open,tabWrapFocus:sheet-close,closeButtonFocusBack:true,backdropFocusBack:true}`、Android/WebKit 手机面板过、P1 UX passed、errors0。
- P1加固发布：`v0.14.12` GitHub Release 已上线（target 487ab25；Publish npm run 52460200770 success event=release）；官方 npm latest当时为0.14.12、shasum `6322ef397c20ff7b660c354402cf4a97d0843133`、provenance URL `https://registry.npmjs.org/-/npm/v1/attestations/dsh-remote-station@0.14.12`；tarball 882822 bytes/SHA-256 `52558892CA67F7D23D391A6F8C3AE4D4AF118766A191785EA784F1130F261E78`。审计计数按行 sha1 FIFO 去重（20s 重读不再翻倍）；rotate 服务器端 python crypt 校验拒绝与旧密码相同（环境不支持时 fail-open）；Caddy 片段 600+备份目录700+只留10份、HTTPS dshgate 加 Secure、validate 用 mktemp；domain/vpsHost/sshUser 白名单；状态原子写0600+操作互斥；supervisor 单例互斥让位；magpie spawn error 兜底；setup/rotate 失败保留表单、部分成功仍展示一次性密码；顶部开关 on 态改为 label-primary 提对比度；审计刷新竞态序号；AGENT-SETUP 升版并入包修复 npm 死链。
- 发布：GitHub [v0.14.5](https://github.com/cslkkl/dsh-remote-access/releases/tag/v0.14.5) 与官方 npm `dsh-remote-station@0.14.5` 当时均已上线（npm latest仍为0.14.5），`maintainers=cslkkl`；npm 下载 tarball 1,057,426 bytes，SHA-256 `03BA0B06C89FD804B01C5EE983A3B12883A734D1ECCCE48582A5281CBF8F2CC5`，与本地及 GitHub 资产一致。registry 另有 npm 引导占位 `0.0.0-stage`，不在 latest。
- 热修发布：`v0.14.6` GitHub Release 已上线，CI 52322521433 成功；npm 官方 latest 仍为0.14.5，自动发布遇EOTP等待浏览器写授权。 `dsh-remote-station-0.14.6.tgz` 31 文件/1057802 bytes/SHA-256 `10A2DA96E06521E86F50CAB3297810CBDC67E89CE5ADF791259DC77DC87ED7FE`；tarball SHA-256 `10A2DA96E06521E86F50CAB3297810CBDC67E89CE5ADF791259DC77DC87ED7FE`。真实公网入口确认200且含boot标记，但隔离延迟插件复现：`#root`先出现24字符加载占位壳、控件0，旧判定仅看子节点数会提前淡出露白；现改为真实控件门控+360ms稳定，延迟期间加载页持续显示，正常Android WebKit加载后移除且可输入，errors0。
- 门面发布：`v0.14.7` GitHub Release 已上线，CI 52333535279 成功；`dsh-remote-station-0.14.7.tgz` 31 文件、869843 bytes、SHA-256 `1B5446D92BCEDFFEA44D90DF8B9B03375A0067664BF0EC9CCD8C8C006AF4951B`；README 全新首屏生图主视觉、npm 徽章、7条能力、真实预览、按角色入口；GitHub description/homepage 已更新指向 npm。npm 仍未发布，待维护者完成写授权。
- UX发布：`v0.14.8` GitHub Release 已上线，CI 52339762283 成功；`dsh-remote-station-0.14.8.tgz` 31文件/870805 bytes/SHA-256 `7D0C855F26A0A3871A15378F0EBFCB2AEA036ECEE3DF17B1E81D3F32A6529649`。连接详情抽屉加 aria-modal/haspopup/expanded，自动聚焦关闭按钮，Escape关闭并焦点还原地址栏；HTTP明文主卡入口下显示单一浅黄提醒，HTTPS时不显示；手机详情说明改为操作真实本机会话。隔离Chromium回归 focused=sheet-close,Escape sheet0/focusBack=true/expanded=false,httpWarning显示，旧 disclosures/phase回归过，errors0；深色面板实图可读；smoke新增静态回归至26。 官方 npm当时已通过 `.github/workflows/publish.yml` OIDC Trusted Publishing 成功发布：CI run 52345798037 success，当时 registry latest=0.14.8、shasum eb7983281dce3baceaae1431fad03afff72b2ea3、provenance attestation URL `https://registry.npmjs.org/-/npm/v1/attestations/dsh-remote-station@0.14.8`；不再需要逐次OTP。
- 回退发布：GitHub Release 已上线（正式版，target 48bd998，CI 52379950209 success；Publish npm run 52380094736 success event=release）；官方 npm latest=0.14.11、shasum `fb2fdc1d090ad519050a888d3db2f6deeff4206c`、provenance URL `https://registry.npmjs.org/-/npm/v1/attestations/dsh-remote-station@0.14.11`。`dist/dsh-remote-station-0.14.11.tgz` 31文件/872319 bytes/SHA-256 `EF210686A503E7C8FC3947D6FDDDBC45A7B9DF0FE9C833440A09CA5554D503F4`。用户真机验收动图后决定回退静态稿：`boot-mascot.js` 恢复内嵌 `assets/xiaofeiyu.webp`（640×640约54KB），删除 `xiaofeiyu-anim.webp` 与 files 条目；单测改为静态断言（VP8/VP8L chunk、无 ANIM，test16）；GUIDE/ARCHITECTURE/lib README/ATTRIBUTION 记录试验与回退；加载条 reduced-motion 修复保留。隔离 DSH 真实 index 回归：静态 URI 恢复、boot 结构在、HTTP200。门禁 test16/smoke27/docs24/links56 全绿。
- v0.14.10发布：GitHub Release 已上线（正式版，target 406b54c，CI 52378181896 success；Publish npm run 52378297232 success event=release）；官方 npm latest=0.14.10、shasum `edaf67d7ffa78cbfdc2b9eed7a3974a7e87d1063`、provenance URL `https://registry.npmjs.org/-/npm/v1/attestations/dsh-remote-station@0.14.10`。`dist/dsh-remote-station-0.14.10.tgz` 32文件/946648 bytes/SHA-256 `7EF39EF91E22A7F7E35869A0C6506B41FFC90EFAA967836BC0D172E174D7DC14`。①`prefers-reduced-motion` 下加载条扫光不再冻结（放缓 linear 2.4s 继续动），只停浮动/气泡/波浪装饰动效，修复 iPhone“减弱动态效果”后加载页进度反馈静止（c208d1d）。②加载页小肥鱼换成生图 MCP 动画：`assets/xiaofeiyu-anim.webp` 224×224、8帧@150ms 无缝循环 63996 bytes，`boot-mascot.js` data URI 内嵌，静态稿保留；新增单测断言 VP8X animation bit+8 ANMF+逐字节一致（test16）。隔离 DSH 真实 index 确认含动图 URI、旧静态 URI 已移除，Chromium 两时刻截图像素不同证实逐帧播放，errors0。门禁 test16/smoke27/docs24/links56 全绿。
- 自启开关发布：`v0.14.9` GitHub Release 已上线（正式版，target 5a6f85c，CI 52354036934 success；Publish npm 由 release 事件自动触发，run 52354185146 success，event=release）；`dsh-remote-station-0.14.9.tgz` 31文件/871588 bytes/SHA-256 `2296E416759FF80F54C645C15AE7C792301D858554390CEB4D8070431985659F`；官方 npm latest=0.14.9、shasum `94f3d35cab33aa68fe30778ffed2bb2291b08f07`、provenance URL `https://registry.npmjs.org/-/npm/v1/attestations/dsh-remote-station@0.14.9`。变更：`role="switch"`「随 DSH 启动自动连接」从当前卡折叠区移到 `.dra-head-side` 面板顶部标题栏，配置前后始终可见，默认按 `state.autoStart !== false` 开启；点击关闭只写 `autoStart=false` 不触碰当前隧道，再次开启可立即恢复；「自动运行与守护」只剩独立退出自动重启开关。真实隔离 DSH 未配置态走真实 `/auto-start`：默认 on→点击 off→真实 `remote-access.json` 写 false→刷新仍 off→再点 true；配置态测试路由：off 仅发 auto-start 不调 stop、当前徽章保持“手机入口已连接”、折叠区仅1个 autoRestart 开关、Space 切换、下轮启动 `tunnelAlive=false,autoStart=false` 徽章“自启动已关闭”；1500×1200 与 393×900 docScrollWidth=视口且控件无重叠，errors0；用 v0.14.9 tarball 在全新 DSH_HOME 重跑完整浏览器链路 passed:true。README 主视觉/社交卡版本已刷新。
- 门禁：`npm run check` 语法 13/13 + Prettier 全绿；`npm test` 21 条；smoke 28 条；check-docs 24 个受管 Markdown；维护脚本链接 56 links 0 error/warning、换行一致；naming compatible（旧工具/路由前缀告警为兼容保留）。
- 门面：README 首屏用生图 MCP 宽幅云海主视觉 `assets/hero.webp`（1600×900、约156KB）与人工排版标题/中文标语/安装命令胶囊；GitHub 社交卡 `assets/social-preview.png` 1280×640；角色参考与 CC 条款记于 [assets/ATTRIBUTION.md](assets/ATTRIBUTION.md)。README 以价值→7条能力→真实预览→安装→边界→角色入口组织，旧 hero.png 已移除。
- 包身份：npm、Host export `name`、Cordis insert id/name、Client loader id 为 `dsh-remote-station`；仓库 URL、`$DSH_HOME/dsh-remote-access`、`/dsh-remote-access/*`、`remote_access_*` 工具、Client 内部 NS/KEY、Caddy 片段/审计日志/备份路径为兼容既有部署而保留旧名。
- 功能：Web/Desktop 原生面板；自动检测；三系统真机外观与连接态真实本机 DSH iframe；开通/停隧道/换密；面板顶部常驻随 DSH 启动自动连接开关（默认开）与折叠区独立退出自动重启开关；紧凑设备审计、可信/忘记、保留期。
- 面板：未配置只显示一行准备条件 + 表单，检测默认一行就绪或异常提示；顶部标题栏固定「随 DSH 启动自动连接」开关，配置前后始终可见；已配置优先当前连接与审计，修改表单、退出自动重启、技术指标默认折叠。每台设备一行摘要；新设备只有一条浅黄色提示；401 默认折叠成中性“已被密码拦截”，展开最多8来源；名单说明另折叠。
- 小肥鱼：最终稿经用户确认（挥手五指放大核对）。产出仅由最早网络原参考 `fornarwhal/deepseek-whale-girl-icon/improved-1.png` 经 imagegen MCP 重新生成；v0.14.10 曾内嵌 8 帧动画版（生图 MCP animated），真机验收后 v0.14.11 回退静态 640×640 `xiaofeiyu.webp`，动图素材已移除（试验记录在 ATTRIBUTION）。由 `lib/boot-mascot.js` data URI 内嵌，零请求加载页。上游署名与 CC BY-NC-SA 4.0 条款见 [assets/ATTRIBUTION.md](assets/ATTRIBUTION.md)，代码 MIT 不覆盖该美术。
- 审计身份：ID=`SHA256(remote_ip + 浏览器 + 系统家族)`，完整 UA 仅展示；旧 v2 名单自动归并到 v3，保留最早/最新、累计请求、可信与失败 attempts。`累计请求` 含页面/资源/API/WS，不是登录次数。
- 真实验证边界：曾对用户真实 VPS 完成审计部署/入口探针并恢复过一次 Caddy 日志属主事故；v0.14 的 SSH `-C` 与 zstd/gzip 仍未在新隧道实机复测。浏览器兼容为 Android Chromium 412×915 + WebKit 393×852 CSS 模拟，非实体真机；Desktop 仅 Windows 官方 `0.4.0-rc.1`，未复测最终版 iframe。

## 待办

- [ ] 逐设备强制下线：需独立设备会话令牌/服务端撤销表；当前只有换密轮换全部会话，`trusted` 仅本地提醒。
- [ ] 真实手机首次冷加载与 v0.14 传输优化复测：需重启后的新隧道及重新部署 Caddy 片段；公网入口长期用域名 HTTPS，当前实测配置仍为 HTTP。
- [ ] 401 无自动限速/封禁/后台通知；失败来源仅显示前8，保留期自动清理。
- [ ] Desktop `dsh-app://` iframe、Linux/macOS Desktop、第三方壳及其它 DSH 版本未测；最终版仅隔离 Web 回归。
- [ ] 浏览器/Desktop/守护 E2E 仍是忽略目录里的手动脚本，CI 只有纯函数/静态回归；未接 Playwright。
- [ ] `lib/client/index.js` 约3.8千行手写单体；拆源文件/构建步骤属长期重构，保持零运行依赖。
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
