# dsh-remote-station 使用指南

把 DeepSeek Harness（DSH）映射到手机浏览器：用**你自己的一台云服务器**中转，不把本机 DSH 端口暴露到公网，也不用第三方内网穿透服务。

```text
手机浏览器
   │  http://你的服务器/   （或 https://你的域名/）
   ▼
云服务器 Caddy :80/443
   │  密码门禁 → 写入 dshgate 会话 cookie → 反代
   │  127.0.0.1:18080（只绑服务器回环）
   ▼  SSH 反向隧道（你的电脑主动外连，链路加密）
本机 127.0.0.1:3080  DSH Web
```

DSH 本体始终只监听 `127.0.0.1`，公网不暴露本机端口。

## 前置条件

| 必需             | 说明                                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 一台云服务器     | Debian/Ubuntu，能 SSH 登录（安装脚本走 `apt-get`，需要 root 权限）                                                                                                                    |
| SSH 免密         | 本机公钥已加入服务器 `~/.ssh/authorized_keys`，隧道以 `BatchMode=yes` 启动                                                                                                            |
| 本机运行 DSH     | DSH Web（`dsh web`，`web` profile）或官方 DSH Desktop 应用（`desktop` profile）；无浏览器的 profile 仍可用对话工具                                                                    |
| Node 与 DSH 版本 | 声明兼容 DSH `^0.3.0-rc.4 \|\| ^0.4.0-rc.1`。已实测：Web `0.3.0-rc.4` + Node `24.22.3`；官方 Desktop `0.4.0-rc.1`（Electron 44.11.5 / 内置 Node 24.22.3 / Windows x64）。零运行时依赖 |

| 可选                 | 说明                                                           |
| -------------------- | -------------------------------------------------------------- |
| 已解析到服务器的域名 | `domain` 填域名后走 HTTPS，Caddy 自动向 Let's Encrypt 申请证书 |
| 没有域名             | 用 `http://服务器IP`，全程明文传输，只适合自己可信网络         |

> 每个使用者都需要**自己的**服务器和 SSH 权限；插件负责把配置、隧道、认证自动化，不提供公共中转服务器。

## DSH 专属面板

安装并重启 `dsh web` 后，左侧栏会出现带独立图标的「远程访问」入口。它不是浮窗或外链网页，而是挂在 DSH 主区域的 React 页面，继承宿主浅色/深色主题、字体、圆角与状态色。

### 面板上有什么

- **未开通只留一件事**：一行准备条件（Debian/Ubuntu、root 免密 SSH、放行 22/80）加一次填写表单。服务器地址、SSH 用户与端口、可选私钥路径、可选域名、手机登录用户名与密码；留空项用安全默认值。
- **自动检测只在需要时出声**：本机环境正常时仅显示一行“已就绪，SSH 与密钥会自动填入”；缺 SSH、密钥路径错误、服务器不可达或权限不足才直接显示对应提示与重新检测，不再铺八张技术状态卡。
- **开通结果卡**：成功后就地显示手机入口、登录用户名和自动生成的 16 位随机密码；密码只在这一次结果里出现，可一键复制。
- **已开通先看当前状态**：面板优先显示「当前连接」与「已登录设备审计」。「随 DSH 启动自动连接」开关固定在面板顶部标题栏，配置前后都能看到，默认开启；当前卡只保留手机入口（复制/打开）和检测连接、断开隧道、更换密码等主操作。退出自动重启开关、端口/信任指标、最近时间等仍在按需展开的「自动运行与守护」「技术详情」中。整块开通表单也默认收起，点「修改服务器配置」才展开。若当前是 HTTP 明文，入口下方会用一条浅黄色说明提醒长期公网使用补域名 HTTPS；HTTPS 已启用时不显示，避免重复。
- **更换密码**：在面板内输入至少 8 位的新密码（需与旧密码不同），提交后旧密码、旧 cookie 和已登录设备一并失效。
- **设备与失败审计**：默认只看到设备数量/在线数、简洁设备行；待确认新设备只出现一条浅黄色提示，失败尝试折叠成中性一行“已被密码拦截”，来源和说明默认不展开。
- **三系统真机外观与真实 DSH 镜像**：右侧三台 2026 旗舰外壳随表单与连接状态切换，v0.15.0 起全部由纯 CSS 重做哑光金属中框、黑玻璃内圈、独立侧键与镜头；未开通时可预览填参，连接后手机框内直接加载本机真实 DSH 页面，可用鼠标在真实输入框和按钮上操作，见下一节。

### 自动检测配置

预检仍在后台只读执行并自动回填，但界面只显示摘要或异常；内部检查项如下：

- **本机 SSH**：查找系统 `ssh` 客户端并读取版本；缺失时给出安装提示。
- **本机密钥**：扫描 `~/.ssh/id_ed25519`、`id_ecdsa`、`id_rsa`，只读取对应的 `.pub` 计算 SHA256 指纹，不读取或返回私钥内容；检测到首选密钥会自动回填「SSH 私钥路径」，手填不存在的路径会标红。
- **SSH 免密登录**：填好服务器地址后自动做只读探测，区分 TCP 端口不可达、DNS/主机密钥/权限认证失败、超时，以及已连接但不是 root 的情况，并给出对应排查提示。
- **服务器系统与权限**：通过 `id -u` 与 `/etc/os-release` 读取是否 root、发行版名称。
- **服务器 Caddy**：仅用 `command -v caddy` 判断是否已安装；未安装时显示「首次开通时安装」，预检本身不改服务器。
- **隧道端口**：检查服务器回环端口是否已有 SSH 监听；未监听显示「尚未监听」，不视为预检失败。
- **计划入口的宿主信任**：根据当前填写的 IP/域名判断是否已在 `connection.trustedHosts`；未信任但可自动写入时显示「开通时自动加入」，宿主无 `configEditor` 时显示需手工配置。
- **本机 DSH**：显示宿主实际提供的监听地址与端口；若与插件 `localPort` 不一致会提示隧道目标会偏。

