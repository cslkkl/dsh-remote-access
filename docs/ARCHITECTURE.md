# DSH Remote Access 架构说明

## 目标与不变量

目标：让 DSH 可以从手机或外部浏览器访问，同时**不把运行它的那台机器的 shell 直接暴露到公网**。

不变量：

1. DSH 本体始终只监听回环地址（`127.0.0.1`），公网侧不暴露本机端口。
2. 外部链路经过使用者自有服务器中转，服务器的隧道监听端口只绑回环。
3. 浏览器不依赖进程级启动令牌：插件从宿主凭证文件派生预签名 cookie，由 Caddy 反代注入。
4. 第三方安装不需要手工改服务器 Caddyfile 才能用：插件只维护自己的片段文件，并在校验失败时回滚。

## 数据流（0.3.x 密码门禁）

```
外部浏览器
   │  ① GET /（无 dshgate cookie）
   ▼
Caddy（服务器 :80 或 :443）
   │  ② basic_auth 弹账号密码框；校验 bcrypt 哈希
   │  ③ 认证通过 → Set-Cookie: dshgate=<随机值>; HttpOnly; SameSite=Lax（30 天）
   │  ④ 后续请求（含 WebSocket 升级）凭 dshgate 直通；缺失则 401 挑战
   │  ⑤ 反代时注入 Cookie: dsh-auth-…（宿主认识的签名 cookie）
   ▼
127.0.0.1:<remotePort>（服务器上的隧道入口，只绑回环）
   │  ⑥ SSH 反向隧道，本机主动外连、链路加密
   ▼
127.0.0.1:<localPort>（DSH）
```

存量无密码配置仍支持旧的一次性 `?k=` 换 cookie 模式；新 `remote_access_setup` 始终生成或哈希登录密码，走密码模式。

### 为什么用 basic_auth + 会话 cookie，而不是纯 Basic Auth

纯 Basic Auth 下浏览器对 WebSocket 升级请求不一定携带 `Authorization`，会导致 `/api/remote.mux` 反复 401、前端无限重连。当前方案只在**无 cookie** 的普通页面/接口挑战 Basic Auth，认证成功后种下 `dshgate` cookie；WebSocket 升级凭 cookie 通过。已实测页面 200、`/api/remote.mux` 101。

## 模块职责

| 层       | 只负责                                                                 | 不负责                       |
| -------- | ---------------------------------------------------------------------- | ---------------------------- |
| Caddy    | TLS、密码挑战、会话 cookie、反代、头注入                               | 认证算法实现、管理宿主凭据   |
| SSH 隧道 | 加密传输、把远端回环端口映射到本机                                     | 认证、授权、协议解析         |
| 插件     | 生成配置与密码哈希、签 cookie、建/停/重连隧道、探活、状态持久化        | 实现 TLS/ACME、实现 bcrypt   |
| Host API | `/dsh-remote-access/*` 脱敏状态、表单操作、自动维护 `trustedHosts`     | 自己重做会话鉴权             |
| Client   | 侧栏入口、主面板、三系统真机外观与本机 DSH 实景镜像、调用同源 Host API | 直接访问 SSH、密钥或状态文件 |
| DSH 宿主 | 校验 cookie、Host/Origin 栅栏、提供页面与 API                          | 对外暴露、跨机可达性         |

## 0.3.x 的 DSH 专属面板

