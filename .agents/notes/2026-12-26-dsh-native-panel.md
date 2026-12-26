# 决策：用 DSH 原生主面板承载开通与实时虚拟手机（2026-12-26）

状态：生效

## 问题

0.2 只有 Host 工具，使用者要在对话里让 agent 代填服务器信息，也不知道填完后手机界面是什么样。
0.3 需要让普通用户在 DSH 里填一次就能用，并能直观看到不同手机尺寸下的入口状态。

## 决策

- Client 在 `sidebar.panellist` 注册固定入口，同时在 root 作用域 `main` 用同名 key 注册整页 React 面板；样式只用 DSH 主题 token，文案走 Client locale 中英词典。
- Host 通过可选 `inject(['webServer'])` 注册受宿主 `auth: 'required'` 保护的 `/dsh-remote-access/*` API；操作直接调用既有工具 execute，状态单独输出脱敏快照。
- 面板 `setup` / `rotate` 成功后用宿主 `configEditor.editRow` 幂等追加 `connection.trustedHosts`；失败时保留结果并给出待加入状态与手工路径。
- 虚拟手机不嵌 iframe、不读取真实设备：用同一份 React 表单与连接状态实时渲染登录、开通中、已连接 DSH 首页或离线四种画面，支持四种屏幕规格。
- 0.4 在表单顶部加入自动检测：Host `/preflight` 只读发现本机 OpenSSH、默认私钥与 `.pub` 指纹、实际 DSH 端口，以及 VPS 的 TCP、免密登录、root、发行版、Caddy 与隧道监听状态；Client 防抖并在输入变化时取消旧请求，自动回填密钥路径，失败给出对应修复提示。
- 0.5 把虚拟手机升级为“鼠标即手指”的可交互模拟器：去掉 `role=img`/`aria-hidden`，登录输入与主表单双向同步、按钮可提交真实开通；已连接后继续/新建会话、回车/发送、返回和连接详情抽屉全部可点，消息明确标注仅本地演示并自动回复免责声明，抽屉里的真实入口跳到实际新标签页。没有引入 iframe 或真实会话调用。
- 0.6 在「当前连接」加持久开关 `autoStart`（默认 true）：开启时随 DSH 启动自动拉隧道，关闭只改变未来启动、不强制断当前隧道；下次启动关时跳过 `autoTunnel` 且 `autoReconnect=false`。重新开启立即恢复托管连接；人工 `setup` 仍可为当前会话临时开通且不修改开关。
- 0.7 加 `autoRestart`（默认 false）与独立 `lib/supervisor.js`：Host 用 detached 隐藏后台进程监视当前 DSH PID，意外退出后以相同 Node/CLI 参数重启；正常清理写停止标记，避免 Ctrl+C 后又被拉起。通过 `supervisor.json` 汇报 PID/重启次数/退避。关闭只停守护，不强杀当前 DSH。隔离实测强制结束父 DSH 后新 PID 以原参数启动，停止标记后不再重启。
- 0.8 适配官方 DSH Desktop 0.4.0-rc.1：ENGINES 扩为 `^0.3.0-rc.4 || ^0.4.0-rc.1`。Desktop Host 是官方 exe 的 Electron RunAsNode 子进程（`process.ppid` 为 GUI 主进程），每次启动随机回环端口，`getOrigin()` 自动覆盖隧道 `localPort`。守护 desktop 模式用同一 exe 的 RunAsNode 跑 supervisor，监视 GUI 主进程，重启时移除 `ELECTRON_RUN_AS_NODE` 且 `windowsHide:false` 恢复真实窗口。官方签名安装器解出到临时目录的隔离实测覆盖真实面板、虚拟手机鼠标交互、强制退出后新主进程/窗口/Host 恢复、正常关闭不再拉起；正式发布包需再次打包验证。
- 0.9 把虚拟手机收敛为三台 2026 旗舰真机样本：iPhone 18 Pro Max（iOS 27，6.9″ 2868×1320，暖钛中框+更小灵动岛）、小米 18 Pro Max（Android 17·澎湃OS 4，6.9″ 2624×1208，蓝银直边+中置挖孔）、华为 Mate 90 Pro Max（HarmonyOS 7.0，6.9″ 2848×1320，玫瑰金/深棕中框+中置挖孔）。规格参考 Apple 技术规格、小米台湾规格/发布报道、华为官网规格；不声称运行真实固件，只做零依赖高保真外观/状态栏/地址栏/壁纸/触控模拟。三台沿用同一可交互状态机，标签压到一行。
- 0.10 加已登录设备审计：不替换 basic_auth/dshgate 认证，只在 Caddy 站点加 JSON access log，旁路读取并聚合越过401门禁的 remote_ip+UA。本机 devices.json 保留 firstSeen/lastSeen/requests/trusted；新设备红警及新 ID 通知；rotate 仍是强制所有设备下线的唯一机制，trusted 只分类告警不是认证令牌。既有状态通过 /sessions/setup 平滑更新片段，不改密码/门禁值。Caddy 2.11.9 validate 新配置通过。
- Client 是不依赖构建的纯 JS 模块加载器 bundle，只 `require('react')`；状态文件新增保存 `sshKeyPath` 与 `localPort`，确保面板填的自定义私钥重启后仍生效。

## 替代方案（强制）

- **只在设置页放配置表单**：入口隐蔽，普通用户找不到；不提供虚拟手机与运行状态操作。否定。
- **Host 另起独立 HTML 页面或 iframe**：拿不到宿主主题 token、locale 与浅/深切换，还绕开 React slot 生命周期。否定。
- **做真实 iframe 投屏 / 远程桌面**：会把整份 DSH UI 在面板里再启动一遍，带来重复连接、认证与性能问题；也无法随表单草稿实时变化。改成状态驱动的同构预览。否定。
- **虚拟手机用静态截图**：无法映出用户输入的地址、HTTPS、用户名、密码与在线/离线变化；改成实时组件。否定。
- **面板另写一套 SSH / Caddy 逻辑**：与工具路径漂移，测试面翻倍；改调同一 execute。否定。
- **引入 esbuild / TSX 构建链**：当前只有一个 Client 文件，手写原生 React 足够且保留零构建、零运行依赖；等规模增长再评估。否定。

## 影响

- 收益：安装后无需模型即可在面板开通；自动信任、一次性密码结果与实时手机预览都可见；对话工具仍可自动化。
- 代价：Client bundle 手写 `React.createElement` 较冗长；改 UI 必须重启 DSH 并在真实页面回归。自动信任依赖宿主的 `configEditor` 与 profile 层未被覆盖。
- 边界：虚拟手机是实时状态预览，不是真实手机投屏；主面板只在带 Web Client 的 profile 出现。