自动预检在输入变化后约 0.75 秒防抖触发；修改时旧的请求会被取消。它是只读检查：不安装 Caddy、不写服务器配置、不提交密码、不修改宿主信任列表；真正写入只发生在点击「开通手机访问」或「加入信任列表」之后。使用修改后的服务器地址、用户、端口或密钥时会自动重新检测，也可点「重新检测」立即刷新。

### 随 DSH 启动自动连接开关

面板顶部标题栏、状态徽章旁始终显示 `role="switch"` 的「随 DSH 启动自动连接」按钮，未配置和已配置都能直接切换；展开或收起任何折叠区都不影响它。默认开启，选择保存到 `$DSH_HOME/dsh-remote-access/remote-access.json` 的 `autoStart` 字段，旧状态缺字段按开启处理：

- **开启**：按钮显示为开启状态，悬停可见说明。下次执行 `dsh web`、插件加载并读到已保存的 VPS 配置时，自动拉起反向 SSH 隧道；断线仍每 5 秒重试。若当前会话此前因关闭开关没有启动隧道，重新打开开关会立即建立并恢复自动重连。
- **关闭**：点顶部按钮即可关闭，只写入「下次 DSH 启动不自动连接」。当前已经运行的隧道和当前会话的重连保持原样，不会突然掉线；需要立刻下线用「断开隧道」。下次 DSH 启动时保持未连接，顶部状态显示「自启动已关闭」，隧道指标显示同名状态。
- **关闭后仍可人工开通**：在面板点「更新并重新开通」或让 agent 调用 `remote_access_setup`，只在当前会话建立隧道；开关继续保持关闭，下次启动仍不会自动连接。再点一下开关（开启）即可恢复自动启动并在无隧道时立即连接。
- **与「断开隧道」区别**：`remote_access_stop` 只影响本次 DSH 进程并立即断线，重启后按 `autoStart` 决定；关闭开关不下线当前隧道，只改变未来启动行为。

接口为受宿主鉴权的 `POST /dsh-remote-access/auto-start`，请求体 `{ "enabled": true | false }`；无效类型返回 400。写入只作用于状态文件的 `autoStart` 布尔字段，不触碰密码、服务器或信任列表。

### DSH 意外退出后自动重启

DSH 本体退出后，运行在其中的插件也会一起消失，无法由同一进程复活自己。因此「当前连接」卡片底部还提供「自动运行与守护」折叠区，里面是独立的第二个持久开关 **「DSH 退出后自动重启」**，默认关闭，与顶部「随 DSH 启动自动连接」互不影响：

- **开启**：Host 以 `detached`、无继承 stdio 的方式启动 `lib/supervisor.js` 外部守护。Web 下用 Node 运行守护并监视 Host PID；Desktop 下用同一个 `DeepSeek Harness.exe` 的 `ELECTRON_RUN_AS_NODE=1` 模式运行守护，监视顶层桌面应用 GUI PID（`process.ppid`），并在状态中记 `mode="desktop"`。守护状态写入 `$DSH_HOME/dsh-remote-access/supervisor.json`，面板显示是否运行、守护 PID、已自动重启次数。
- **意外退出**：Web 下用**相同的 Node、CLI 入口、原始参数、cwd 与环境**在后台启动 `dsh web`（不弹可见终端）；Desktop 下用**同一官方可执行文件重新打开真实桌面窗口**，清除守护继承的 `ELECTRON_RUN_AS_NODE`，继承原 `DSH_HOME`、profile、cwd 与环境。新 DSH 加载插件后识别同一个守护 PID，不会重复派生多个守护；之后由守护直接监视新进程的 exit。
- **正常退出不被拉起**：插件清理时写 `supervisor.stop` 标记；守护看到标记，或在状态文件读到 `autoRestart=false` 时退出。Web 的 `Ctrl+C` 与 Desktop 的正常关闭窗口都不会又被后台弹起。新 DSH 启动或重新开启开关会清除旧标记。
- **重启过快会退避**：新 DSH 运行不足 60 秒又退出时，从 1 秒起翻倍退避，最长 60 秒；稳定运行满 60 秒后重置退避。面板可显示最近退出码/信号与下次重试时间（状态文件提供）。
- **关闭**：写入 `autoRestart=false` 并结束守护进程本身；当前 DSH 保持运行，只是未来退出不再自动拉起。若 DSH 已由守护重启过，关闭守护不会杀掉当前这个 DSH 子进程。
- **运行形态与限制**：Web 模式适合 `dsh web`、`dsh --profile web` 等 Node CLI 启动，重启的是后台 DSH Web 进程，令牌输出被忽略，同一 profile 的浏览器会话 cookie 与远端预签名 cookie 可继续连接。Desktop 模式已对官方 `0.4.0-rc.1` Windows x64 实测：新主进程成为守护子进程、窗口标题恢复为 `DeepSeek Harness`、新 Host 写入 `apply.log`；重启命令使用该 Desktop 可执行文件的默认参数并保留环境。其它社区 Electron 壳未验证；CLI 入口不可确认时开启返回错误并把开关回滚为关闭。
- **持久化**：`autoRestart` 写入插件状态，`setup` 写状态时保留；若守护意外消失，面板显示“已开启但守护当前未运行”，可关闭后重开开关重试。电脑关机/重启后仍需先启动一次 DSH，插件加载时才会按开关重新布置守护。
- **接口**：受宿主鉴权的 `POST /dsh-remote-access/auto-restart`，请求体 `{ "enabled": true | false }`；无效类型返回 400。开启失败时返回 `ok:false`、错误信息并回滚为关闭。

### 已登录设备审计与新设备警告

面板的「已登录设备审计」卡片只看**经服务器手机入口成功认证**的浏览器；本机直连面板访问不计入远程名单。点击「检测登录设备」或保持面板打开（每 20 秒自动刷新）时，Host 通过 SSH 只读 `tail` Caddy 的 JSON 访问日志并聚合：