- **位置**：从 0.12.0 起包身份为 `dsh-remote-station`，Client loader `id`、Host export `name`、Caddy loader insert `name` 与之对齐。为兼容既有链接安装的 UI 状态与词典，内部 locale namespace、`sidebar.panellist`/`main` key 仍为 `dsh-remote-access`；它们在插件内是稳定 slot/locale 键，不是 npm 包名。宿主负责面板选择、折叠、键盘和路由；插件不替换应用根，也不操作兄弟 DOM。
- **样式**：原生 React 组件，不 import 宿主 Client 包；只用 `--dsw-alias-*` 主题 token、状态色和自绘 SVG。设备边框与品牌渐变属于预览 artwork。所有文案走 Client `locale` 的 `zh` / `en` 词典。
- **Host API**：`lib/panel-api.js` 通过可选 `ctx.inject(['webServer'])` 注册 `/dsh-remote-access` prefix 路由，`auth: 'required'` 复用宿主鉴权。没有 `webServer` 的 profile 只跳过面板 API，四个 agent 工具照常注册。
- **品牌启动页**：同一 `webServer` 子上下文监听 `webserver/index-inject`，推入 `style` 与 `html` 结构化行。`lib/boot-loader.js` 引用「小肥鱼」：只把最早网络原版蓝发鲸鱼少女图作为参考重新生成（不输入已有挥手版）；角色一手抬到脸旁张开清晰五指挥手、一手端带鲸鱼标记白饭小碗，保留鲸鳍耳、蓝色鲸尾、白蓝女仆风与Q版画风。v0.14.10 曾内嵌 8 帧动图版，真机验收后 v0.14.11 回退静态、动图素材已移除；`assets/xiaofeiyu.webp` 640×640约54KB，写入 `lib/boot-mascot.js` data URI，HTML 内嵌零请求；配 DSH 蓝品牌标、海面/气泡与“正在游向你”，无假百分比。脚本只在顶层且 `max-width:860px` 去掉 `hidden`；轮询/MutationObserver 等 `#root` 出现真实按钮/输入/可编辑区/弹窗且文字不少于24字符、连续稳定360ms后才淡出移除；只有加载占位壳时不触发；镜像 iframe 与宽屏立即删除。15 秒仅切换慢网说明，不碰认证或会话。`prefers-reduced-motion` 下只停浮动/气泡/波浪装饰动效，加载条扫光以 linear 2.4s 保留（功能性反馈）。
- **状态与操作**：`GET /state` 只读状态文件与进程内存，不访问 SSH，不返回 `gateSecret`、`passwordHash`、cookie 或私钥文件内容，并输出 `autoStart`、当前会话 `autoReconnect`、`autoRestart`、脱敏守护状态 `supervisor` 与 `runtime:{kind,origin,localPort}`；`GET /status` 才运行一次远程检测；`POST /setup|rotate|stop|trust` 调用同一份工具 execute 实现；`POST /auto-start` 持久保存启动开关；`POST /auto-restart` 校验布尔并启动/停止外部守护。开启守护失败时回滚 `autoRestart=false` 并返回错误。
- **自动检测**：`POST /preflight` 是无写入预检。它从本机发现 `ssh` 版本、`~/.ssh` 的 `id_ed25519`/`id_ecdsa`/`id_rsa`（只读 `.pub` 算 SHA256 指纹，不读取私钥正文）、宿主 `webServer.getOrigin()` 与本机 DSH 端口；用户填了 VPS 后先做 3 秒 TCP 探测，再 key-only SSH 只读输出 `id -u`、`/etc/os-release`、`command -v caddy` 与远端隧道监听状态。它不安装 Caddy、不改服务器、不提交密码、不写 `trustedHosts`。Client 在地址/端口/密钥变化后防抖并取消旧请求，自动回填检测到的默认密钥路径。
- **密码边界**：面板只在 `POST /setup` 的当次 JSON 响应里把自动生成的明文密码交回已登录页面；不写状态、不进日志。请求中的明文密码同样不落日志。
- **自动信任**：面板在 `setup` / `rotate` 成功后通过宿主 `configEditor.configuration()` 找 `connection` 行，用 `editRow` 仅追加缺少的 authority；已有项不重复写。宿主无 `configEditor`、行被关闭或更高层 overlay 覆盖时返回 `trust.available=false` 或 `error`，面板显示待加入并保留手工 YAML 路径。
- **三系统真机外观与本机 DSH 实景镜像**：`DEVICES` 只保留三台 2026 旗舰：`iphone18promax`（iOS 27，440×956，灵动岛，曜石黑铝）、`xiaomi18promax`（Android 17 · 澎湃OS 4，436×947，Cosmic Blue 微曲铝中框，12px 中置挖孔）、`mate90promax`（HarmonyOS 7.0，438×945，玫瑰金/墨棕，13px 中置挖孔）；全部为纯 CSS 机壳（无图片/字体请求）。`rim` 11/9/10、`outer` 68/48/54、`inner=outer−rim` 57/39/44；`.dra-phone-screen` 的 `--glass-ring` 5/4/5 经 `box-shadow` 画在 frame padding 内，形成紧贴白色 UI 的黑玻璃圈且不覆盖 iframe；`.dra-phone-key` 外凸侧键由 `device.keys` 生成；96×28 灵动岛或 12/13px 单挖孔、镜头和顶部淡玻璃高光都位于 screen 内、以屏幕为坐标。三机共用最大 stage 尺寸与 0.52 缩放，切换不跳动。`mode=connected` 时 PhonePreview 在逻辑屏幕内挂载同源 `<iframe src="/">`，iframe 自身视口为 440×875（余为状态栏/虚拟地址栏），真实本机 DSH 自己按移动宽度渲染欢迎页、会话、输入框与真实弹窗；加载遮罩只到 `onLoad`，没有仿造 DSH 首页、假聊天或本地假回复。未开通时登录 `input` 与主表单同步、按钮聚焦服务器或 `requestSubmit` 真实开通；连接时外层地址栏是按钮，打开连接详情抽屉跳真实入口，Tab 焦点陷阱与 Escape/关闭/遮罩/真实入口的 `closeSheet` 焦点还原均生效；离线按钮只探活。该实现是纯 CSS 外观壳 + 真实本机 DSH 页面，不是真机固件，也不是远端手机屏幕投屏；真实面板 ≤860px 切单列无横向溢出。
- **旧手机内核的文件/PDF 预览兼容（v0.15.1）**：`lib/client/index.js` 最顶部、`window.__ModuleLoader__.load` 之前的自包含 IIFE（`__dshRemoteStationCompat__` 幂等 guard）。特性探测补齐 PDF 预览/PDF.js Worker 用到的 `Map`/`WeakMap.getOrInsert*`、`Math.sumPrecise`、`RegExp.escape`、`Promise.try`/`withResolvers`、`Array.prototype.toReversed`、`AbortSignal.any` 及 `Uint8Array` base64/hex 六个方法，缺哪个补哪个；已存在（含内核自带或先加载的实现）一律不覆盖。仅当 `new URL('dsh-resource://file/probe').hostname === ''` 时包装 `URL.prototype.hostname` getter，仅对 `dsh-resource:` 空值从 href 回填小写 authority（支持端口、userinfo、IPv6 括号），其他 scheme/无主机 URL 原样返回。`apiCount > 0` 时包装 `Worker`：只处理字符串 `blob:` URL 且 `options.type === 'module'` 的调用；同步 XHR 读取原源码，以 `installDshLegacyApis.toString()` 前置同一份兼容代码并 `new Blob([...], {type:'text/javascript'})` 生成新 blob URL 交原生 Worker，保留 options，60 秒后 revoke；读取失败/空源码/任何异常回退原 URL；classic/同源/URL 对象或其他 type 不进入该路径。`apiCount === 0` 时即使修了 URL 也不装 Worker 包装。不触碰宿主 DSH 包；`tests/browser-compat.test.mjs` 用 Node VM 加载完整 Client 做回归。
- **信息层级**：未配置只显示一行准备条件 + 表单；“自动检测”由八格指标改为就绪一行或异常提示。已配置优先“当前连接 + 审计”，默认只留入口与主操作。「随 DSH 启动自动连接」（`role="switch"`）固定在 `.dra-head-side` 顶部标题栏，配置前后始终可见，`aria-checked` 以 `state.autoStart !== false` 默认开启；自启动关闭时状态徽章同步显示「自启动已关闭」。退出自动重启开关、端口/时间指标与备注仍由 `showRuntime/showTech` 隐藏到页脚两个可按需展开入口，修改服务器表单默认收起（`editOpen`）。审计失败块仅在有 401 时渲染，说明只在有名单时出现。所有折叠只隐藏展示，真实控件与状态保留。
- **Web / Desktop 运行时适配**：`ctx.inject(['webServer'])` 时读取 `webServer.getOrigin()`；若为带端口的 HTTP(S) 回环 origin，则 `runtimeLocalPort` 覆盖 `effectiveConfig.localPort`。CLI Web 通常为 `127.0.0.1:3080`；官方 Desktop Host 是 Electron RunAsNode 子进程，每次启动由 OS 分配随机回环端口（实测 `60909`、`63696` 等），插件自动让隧道、`/status`、`/setup`、持久化与预检指向本次端口，不沿用上次随机值。Desktop Host 识别依据为 `process.versions.electron` 且非守护自身；`runtime.kind` 返回 `desktop`。
- **首屏性能边界**：真实冷加载由 DSH 的合并插件 JS 主导，不归于加载页绘制。实测 gzip 后两份大包约 7.1 MB 与 6.1 MB，首次分别约 46s/21s；`spawnTunnel` 加 SSH `-C` 让隧道传输前先压缩原始响应，VPS 出口 `encode zstd gzip` 优先更小 zstd、旧手机回退 gzip，浏览器 immutable 缓存供回访。加载页零额外请求只改善等待体验；首次带宽上限仍需更大上行/HTTPS。
- **持久化补充**：状态文件保存 `sshKeyPath`、`localPort`、`autoStart`（默认 true）与 `autoRestart`（默认 false）；面板填过的自定义私钥路径在 DSH 重启后仍用于自动重连。`localPort` 在 Desktop 每次启动由实际 Host origin 覆盖。顶部启动开关只写 `autoStart`，不在关闭时杀当前隧道；`setup` 写状态时保留当前开关值，`rotate` 展开旧状态保留。