- **设备身份**：`remote_ip + 浏览器/系统家族` 的 SHA-256 前 16 位作为本地 ID，完整 UA 只展示不作 ID。同一 IP 下 Safari 从正常版切桌面 UA、系统版本 token 改变时仍是同一条；不同浏览器、换 IP 才会新建。旧版按完整 UA 拆出的多条记录在 v0.14.8 首次读取时自动合并，累计请求相加、首次取最早、最近取最新、可信标记保留任一，写回 version 3。面板显示浏览器/系统、IP、在线（最近 90 秒有请求）/离线、首次发现、最近活动、累计成功请求与最后方法/路径。
- **累计请求是什么**：`/` HTML、主 JS/CSS、图标、动态插件大包、API 与 WebSocket 每个成功穿过门禁的请求都加一，因此打开一次可能增加几十到几百；它不是登录次数，也不按流量字节统计。默认已改称「累计请求」，有设备记录时脚注解释。
- **哪些算登录**：Caddy `basic_auth` 拒绝记 401，插件将401单独归入失败尝试，只有越过门禁的下游请求（含 WebSocket 101）才成为已登录设备；失败尝试不记录提交的密码或地理位置。
- **新设备只提示一次**：第一次出现在本机名单中的设备 `trusted=false`；顶部汇总只留设备总数与在线数，另用一条克制的浅黄色提示「N 台新设备待确认」，不重复显示数量、不用大红告警、不重复按钮。确认不是本人时，可点这里的「更换密码并下线全部设备」打开换密表单，旧密码、`dshgate` 会话值和新签发 DSH cookie 一并失效；也可在对应设备行标为可信，提示随即消失。
- **可信标记**：确认是自己的手机后可点「标为可信」，本地 `$DSH_HOME/dsh-remote-access/devices.json` 保存 `trusted/trustedAt`；后续日志合并保留该标记。面板打开期间若出现新的未确认设备 ID，会弹通知「发现新的未确认设备：浏览器 · IP」。取消可信后该行重新显示「新设备」，顶部待确认提示回来。
- **失败登录默认折叠**：401 按 IP+浏览器/系统家族聚合 attempts/首末时间，只保留来源，不保存输入密码。公网扫描器或输错密码都会产生401，Caddy 本来就拒绝并保持门禁，属于预期噪声：界面只显示一行中性「N 次错误尝试已被密码拦截 · M 个来源」，默认不铺任何来源、不弹红色猜密码警告、不重复换密按钮。点开后才显示解释与前8个来源（每条可忘记），其余自动保留待清理。统计不是自动限速或封禁。
- **忘记记录与自动清理**：每台设备与每个失败来源都可点「忘记记录」，只删本机名单，不登出设备、不修改服务器；在线设备下一次请求仍会重新出现。自动保留设备记录 90 天/最多 200 台、失败来源 7 天/最多 100 个，旧记录在合并日志时清理。接口 `POST /sessions/forget {id,kind:"device"|"failure"}`。
- **数据最小化**：服务器日志是 Caddy 自己的 JSON access log，Caddy 默认隐藏 Cookie 与 Authorization，插件只解析 `remote_ip`、`User-Agent`、`ts`、`status`、`method`、`uri`，不读取或返回门禁 cookie、DSH cookie、密码或哈希。日志路径 `/var/log/caddy/dsh-remote-access-access.log`，2 MB 轮转保留 3 份、最长 168 小时；设备与失败名单只写本机 `devices.json`（version 2）。
- **部署**：新 `setup` 与 `rotate` 自动写入访问日志配置并创建 `/var/log/caddy` 权限；已配置的旧版本会显示「服务器尚未启用登录设备日志」，点「部署登录检测」会原密码、原门禁凭据只更新同版 Caddy 片段并平滑重载，不断现有登录。脚本在 `validate` 前后都创建/纠正日志文件属主与权限（caddy:caddy、600），避免 root 运行的 validate 留下 root 文件导致 caddy 服务退出；重载后最多等 20 秒确认 active 稳定，失败则回滚配置并恢复旧服务。接口为 `GET /dsh-remote-access/sessions`、`POST /sessions/trust {id,trusted}`、`POST /sessions/forget {id,kind}`、`POST /sessions/setup`，全部复用宿主登录鉴权。
- **安全边界**：IP+浏览器/系统家族是粗粒度审计指纹，不是密码学身份。同一 NAT 下同家族可能误合并、攻击者换 IP 或换浏览器会显示为新设备；因此 `trusted` 只用于区分提醒，不是单独的设备准入令牌，当前没有逐设备强制下线。真正强制所有已登录浏览器下线要靠换密轮换；轮换后本机可信名单保留用于未来辨识，属于本地审计偏好而不是有效登录凭据。强随机密码能显著降低猜中概率，但明文 HTTP 会暴露凭据与会话，公网长期使用应配域名 HTTPS；401 记录不是限速器或封禁系统。

### 三系统模拟真机（iOS / Android / HarmonyOS）

面板右侧只保留三台 2026 旗舰样本。v0.15.0 起外框完全由零依赖 CSS 重做：以公开规格为参考的哑光金属中框、屏幕外侧的连续黑玻璃圈、独立侧键与镜头、对应系统状态栏和很淡的壁纸；不引入任何机壳图片或字体请求。它们不是截图，也不是共用一套壳换名字。**连接后手机屏幕直接嵌入真实本机 DSH 页面**，不是仿造的聊天首页。

| 系统样本          | 型号与系统                                  | 屏幕公开规格                                  | 面板中的外观                                                                                      |
| ----------------- | ------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| iOS               | **iPhone 18 Pro Max · iOS 27**              | 6.9″ 超视网膜 XDR OLED、2868×1320、460 ppi    | 曜石黑铝金属圆角中框、96×28 灵动岛、9:41/信号条→Wi‑Fi→电池、雾蓝淡紫壁纸与细长手势条              |
| Android / HyperOS | **小米 18 Pro Max · Android 17 · 澎湃OS 4** | 6.9″ LTPO、2624×1208、419 ppi                 | Cosmic Blue 蓝银微曲中框、直屏、12px 中置前摄挖孔、09:41/5G/信号条/电池、暖金到冷青壁纸与短手势条 |
| HarmonyOS         | **华为 Mate 90 Pro Max · HarmonyOS 7.0**    | 6.9″ 双层 OLED 全彩灵珑屏、2848×1320、455 ppi | 玫瑰金/墨棕中框、四曲面边缘光、13px 中置挖孔、09:41/5G/信号条/电池、玫红到青色壁纸与较长手势条    |