## 关键契约

### cookie 算法必须与宿主逐字一致

宿主的实现（`@deepseek-ai/dsh-host-authentication-token` / `dsh-client-connection`）：

- 密钥 = `.credentials.yaml` 的 `records` → `client-connection/browser-session` → `payload.secret`（32 字节）
- 名字 = `dsh-auth-` + `base64url(sha256(authority))`
- 值 = `v1.<base64url(JSON{version,authority,issuedAt,expiresAt})>.<base64url(HMAC-SHA256(secret, body))>`

任一处不一致的表现都是**静默 401**。改动这一层必须用真实宿主验证，不能只跑单测。

### authority 取自 Host 头，不是连接地址

宿主用 `requestAudience(headers, secure)` 从 Host 头推导 authority。浏览器访问默认端口时不发端口号，所以签 cookie 时必须生成 `host` 而非 `host:443`。

插件只支持本机 DSH 走明文 HTTP（默认回环监听），公网 TLS 由 Caddy 终止；不提供 `localScheme` 开关。若本机 DSH 自身改用 HTTPS，宿主推导出的 authority 会包含 `https://`，与当前预签规则不兼容，会静默 401。

### 有效期上限来自宿主配置

宿主拒绝 `expiresAt - issuedAt` 超过 `cookieMaxAgeDays` 的 cookie。插件默认 30 天，必须 ≤ 宿主 `connection.cookieMaxAgeDays`；配置为 3650 会被 401 拒掉（已实测）。