逻辑视口仍为 440×956、436×947、438×945（约 2.17:1、约 2.17:1、约 2.16:1）；外框总边 11/9/10 逻辑 px（最外 5–6px 哑光金属 + 内层 4–5px 黑玻璃），外圆角 68/48/54 = 内圆角 57/39/44 + 总边，四边等宽同心。黑玻璃由屏幕元素的阴影画在边距内，只包住屏幕，不遮挡 iframe 内容。三台共用同一个舞台尺寸与 0.52 缩放，切换时预览卡不跳动；机型标签一行显示三台样本，下方元数据展示完整型号、系统版本与物理屏幕规格。

> **能做到哪一层**：外壳是零依赖纯 CSS 重绘的近似真机外观（非品牌官方产品图），屏幕内容是**本机真实 DSH 应用**。连接状态用同源 `<iframe src="/">` 按该机逻辑宽度（440/436/438px）加载本机 DSH；因此实际欢迎页、会话列表、输入框、插件弹窗和滚动都由 DSH 渲染，输入与点击操作的是本机同一 DSH 实例和真实会话。它不运行 iOS/Android/HarmonyOS 固件，也不是远端手机屏幕投屏；未开通时的登录表单仅用于预览填参。

- **机型切换**：iPhone 18 Pro Max、小米 18 Pro Max、Mate 90 Pro Max 三个标签一行排列，点击即切到对应 OS 外壳与 iframe 逻辑视口；连接时三台都镜像同一个真实 DSH 页面。
- **登录页**：用户名、密码是真实输入框，与左侧主表单双向同步；`type=password` 原生以圆点显示。点手机上的登录按钮：未填服务器时自动滚动并聚焦左侧「服务器地址」；填了服务器时按钮变成「开通并登录」，直接提交真实开通表单。配置有修改时显示「更新并登录」并走同一开通流程。
- **开通中**：显示“正在建立安全通道”的进度画面，无虚假可点控件。
- **已连接的真实页面**：`configured && tunnelAlive && 表单未修改` 时，手机屏幕卸载登录模拟并挂载 iframe `/`，加载期间显示加载遮罩；加载完成后的内容完全是本机 DSH。用户可以在 iframe 里用鼠标聚焦真实输入框、打字、点真实按钮；那里没有本地假消息、假回复或虚构绿色胶囊。首次使用或未配模型时出现 DSH 自己的引导弹窗，也属于真实页面。
- **连接详情**：连接状态下外层浏览器地址栏是可聚焦的真实按钮（`aria-haspopup=dialog`、`aria-expanded`），点击打开底部抽屉并自动聚焦关闭按钮；显示手机入口、登录用户、访问方式，「打开真实入口」在新标签打开实际远程链接并关闭抽屉。抽屉打开时 `Tab`/`Shift+Tab` 只在关闭按钮与真实入口之间循环；按 `Escape`、点关闭/遮罩或打开真实入口都会收起并把焦点还原到地址栏按钮。账号、提示、菜单等交互都由 iframe 内真实 DSH 处理。
- **离线页**：点「重新检测连接」会真实调用宿主 `remote_status` 探活并刷新面板状态。
- **鼠标/键盘反馈**：未开通的登录控件仍是真实 HTML `input/button`，与左侧表单同步；地址栏、机型标签可聚焦。连接后的真实输入框/按钮由 DSH 自己提供，实际 Chromium 已验证在 440×875 iframe 中加载 DSH、进入真实可编辑区域并接收键入。390px 面板宽度下切成单列，表单不横向溢出。

### 自动加入宿主信任列表

DSH 的 Host/Origin 栅栏只接受回环、监听地址与 `connection.trustedHosts`，而 Caddy 反代会保留原始 Host。新版面板在 `setup` 与 `rotate` 成功后，会通过宿主 `configEditor.editRow` 把当前入口 authority 并入 `connection.trustedHosts`：

- 已有列表项保留，只在末尾追加缺少的入口；已信任时不重复写配置。
- 默认端口写成裸主机名（如 `203.0.113.10` 或 `dsh.example.com`）；非默认端口写成 `host:port`。
- profile 未被 home patch 或命令行 overlay 覆盖、且宿主提供 `configEditor` 时，这一步自动完成，手机可直接访问。
- 自动写入失败时，面板会保留成功结果并提示“待加入”；可点「加入信任列表」重试，或按下面的手工步骤写入。

## 从空白电脑开始

以下按全新的 Windows 10/11 x64 电脑、PowerShell 编写；走 GitHub Release 安装包时不需要 Git。

1. **安装 Node.js 24.22.3**：从 <https://nodejs.org/dist/v24.22.3/node-v24.22.3-x64.msi> 下载安装，新开终端确认 `node -v` 与 `npm -v` 正常。

2. **安装 pnpm 与 DSH CLI**：

   ```powershell
   npm install -g pnpm@12.15.0
   npm install -g @deepseek-ai/dsh@0.3.0-rc.4
   pnpm -v
   dsh --version
   ```

   下载慢时两条安装命令都可追加 `--registry=https://registry.npmjs.org`。

3. **确认 SSH 客户端**：运行 `ssh -V`。缺失时用管理员 PowerShell 执行 `Add-WindowsCapability -Online -Name OpenSSH.Client~~~~0.0.1.0`。

4. **生成 SSH 密钥**：

   ```powershell
   New-Item -ItemType Directory -Force "$HOME\.ssh" | Out-Null
   ssh-keygen -t ed25519 -f "$HOME\.ssh\id_ed25519" -C "dsh-remote-station"
   Get-Content "$HOME\.ssh\id_ed25519.pub"
   ```

   密钥口令可回车留空，方便隧道后台免交互连接；也可以设置口令后自行加载 `ssh-agent`。复制输出的整行公钥。

5. **创建 VPS 并授权公钥**：选 Debian 12 或 Ubuntu 22.04/24.04，粘贴上一步公钥并确保 root 可免密登录；安全组入站放行 TCP `22`、`80`（HTTPS 再放行 `443`）。在本机验证：

   ```powershell
   ssh -o BatchMode=yes -o StrictHostKeyChecking=accept-new root@YOUR_VPS_IP "echo SSH_OK"
   ```

   必须直接输出 `SSH_OK`，全程不出现密码提示。插件安装 Caddy 需要 root 权限，这一步失败时先修好公钥或 root 登录配置。