### 密码只保存哈希

- `remote_access_setup` 接受可选 `password`；未传则 `generatePassword()` 生成 16 位随机密码，仅在返回结果中显示一次。
- `remote_access_rotate` 必须传至少 8 位的新 `password`（可同时改 `passwordUser`）：重新生成 bcrypt 哈希，并轮换 `dshgate` 与宿主 cookie。旧设备浏览器会缓存 Basic 凭据，只换 cookie 不换密码时可能静默重新认证，不能视为撤销访问。
- 明文经 SSH stdin + base64 传给服务器上的 `caddy hash-password --algorithm bcrypt`，不落盘、不进命令行参数。
- 状态文件 `$DSH_HOME/dsh-remote-access/remote-access.json` 保存 `passwordHash`、`passwordUser`、`gateSecret`（会话 cookie 值）；不保存明文密码。
- 状态文件中的连接参数对插件生效值有更高优先级，使只用对话开通的用户在 DSH 重启后仍能自动重连；修密码用 `remote_access_rotate`。

### Caddyfile 所有权：只写片段，不覆盖已有站点

- 插件独占片段 `/etc/caddy/dsh-remote-access.caddy`（仅站点块）。
- 主 `/etc/caddy/Caddyfile` 只在没有文件/为空时写全局块 + import；若已有用户配置，则只追加一行 `import`；若检测到旧版本插件独占生成的单站点文件，则迁移为片段模式。
- 部署前把原文件备份到 `/etc/caddy/.dsh-remote-access-backup/`；`caddy validate` 或重载失败时自动回滚。
- 站点片段**不能包含全局选项块**，否则 import 到已有全局块的 Caddyfile 会冲突。
- https + 域名由 Caddy 自动申请公开证书；不再强制 `tls internal`。无域名时是明文 HTTP；能否签发公开证书取决于域名解析与服务器网络环境。
- Caddy 默认保留原始 Host，公网入口必须在宿主 `connection.trustedHosts` 中，否则 `/api` 与 WebSocket 的 Host/Origin 栅栏返回 403。走面板时由 Host API 自动并入；纯对话工具路径与自动写入失败时仍按指南手工配置。

### 隧道生命周期