6. **安装插件并重启 DSH**：

   ```powershell
   dsh plugin --profile web add https://github.com/cslkkl/dsh-remote-access/releases/download/v0.15.1/dsh-remote-station-0.15.1.tgz
   ```

   成功时输出包含 `+ dsh-remote-station 0.15.1`。若 PowerShell 提示禁止运行脚本，把命令里的 `dsh` 换成 `dsh.cmd`、`npm` 换成 `npm.cmd`。

7. **首次启动 DSH Web**：

   ```powershell
   mkdir "$HOME\dsh-workspace" -ErrorAction SilentlyContinue
   cd "$HOME\dsh-workspace"
   dsh web
   ```

   首次保持默认端口 `3080`。在打开的页面中可按提示继续；「设置 → 模型」里的 API Key 只影响对话能力，**开通手机访问本身不依赖模型**，可稍后再配。左侧栏应出现「远程访问」。

8. **看自动检测并补全表单**：点左侧「远程访问」，顶部「自动检测配置」会显示 OpenSSH、找到的本机密钥、本机 DSH 地址；生成过默认密钥时「SSH 私钥路径」已自动回填，无需照抄旧电脑路径。填入服务器地址后会自动检测免密 SSH、root、服务器系统与 Caddy 状态，按状态卡提示修正后再点「开通手机访问」。首次在服务器安装 Caddy 可能需要一两分钟，保持页面打开。

   | 字段            | 填写说明                                                                  |
   | --------------- | ------------------------------------------------------------------------- |
   | 服务器地址      | `YOUR_VPS_IP` 或 VPS 主机名，必填                                         |
   | SSH 用户 / 端口 | 默认 `root` / `22`，建议保持 root 以便安装 Caddy                          |
   | SSH 私钥路径    | 可选；使用第 4 步默认路径时留空；自定义路径填写绝对路径，面板会随状态保存 |
   | 访问域名        | 可选；填了自动走 HTTPS，留空先用 IP + HTTP                                |
   | 手机登录用户名  | 默认 `dsh`，可用字母、数字、点、下划线、短横线，1–32 位                   |
   | 手机登录密码    | 可选；留空自动生成 16 位随机密码，手填至少 8 位                           |

9. **保存一次性密码**：成功后结果卡会显示手机入口、用户名与自动生成的密码。密码只显示这一次，立即保存到密码管理器；同时面板会自动把入口加入宿主信任列表。
10. **手机登录**：关闭手机 Wi-Fi、改用移动网络打开结果卡里的 `http://YOUR_VPS_IP/`；浏览器弹出原生账号密码框时输入用户名与密码。登录后即可看到 DSH Web UI。

想用 HTTPS：先给域名添加 A 记录指向 VPS、确认 80/443 可达，再在面板的「访问域名」填入域名并点「更新并重新开通」。Caddy 会自动申请证书，面板自动信任该域名。

## 安装方式

### GitHub Release（推荐）

提供预打包产物，不需要构建权限，也不需要 clone 源码：

```bash
dsh plugin --profile web add https://github.com/cslkkl/dsh-remote-access/releases/download/v0.15.1/dsh-remote-station-0.15.1.tgz
```

**官方 DSH Desktop**：第一次先启动应用让它初始化 `%USERPROFILE%\.dsh\profiles\desktop`，完全退出后在应用内插件管理安装，或用 Desktop 随附的 `dsh.cmd`（把 `<DESKTOP>` 换成安装目录；已安装并加入 PATH 时直接用 `dsh`）：

```powershell
& "<DESKTOP>\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add https://github.com/cslkkl/dsh-remote-access/releases/download/v0.15.1/dsh-remote-station-0.15.1.tgz
```

桌面端必须用 `--profile desktop`；npm 全局 `dsh` 管理的是自己的 `web` profile，不会修改 Desktop 的托管 profile。Desktop 的 Host 回环端口是 OS 分配的随机值，Host 的 `webServer.getOrigin()` 会告知插件，隧道与状态自动使用本次实际端口，面板 API 的 `state.runtime` 返回 `{kind:"desktop",origin,localPort}`。

### Git 标签

需要本机已有 `git`，适合想跟随标签升级的用户：

```bash
dsh plugin --profile web add github:cslkkl/dsh-remote-access#v0.15.1
```

### 源码目录

```bash
git clone https://github.com/cslkkl/dsh-remote-access.git
dsh plugin --profile web add ./dsh-remote-access
```

Web 用 `web` profile 并重启 `dsh web` 刷新页面；官方 Desktop 用 `desktop` profile 并完全退出后重开应用。Client 清单在服务端启动时计算。面板入口不需要新会话；若继续使用对话工具，已有会话的工具表未必刷新，新开一个对话即可看到 `remote_access_*`。

> **名称提醒**：从 0.12.0 起本插件的包名是 `dsh-remote-station`。源码仓库仍为 `cslkkl/dsh-remote-access`；旧 npm 名 `dsh-remote-access` 是另一个项目（修改 webserver 监听地址），不要安装旧名。官方 npm `latest` 与 GitHub Release 均已上线 `0.15.1`（OIDC provenance），可直接 `dsh plugin --profile web add dsh-remote-station@0.15.1`。升级包名后须重启 DSH；原有 `$DSH_HOME/dsh-remote-access` 状态、`/dsh-remote-access/*` API、`remote_access_*` 工具与 Caddy 片段路径保留以兼容既有部署。

## 宿主信任配置

正常走面板时这一步自动完成。需要手工配置的情况：使用对话工具开通、宿主未提供 `configEditor`、或 profile 配置被 home patch / 命令行 overlay 覆盖导致自动写入失败。

编辑 `$DSH_HOME/profiles/web/cordis.patch.yml`（Windows 默认 `%USERPROFILE%\.dsh\profiles\web\cordis.patch.yml`），加入实际入口：

```yaml
- id: connection
  name: '@deepseek-ai/dsh-client-connection'
  config:
    trustedHosts:
      - YOUR_VPS_IP
      - your.example.com # 用域名时再保留这一行
```

已有同 `id` 的 `connection` 覆盖项时，只把地址并入它的 `trustedHosts`，保留既有配置。改完重启 `dsh web`。未加入信任列表时页面可能能打开，但 `/api` 返回 403，手机无法真正操作。

使用域名 + HTTPS 时，还要确认域名 A 记录指向 VPS、80/443 端口公网可达，且 Caddy 能完成 ACME 验证。中国大陆机房的未备案域名可能被链路拦截，需按服务器所在地与备案要求处理。

## 对话工具（可选）

面板是主要入口；下面的 agent 工具继续保留，适合批量操作、自动化与排障。工具调用需要已配置可用的模型。

| 工具                   | 作用                                                                                                                                                                                                            |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `remote_access_status` | 查状态：配置、隧道、服务器端口、手机入口；不修改任何配置                                                                                                                                                        |
| `remote_access_setup`  | 一键开通或更新：装 Caddy、生成哈希、写站点片段、建隧道；参数含 `vpsHost`、`sshUser`、`sshPort`、`sshKeyPath`、`domain`、`publicPort`、`passwordUser`、`password`。用对话工具开通后，按需手工加入 `trustedHosts` |
| `remote_access_stop`   | 主动断开隧道；本次 DSH 进程内不再自动重连，直到再次 `setup`、在面板重新开通或重启                                                                                                                               |
| `remote_access_rotate` | 更换登录密码并轮换全部凭据：必须传至少 8 位的新 `password`（需与旧密码不同），可同时传 `passwordUser`；旧密码、旧 cookie 与已登录设备随即失效                                                                   |

对新会话说：

```text
帮我开通手机访问，服务器是 YOUR_VPS_IP，SSH 用户 root。
```

不传密码时生成 16 位随机密码并只显示一次。也可以指定 `passwordUser` 与至少 8 位的 `password`。密码只经 SSH stdin 发给服务器上的 `caddy hash-password`，状态文件只保存 bcrypt 哈希。

`remote_access_status` 返回的旧版 `?k=` 入口可能包含密钥，仅应在可信对话中使用；面板 API 不返回这类旧入口链接。

## 自动运行与凭据有效期

- **随 DSH 启动**：`autoStart` 开启（默认）且已配置 VPS 时，插件加载会自动建立反向 SSH 隧道；隧道异常退出或本机缺少 `ssh` 时，错误会被接管并每 5 秒重试。关闭开关后本次 DSH 启动跳过自动连接，详见上文开关说明。
- **记住配置**：`setup` 或面板保存的 VPS、SSH 用户与端口、私钥路径、本机端口、域名、入口、密码哈希与 `autoStart` 写入 `$DSH_HOME/dsh-remote-access/remote-access.json`，重启后按开关决定是否自动重连，不必再次填写私钥路径。
- **进程守护**：`autoRestart` 开启时由独立 `supervisor.json`/后台进程监视 DSH；它不属于 OS 系统服务，不会随电脑开机自动出现，需先启动一次 DSH 让插件加载并布置守护。
- **凭据有效期**：外部 `dshgate` cookie 默认 30 天；反代注入的宿主 cookie 默认也签 30 天。到期后在面板重新点「更新并重新开通」续签；「更换密码」会换密码并重签。
- **状态文件**：只保存 bcrypt 哈希、宿主签名 cookie 与会话 cookie 随机值，不保存明文密码；仍属敏感文件，不要外传。
- **进程边界**：隧道随 DSH 进程生命周期，DSH 退出、电脑关机或睡眠时手机入口断开；隧道不是独立系统服务。

## 配置项

通常不用手工编辑：面板与 `remote_access_setup` 会把结果写入状态文件。需要固定初始值或修改高级项时，写进 profile 的 `cordis.patch.yml`：

```yaml
- id: dsh-remote-station
  name: dsh-remote-station
  config:
    vpsHost: 1.2.3.4 # 云服务器公网 IP 或域名
    sshUser: root
    sshPort: 22
    sshKeyPath: C:\Users\you\.ssh\id_ed25519
    localPort: 3080 # 本机 DSH Web，必须是明文 HTTP
    remotePort: 18080 # 服务器回环隧道端口（无需在安全组开放）
    scheme: http # 有域名可填 https（需同时填 domain）
    publicPort: 80
    domain: ''
    # 以下通常由 setup 或面板自动生成并写入状态文件：
    gateSecret: '' # 随机会话 cookie 值（不是 URL 密钥）
    passwordHash: '' # bcrypt 哈希；也可作为初始密码哈希种子
    passwordUser: dsh # 手机登录用户名
    cookieMaxAgeDays: 30 # 必须 ≤ 宿主 connection.cookieMaxAgeDays
    magpiePath: '' # 可选（Windows）：随 DSH 拉起的本机程序路径，默认关闭
```

> 宿主的 `connection.cookieMaxAgeDays` 默认 30；插件默认也为 30。签出的长期 cookie 超过宿主上限会静默 401。
> 插件只支持本机 DSH 走明文 HTTP（默认回环监听），公网 TLS 由 Caddy 终止；没有 `localScheme` 开关。

## 它替你做了什么

1. 检测服务器是否装了 Caddy，没有就从官方源安装（`apt-get`）。
2. 需要密码时，通过 SSH stdin 调用服务器上的 `caddy hash-password --algorithm bcrypt` 生成哈希，明文不落盘、不进命令行参数。
3. 从 `$DSH_HOME/.credentials.yaml` 读取宿主签名密钥，签一枚宿主认识的长期 cookie；反代注入该 cookie，手机侧只面对自己的登录密码。
4. **只写自己的站点片段** `/etc/caddy/dsh-remote-access.caddy`，主 `/etc/caddy/Caddyfile` 只追加一行 `import`，不会覆盖服务器上其它站点；旧版本插件生成的独占 Caddyfile 会自动迁移。
5. `caddy validate` 不通过则回滚配置并报错；原文件备份在 `/etc/caddy/.dsh-remote-access-backup/`。
6. 建立 `ssh -N -R 18080:127.0.0.1:3080` 反向隧道（远端只绑回环），探活并写入状态文件；之后随插件加载自动重连。
7. 面板开通或换密成功后，通过宿主 `configEditor.editRow` 自动把当前入口并入 `connection.trustedHosts`。