- `apply()` 加载时先合并状态文件并读取 `autoStart`（缺省 true）到 `autoStartEnabled`；启动回调把本次会话的 `autoReconnect` 设为该值，再按条件 `spawnTunnel`。因此关闭开关后重启不建隧道、不调度重试；开关开启时恢复自动重连并立即 `autoTunnel()`。
- `remote_access_setup` 可手工建立当前会话隧道，不改变持久 `autoStart`；因此关闭自启动后仍能临时人工开通，下次启动继续遵守关闭值。`remote_access_stop` 继续只设置本次 `autoReconnect=false` 并立即断线。
- `spawn` 失败（例如本机缺少 `ssh`）只发 `error` 不发 `exit`：`spawnTunnel` 自身留错误兜底并排空 stderr，`apply()` 同时监听 `error` 与 `exit`，共用去重后的重试调度；插件清理与 `stop` 会取消重连定时器。
- `remote_access_setup` 也走同一个 `spawnManagedTunnel`，确保后续断线也会重连。
- `remote_access_stop` 设置 `autoReconnect=false` 并结束子进程，本次进程生命周期内不再拉起；`setup` 会重新启用。

### DSH 进程守护（`lib/supervisor.js`）

- **为什么在外部**：DSH 进程退出会连同其内 Host 插件一起消失，同进程无法复活自己；由 Host 用 `detached: true, stdio: 'ignore'` 启动独立守护，只监视与重启，不参与 Web/Caddy 认证。
- **启动与去重**：`ensureSupervisor` 已存活时直接复用，不派生多个；`autoRestart` 开启后新启动 DSH 在 `apply` 读完状态会重新布置并清旧停止标记。状态在 `dsh-remote-access/supervisor.json`。CLI 模式以 Node、`process.argv[1]`、原始 `argv.slice(2)`、cwd、env、`parentPid=process.pid` 启动隐藏后台守护。Desktop 模式 Host 是 Electron RunAsNode 子进程：守护用同一 `process.execPath` 加 `ELECTRON_RUN_AS_NODE=1` 运行 `supervisor.js`，`mode=desktop`、`parentPid=process.ppid` 指向顶层 GUI 主进程；实测 Host PID→ppid 主进程关系由 Electron 保持。
- **状态机**：守护先每 400ms 查初始 parent PID 是否存活；退出后立刻 `spawn` 新进程，之后监听 ChildProcess `exit`/`error`。CLI 用 `[entry,...args]`、`windowsHide:true`；Desktop 用 `[exe,...[]]` 且移除继承的 `ELECTRON_RUN_AS_NODE`、`windowsHide:false` 恢复真实 GUI 窗口。`supervisor.json` 记录 `pid`、`mode`、`childPid`、`state=watching|restarting|stopped`、`restarts` 等；Desktop 实测强杀主进程后新主进程由守护启动、窗口标题恢复、Host 重新加载。
- **避免误拉起**：插件清理写 `supervisor.stop` 标记；守护在拉起前同时检查该标记与插件状态 `autoRestart`。Web 正常 Ctrl+C 与 Desktop 正常关闭窗口实测都能写标记，守护退出且不再拉起。新启用/新启动会删除旧标记。强制结束/崩溃未运行清理，无标记时才会被重启。
- **退避**：新子进程运行满 60 秒后重置；不足 60 秒再次退出则指数退避 1s→2s→…→60s 上限，防止启动即崩溃的忙循环。
- **关闭语义**：`stopSupervisor` 只结束守护 PID 并删除状态/标记，不杀当前 DSH 子进程；若当前 DSH 本身由守护启动，它成为普通独立进程继续服务。守护不是 OS 服务，不保证跨电脑重启自动布置，需先启动一次 DSH。

### 已登录设备审计（`lib/audit.js`、`/sessions`）