## 安全边界

- 登录密码等于那台电脑的远程操作权限；别外传、别存公共设备，建议至少 12 位并定期更换。只轮换 cookie 不能撤销浏览器缓存的 Basic 凭据，换密必须传入与旧密码不同的新 `password`。
- 没有域名时是明文 HTTP，账号密码和内容在公网不加密；有可公开解析的域名时配置 `domain` 走 HTTPS。
- 服务器安全组只放行 SSH 与对外 Web 端口；`18080` 只在回环，不需要放行。
- 手机丢失或密码泄露：在面板「更换密码」或调用 `remote_access_rotate`，传入新 `password`，旧密码与已登录设备全部失效。
- 面板的 `/dsh-remote-access/*` 接口使用宿主 Web 鉴权（未登录本机来源返回 401）；状态接口不返回 `gateSecret`、`passwordHash`、签名 cookie 或私钥文件内容。自动生成的明文密码只在 `setup` 的那一次响应里返回给当前已登录面板。
- 面板提交的明文密码只用于本次本机开通请求，不写日志、不写入状态文件；请求结束即释放。不要在公共屏幕或屏幕共享时输入密码。
- 状态文件与会话 cookie 按敏感文件保管；DSH 权限预设建议用 `workspace-write`，危险操作保留确认。
- 服务器改造需要 root 级 SSH 权限；先用一台可回滚的测试服务器验证更稳妥。
- DSH 入口的公网 IP、域名、私钥路径、状态文件、cookie 与 bcrypt 哈希都属于敏感信息，提交 issue 或贴日志前先脱敏。

## 已知边界

- 只支持 Debian/Ubuntu 系服务器（`apt-get` + Caddy 官方源），不覆盖其它 Linux 发行版或原生 Windows 服务器。
- 专属面板依赖 DSH Client 与 `webServer` 服务；官方 Desktop 内部同样提供。没有浏览器的 profile 仍可使用对话工具。Desktop 只实测官方 `0.4.0-rc.1` Windows x64，社区第三方桌面壳不在兼容承诺内。
- 手机预览是高保真外观壳＋真实本机 DSH 页面镜像；没有运行真实 iOS/Android/HyperOS/HarmonyOS 固件，也不是远端手机屏幕投屏。未开通的登录表单是模拟预览；连接后的 iframe 内输入/按钮直接作用于本机真实 DSH 会话。外层「连接详情 → 打开真实入口」打开实际远程链接；未开通阶段与「重新检测连接」只做表单/只读探活。
- 自动写入宿主信任列表依赖 `configEditor` 与未被更高层 patch 覆盖的 profile；不满足时仍需手工配置 `trustedHosts`。
- 单机单服务器一组连接参数；轮换密码或用户名通过面板或 `remote_access_rotate`（必须新密码）完成。
- 插件不在后台自动重签到期 cookie；插件不判断服务器所在地或域名备案状态。

## 手机首屏加载与优化

真实入口实测表明，慢主要发生在手机下载 DSH 的前端组件，而不是插件面板渲染：首屏 HTML 经 gzip 约几十 KB；两个合并插件 JS（包含本机已启用的全部 DSH/第三方插件）压缩后仍约 **7.1 MB + 6.1 MB**，经隧道首次传输可占几十秒，之后主应用才开始接管页面。普通空白等待会让手机看起来像卡死。

- **小肥鱼品牌加载页**：v0.14 起，HTML 到达后立即显示内联 CSS 的「小肥鱼」、DSH 品牌标与“正在游向你”。当前仅以最早网络原版蓝发鲸鱼少女参考图重新生成，不输入旧挥手稿：一手抬到脸旁开心张开五指挥手、一手端白饭鲸鱼小碗，保留鲸鳍耳、蓝色鲸尾、白蓝女仆风与精致Q版画风；挥手五指经放大逐指核对；压成640×640约54KB WebP data URI内嵌；不下载图片、字体或脚本（v0.14.10 曾试过 8 帧动图版，真机验收后 v0.14.11 回退静态，加载页的“活”由 CSS 浮动/气泡/波浪承担）。`#root` 出现真实按钮/输入/弹窗并稳定360ms后自动淡出（仅加载占位文字不会提前撤掉加载页）；15秒后追加慢网说明。只在顶层窄屏显示，宽屏和连接态真实镜像iframe自行移除；暗色与刘海安全区适配。开启系统“减弱动态效果”时只停浮动、气泡、波浪等装饰动效；加载条扫光属于功能性进度反馈，会以更缓的 linear 2.4s 继续移动，不会静止。参考与 CC BY-NC-SA4.0 条款见 `assets/ATTRIBUTION.md`。
- **SSH 隧道压缩**：新开的隧道使用 OpenSSH `-C`。Caddy 的 gzip 在反向隧道出口之后，因此隧道携带的是尚未压缩的原始 DSH JS；先压缩原始文本可减少本机上行到 VPS 的字节。已有隧道需重启 DSH（或断开后更新开通）才会换用新参数。
- **Caddy 出口压缩**：站点 `encode zstd gzip`；支持 zstd 的现代手机优先拿到更小响应，其余浏览器按 Accept-Encoding 自动回退 gzip。已有服务器需要重新点一次「部署登录检测」或更新开通让新片段生效。
- **浏览器缓存**：DSH 插件组合包带 `immutable` 长期缓存，同一手机回访通常不再走数 MB 下载；私有模式、清缓存、插件版本 rev 变化仍会重新下载。没域名的明文 HTTP 也更容易受运营商/浏览器策略影响，长期建议域名 HTTPS（同时获得 HTTP/2 多路复用）。
- **仍未消除的上限**：这条链路是“你的电脑上行 → SSH 隧道 → 手机网络”，首次冷加载仍取决于两端带宽与本机已启用插件数量。给手机更快的上行/Wi‑Fi、减少不必要插件或配置 HTTPS 都能缩短等待；加载页改善感知与品牌，不会把 13 MB 压缩包变成零字节。

## 旧手机内核的文件与 PDF 预览兼容