- **观测点在 Caddy 门禁之后**：站点片段添加 JSON access log，写到 `/var/log/caddy/dsh-remote-access-access.log`，2mb 轮转保留3份/168h；部署脚本确保 `/var/log/caddy` 属主 caddy、权限750，并预创建日志文件为 caddy:caddy/600；`caddy validate` 以 root 运行前后都再次纠正文件属主，重载后轮询确认 active 稳定，失败自动回滚旧配置并恢复服务。Caddy 只记录通过 `basic_auth` 或有效 `dshgate` 后进入下游的请求；401 拒绝被 `parseCaddyAccessLog` 忽略。日志不读取 Cookie/Authorization 值。
- **解析与身份**：Host `listSessions` 通过已有 SSH 只读 tail 4000 行，提取 remote_ip/User-Agent/ts/status/method/uri。完整 UA 只展示，ID 按 `SHA-256(ip+"\\n"+browser+"\\n"+os).slice(0,16)` 的浏览器/系统家族聚合：同一手机 Safari 的版本号或桌面模式 UA 变化不再裂成多台，不同浏览器仍分开。v0.14.1 起 `canonicalizeAuditStore` 读取旧 `devices.json` 时自动归并相同家族记录，累计 requests、取最早 firstSeen/最新 lastSeen、保留任一 trusted；401 failures 同比合并 attempts，原子写回 version 3。首次发现、最近活动、累计成功请求（页面/资源/API/WS，不是登录次数）、最后路径、在线≤90s。未知 UA 保守显示未知。
- **本地名单**：`$DSH_HOME/dsh-remote-access/devices.json` 原子写入，合并日志观察值时保留最早 firstSeen、累加请求、保留人工 trusted/trustedAt。`GET /sessions` 返回摘要；`POST /sessions/trust` 只接受16位hex id与布尔，仅改本机 trusted；`POST /sessions/setup` 复用原 gateSecret/passwordHash 重新签 DSH cookie 并部署新片段，平滑重载。`POST /sessions/forget {id,kind}` 只删本机设备或失败记录，不登出设备。`devices.json` version2 另存 `failures`，由 `parseCaddyAuthFailures` 单独聚合401：attempts≥5 标 suspicious；`pruneAuditStore` 在合并时清理设备90天/200台上限、失败7天/100个上限。无新日志时不重复写盘。
- **前端信息层级**：配置完成后每20s及手动刷新 `/sessions`。汇总只显示设备总数/在线数；`unknownCount>0` 只渲染一条浅黄色 `dra-audit-review` 状态条（数量+一次性换密入口，打开现有 rotate 表单），不再重复数量徽章/红色告警/多个按钮；`trusted=true` 后该条消失，新未确认 ID 只弹一次 Notice。每台设备是单行摘要：浏览器/系统、在线点、可信/新设备、IP、最近活动、累计请求，加标可信/忘记记录；首末路径仍保留在数据但默认不铺 UI。`failedAttempts>0` 折叠到原生 `<details>` 中性摘要“错误尝试已被密码拦截 · N 个来源”，默认无来源列表、无红色猜密码告警、无重复换密按钮；展开显示解释与前8个来源（每条可忘记），更多来源自动保留/清理。名单/保留说明也收进第二个折叠 `<details>`；在线设备忘记后会重新出现。已连接且 scheme 非 HTTPS 时主卡入口下显示一条浅黄色 `dra-http-warning`；HTTPS 不显示。连接详情 dialog 标记 aria-modal，打开聚焦关闭按钮，Escape 可关闭并还原焦点到外层的地址栏按钮。
- **不是认证替换**：原 Caddy basic_auth + 静态 dshgate cookie 与预签名 DSH cookie 方案保持不变，审计是旁路只读观测。IP+浏览器/系统家族是粗粒度审计指纹：同家族/NAT 可合并、换 IP 或换浏览器会新建，不能当唯一身份。trusted 仅用于告警分类，不控制放行；当前模型没有单设备强制下线，整体撤销继续靠 rotate 轮换 gateSecret/密码/DSH cookie。401 统计仅是检测，不含自动限速/封禁；独立设备会话令牌与真正踢单台仍属后续架构改造。

## 为什么是这些技术选择

| 选择                | 替代方案                   | 取舍                                                                                                                             |
| ------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Caddy               | nginx + certbot            | 单二进制、声明式 HTTPS、validate 现成、配置可片段化                                                                              |
| SSH 反向隧道        | frp / nps                  | 系统自带、无本机额外安装；每个用户需自己的服务器                                                                                 |
| basic_auth + cookie | 纯 Basic Auth / 静态 `?k=` | 密码可改可记、不暴露 URL；WebSocket 靠 cookie 通过                                                                               |
| 预签名 cookie       | 启动 token                 | token 每次重启变，外部设备无法长期持有                                                                                           |
| 零运行时依赖        | schemastery / 前端构建框架 | Host 只 import `node:` 与仓内文件；Client 是原生模块加载器包裹的纯 JS，只从宿主模块表 `require('react')`，tgz 安装无额外运行依赖 |

## 防错清单

- [ ] 新增 `import` 只指向 `node:` 内置模块或本仓文件？
- [ ] 签 cookie 的 authority 与预期 Host 头逐字一致？
- [ ] 有效期不超过宿主配置上限？
- [ ] Caddyfile 保留了 `flush_interval -1`、`default_sni`、`protocols h1 h2`、`header_up Cookie`？
- [ ] 隧道端口仍只绑回环？
- [ ] 卸载清理隧道子进程；stop 后不自动重连？
- [ ] `npm pack --dry-run` 包含 `cordis.patch.yml`？
- [ ] Client bundle 仍能通过 `window.__ModuleLoader__.load({id:'dsh-remote-station',...})` 加载，且只 require `react`？内部 NS/KEY 仍与旧 UI 状态兼容？
- [ ] 面板状态响应仍不含哈希、cookie 与旧入口密钥？自动信任写入是否只追加且幂等？`/preflight` 是否保持只读且不返回私钥内容？
- [ ] 守护重启使用原 Node/CLI 参数且 `detached/stdio ignore`；正常退出标记与 `autoRestart=false` 可阻止拉起；关闭守护只杀守护自身？

## 已知边界

- 只支持 Debian/Ubuntu 系服务器（`apt-get` + Caddy 官方源）。
- 专属面板只在带 DSH Web Client 的 profile 显示；无浏览器 profile 仍用 agent 工具。
- 三系统外观壳是纯 CSS 重绘示意（基于公开规格，不代表品牌官方产品图），不是真实 iOS/Android/HarmonyOS 固件，也不是远端手机屏幕投屏；v0.14.13/14 曾尝试生图机壳与黑边遮罩，因白底内容下观感断裂已在 v0.15.0 全部移除并回归纯 CSS。未开通的登录表单是预览模拟，连接后 iframe 加载的是本机真实 DSH 页面，输入/按钮操作真实本机会话。若 iframe 加载被宿主环境阻止或空白，外层地址栏仍可打开连接详情进入真实远程入口；官方 Desktop 的 iframe 实机回归仍待补。
- 旧内核兼容层只覆盖“DSH 主页面已能打开、仅工作区文本/PDF 预览失败”的旧手机浏览器；整页白屏、脚本语法不支持或 Worker 本身不可用不在范围内。验证来自 Node VM 语义测试与隔离 Chromium 的旧内核模拟（删 13 个 API、模拟空 `dsh-resource` hostname、核对传进 Worker 的是前置兼容层后的新 blob）；2026-12-30 已获用户实体华为 ArkWeb 真机确认修复生效。
- 自动写入宿主信任列表依赖 `configEditor` 与未被更高层 patch 覆盖的 profile。
- 进程守护已实测 Windows 的 Node CLI `dsh web`（DSH `0.3.0-rc.4`）与官方 Desktop `0.4.0-rc.1`（Electron 44.11.5 / Node 24.22.3）；Desktop 重启使用同 exe 默认参数并继承 `DSH_HOME`/环境，真实窗口恢复。Linux/macOS Desktop、社区第三方 Electron 壳、OS 开机守护或任意崩溃堆栈修复不在本轮验证范围。Web 隐藏后台重启的令牌输出被忽略，本地已签发会话 cookie 与远端预签名 cookie 继续有效的前提是同一 `DSH_HOME`/profile；Desktop 正常关闭实测不重启。
- 需要本机已运行 `dsh web` 并安装到该 profile，才随 DSH 自动拉隧道。
- 包名 `dsh-remote-station`；通过 GitHub Release 的 tarball、Git 地址、源码目录或 npm 包名分发。公共 npm 旧名 `dsh-remote-access` 是另一个项目；从 0.12.0 起包身份改名但 `$DSH_HOME/dsh-remote-access` 状态、`/dsh-remote-access/*` API、`remote_access_*` 工具、Caddy 片段/日志与审计备份路径保持不变，确保已有部署升级后继续生效。
- 反代注入的宿主 cookie 是静态预签值，默认 30 天；到期后需要重新 `setup` 续签（或用新密码调用 `rotate` 一并换密重签），插件不会在后台自动重签。
- 单机单服务器一组连接参数；轮换密码/用户名通过 `remote_access_rotate` 完成，必须提供与旧密码不同的新密码。