部分华为手机的 ArkWeb 内核落后于新版 Chrome：DSH 整页能打开，但工作区文本预览提示「文件资源服务不可用」，PDF 预览报 `getOrInsertComputed is not a function`。原因有两类：PDF 预览依赖的新标准 API 缺失，以及 `dsh-resource:` 这类非特殊 scheme 在旧内核上解析不出 `hostname`。

自 v0.15.1 起，插件在 Client 最顶部、模块注册之前带了一层特性探测兼容代码：

- **只补缺失，不覆盖原生**：`Map`/`WeakMap.getOrInsert*`、`Math.sumPrecise`、`RegExp.escape`、`Promise.try`/`withResolvers`、`Array.prototype.toReversed`、`AbortSignal.any`、`Uint8Array` 的 base64/hex 编解码，逐个检查存在性；现代浏览器保持原生实现，内核升级后自动退回。
- **只修 `dsh-resource:` 的空 hostname**：仅当探测到该 scheme 的 `hostname` 为空时修正此 getter；`https:`、其他自定义 scheme、`mailto:` 等无主机 URL 均不动。
- **PDF 的 blob module Worker**：PDF 在独立 module Worker 中渲染，主线程补丁进不去；只有确实补过 API 时，才对 `blob:` + `{type:'module'}` 的 Worker 包装一层，读取原源码并前置同一份可序列化兼容代码，再交回原生 Worker。读取失败、空源码或异常一律回退原 Worker；classic Worker、同源 Worker 不碰。
- **不改宿主**：全部在插件自己的 Client 内完成，不替换 DSH 源码、不注入页面脚本。

**适用范围**：只处理“DSH 主页面已经能打开，仅工作区文本或 PDF 预览失败”的旧手机内核。整页白屏、脚本语法不支持或 Worker 本身不可用属于内核过旧，请升级手机系统 WebView / 换用现代浏览器。更新插件后重启 `dsh web` 并刷新页面即可生效，无需新增配置。隔离 Chromium 的旧内核模拟（缺 13 个 API、`dsh-resource` 空 hostname）已验证文本与 PDF 恢复渲染、Worker 收到前置兼容层的新 blob；实体华为 ArkWeb 真机仍建议在对应手机上各点一次文本与 PDF 预览确认。

## 故障排查

| 现象                                                                                                        | 优先检查                                                                                                                                                                                                             |
| ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 左侧栏没有「远程访问」                                                                                      | 确认安装的是最新版（≥ `0.15.1`），重启 `dsh web` 后强制刷新页面；查看浏览器控制台是否有 Client 加载错误                                                                                                              |
| 旧华为手机能打开 DSH，但文本预览提示「文件资源服务不可用」或 PDF 报 `getOrInsertComputed is not a function` | 升级插件到 ≥ `0.15.1`，重启 `dsh web` 后刷新页面；兼容层会自动补齐缺失 API、修 `dsh-resource:` hostname 并包装 PDF 的 blob module Worker。若整页白屏或仍失败，升级手机系统 WebView / 换 Chrome，并记录控制台首条错误 |
| 面板打开后一直转圈或显示读不到状态                                                                          | 查看 Host 日志中 `/dsh-remote-access/state` 与 `webServer` 注册；确认 `/api` 可访问（403 时检查 `trustedHosts`）                                                                                                     |
| `dsh`、`pnpm` 或 `npm` 提示禁止运行脚本                                                                     | 改用 `dsh.cmd`、`pnpm.cmd`、`npm.cmd`；或新开终端确认 PATH                                                                                                                                                           |
| 安装时提示 `incompatible-version`                                                                           | 核对 `dsh --version` 为 `^0.3.0-rc.4`、Node 为 `^24.22.3` 或 `>=26.13.1`                                                                                                                                             |
| 开通失败在 SSH / 哈希步骤                                                                                   | 重跑 `ssh -o BatchMode=yes ... root@YOUR_VPS_IP "echo SSH_OK"`；确认 root 公钥登录与服务器出网正常                                                                                                                   |
| 开通成功但「宿主信任入口」显示待加入                                                                        | 面板点「加入信任列表」；看提示是否 configEditor 不可用或被 home patch 覆盖，按[宿主信任配置](#宿主信任配置)手写后重启                                                                                                |
| 新会话没有 `remote_access_*` 工具                                                                           | 安装后重启 `dsh web` 并新开对话；确认插件加载日志与 profile 选择。面板本身不依赖 agent 工具                                                                                                                          |
| 页面能打开但 `/api` 403、手机停在加载或空白                                                                 | `connection.trustedHosts` 是否包含实际访问的 IP/域名，修改后是否重启                                                                                                                                                 |
| 页面打不开、连接超时                                                                                        | 服务器安全组是否放行 `80`（HTTPS 放行 `443`）；Caddy 是否运行；本机网络或代理是否干扰移动网络                                                                                                                        |
| 面板虚拟手机显示暂时离线                                                                                    | 隧道进程未运行：在电脑上启动 `dsh web`，点面板「检测连接」或稍等自动重连                                                                                                                                             |
| 重启 DSH 后手机入口未恢复、状态显示自启动已关闭                                                             | 在面板顶部打开「随 DSH 启动自动连接」开关，开启会立即恢复；或点更新重新开通当前会话，开关仍保持关闭到下次启动                                                                                                        |
| DSH 意外退出后没有自动重启                                                                                  | 确认「DSH 退出后自动重启」开启且守护运行中；正常 Ctrl+C 退出按设计不重启；查看 `supervisor.json` 的 `lastError` / `nextRestartAt`，快速崩溃会退避最长 60 秒                                                          |
| 手机以前能用，现在跳到登录或 401                                                                            | cookie 默认 30 天到期，在面板重新「更新并重新开通」；或密码已用「更换密码」修改，用新密码登录                                                                                                                        |
| 自动生成的密码没保存                                                                                        | 在面板「更换密码」设置新的 `password`（至少 8 位、与旧密码不同），或让 agent 调用 `remote_access_rotate`                                                                                                             |
| 域名 HTTPS 申请证书失败                                                                                     | 域名 A 记录、80/443 公网可达、ACME 出网、机房备案策略；先用 IP + HTTP 验证链路                                                                                                                                       |
