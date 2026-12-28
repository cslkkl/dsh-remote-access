<div align="center">

<a href="https://github.com/cslkkl/dsh-remote-access/releases/latest">
  <img src="assets/hero.png" alt="dsh-remote-station：把本机 DSH 带到手机浏览器" width="920">
</a>

<h1>dsh-remote-station</h1>

<p>
  <a href="https://github.com/cslkkl/dsh-remote-access/actions/workflows/ci.yml"><img src="https://github.com/cslkkl/dsh-remote-access/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/cslkkl/dsh-remote-access/releases/latest"><img src="https://img.shields.io/github/v/release/cslkkl/dsh-remote-access.svg" alt="Latest release"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/DSH-%5E0.3.0--rc.4%20%7C%7C%20%5E0.4.0--rc.1-0ea5e9.svg" alt="DSH ^0.3.0-rc.4 || ^0.4.0-rc.1"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2dd4bf.svg" alt="MIT License"></a>
  <a href="docs/ARCHITECTURE.md"><img src="https://img.shields.io/badge/runtime-0%20deps-34d399.svg" alt="Zero runtime dependencies"></a>
</p>

<p><b>DSH Web 与 Desktop 通用远程访问插件：用你自己的服务器，把电脑上的 DeepSeek Harness 带到手机浏览器。</b></p>

<p>
  原生侧栏面板自动检测本机 SSH、密钥、服务器与隧道配置，一键完成 Caddy 密码门禁、反向 SSH 与宿主信任。<br>
  自带三台真机外观样本与登录设备审计：连接后手机框内加载**本机真实 DSH 页面**，鼠标即手指；谁成功登录、谁在猜密码，都能在面板里看到。
</p>

</div>

> **数据边界**　链路只经过你的电脑、你的服务器和手机；SSH 私钥、DSH 签名密钥与登录哈希留在本机。状态响应不返回哈希、cookie 或私钥内容；项目不运营中转节点。

![DSH 远程访问面板与三系统模拟真机](assets/panel.png)

手机首次打开、还在穿过隧道加载应用时，先显示自包含的「小肥鱼」品牌加载页（只以最早网络原版鲸鱼少女为参考重新生成，不沿用旧挥手稿；生图 MCP 生成一手端白饭、一手张开五指挥手的姿势；内嵌 WebP 零额外请求，应用就绪自动淡出）：

<img src="assets/boot-screen.png" alt="DSH 手机端小肥鱼品牌加载页" width="290">

连接状态下，右侧手机屏幕不是假首页，而是实际本机 DSH 应用（截图来自隔离真实实例）：

![手机框内加载本机真实 DSH 页面，保留 IP 的测试样例](assets/live-mirror.png)

## 核心能力

- **DSH Web / Desktop 同一面板**：在真实 Web `0.3.0-rc.4` 与官方 Desktop `0.4.0-rc.1` 验证；Desktop 系统分配的随机回环端口自动跟随，无需手写端口。
- **自动检测配置**：发现本机 OpenSSH、常用私钥与 SHA256 指纹并回填路径；输入 VPS 后只读预检 TCP、免密登录、root、系统、Caddy、隧道与宿主信任，失败给修复提示。
- **三系统真机外观 + 本机 DSH 实景镜像**：iPhone 18 Pro Max / iOS 27、小米 18 Pro Max / Android 17·澎湃OS 4、华为 Mate 90 Pro Max / HarmonyOS 7.0；各有物理比例、中框、挖孔/灵动岛、状态栏与壁纸。**连接后手机屏幕通过同源 iframe 按该机 440/436/438px 逻辑宽度加载真实本机 DSH 页面**——实际欢迎页、会话侧栏、输入框与弹窗都由 DSH 自己渲染，可用鼠标真实输入/点击；点外层地址栏打开连接详情。只有未开通时的登录表单是用于预览填参的模拟界面。
- **填一次即可开通与日常控制**：自动生成 16 位密码、bcrypt、自建 Caddy 片段与回滚校验、反向 SSH 隧道、自动宿主信任；可检测、断开、换密。持久开关控制「随 DSH 启动自动连接」和「意外退出自动重启守护」；Desktop 重启会恢复可见窗口。
- **紧凑的设备与失败审计**：每台设备一行显示浏览器/系统、IP、在线/可信、最近活动与累计请求，可标可信或忘记；只有一条克制的「新设备待确认」提示，确认后消失。401 扫描/输错记录折叠为中性一行「错误尝试已被密码拦截」，默认不铺失败来源，展开才看前 8 个。同 IP 同 Safari 家族合并；需要时仍可一键换密下线全部设备。
- **只用自己的服务器、零运行时依赖**：纯 Node ESM 与原生 React bundle；无第三方运行包、无编译步骤、无公共中转。审计与模拟真机的能力边界见[使用指南](docs/GUIDE.md)。
- **手机首屏加载更快**：反向隧道开启 SSH 压缩，原始页面与 JS 在离开电脑前先压缩；Caddy 出口优先 zstd、保留 gzip。启动加载页内联在首屏 HTML 里，品牌画面不等任何插件资源。

登录设备审计（合成展示数据，保留 IP）：

![精简后的设备审计：单行设备摘要、新设备提示一次、失败尝试默认折叠](assets/audit-panel.png)

## 快速开始

**准备**：Debian/Ubuntu VPS，可 root 公钥免密 SSH，安全组放行 TCP `22` 与 `80`（HTTPS 再放行 `443`）。DSH Web 需 Node `^24.22.3 || >=26.13.1`；官方 Desktop 自带运行时。兼容范围 `^0.3.0-rc.4 || ^0.4.0-rc.1`。

### DSH Web

```bash
dsh plugin --profile web add https://github.com/cslkkl/dsh-remote-access/releases/download/v0.14.6/dsh-remote-station-0.14.6.tgz
```

GitHub [v0.14.6](https://github.com/cslkkl/dsh-remote-access/releases/tag/v0.14.6) 已上线；官方 npm `latest` 当前仍为 `0.14.5`，v0.14.6 待完成写操作二次授权后发布，届时可用 `dsh plugin --profile web add dsh-remote-station@0.14.6`。也可用 Git 标签：`dsh plugin --profile web add github:cslkkl/dsh-remote-access#v0.14.6`。重启 `dsh web` 并刷新，打开左侧 **远程访问**。

### 官方 DSH Desktop

先启动一次应用初始化 `desktop` profile，完全退出；用应用内插件管理安装，或调用 Desktop 自带 CLI（`<DESKTOP>` 换成安装目录）：

```powershell
& "<DESKTOP>\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add https://github.com/cslkkl/dsh-remote-access/releases/download/v0.14.6/dsh-remote-station-0.14.6.tgz
```

重开 Desktop，左侧同样出现 **远程访问**。

### 面板里做什么

| 字段              | 说明                                                               |
| ----------------- | ------------------------------------------------------------------ |
| 服务器地址 / SSH  | 默认 `root`、端口 `22`；需要 root 安装 Caddy                       |
| SSH 私钥路径      | 检测到 `~/.ssh/id_ed25519` 等常用密钥时自动回填                    |
| 访问域名          | 可选；填写自动走 HTTPS，留空用 `http://IP`                         |
| 手机用户名 / 密码 | 用户名默认 `dsh`；密码留空生成 16 位随机密码，只在开通结果出现一次 |

点 **开通手机访问**，成功后用手机打开面板显示的入口和一次性密码。已有旧配置升级后，在「已登录设备审计」点 **部署登录检测** 启用日志。对话里的 `remote_access_*` 工具仍可供 agent 自动化与排障。

> **包名**：从 0.12.0 起包名为 `dsh-remote-station`，源码仓库地址仍是 `cslkkl/dsh-remote-access`。旧 npm 名 `dsh-remote-access` 是另一个项目，别与本站混淆。已有本地链接安装的远程配置、API 路径与工具名继续兼容；升级到新包名后需要重启 DSH。

## 安全边界

- 密码等同远程操作权限；手机丢失或发现陌生设备，立即在面板更换更强的新密码，让旧密码、cookie 与全部已登录设备失效。
- 审计中的 `可信设备` 仅是本机告警分类，不是独立身份令牌；当前没有逐设备强制下线。401 折叠记录只说明 Caddy 已拒绝错误凭据，不是自动限速/封禁；公网入口仍应优先配置域名 HTTPS。
- 没有域名时是明文 HTTP，只适合可信网络首次验证；长期使用请配置域名 HTTPS。
- 模拟真机是“高保真外观壳 + 真实 DSH 页面镜像”，不运行真实手机系统固件，也不是远程手机屏幕投屏；连接后交互的是本机同一 DSH 应用和真实会话，未开通的登录表单仅为模拟预览。守护进程不是 OS 服务。

完整部署、Desktop 安装、审计维护与排障见[使用指南](docs/GUIDE.md)；认证/模块契约见[架构说明](docs/ARCHITECTURE.md)。

## 参与和文档

- 改代码或补文档：先看[贡献指南](CONTRIBUTING.md)与[模块手册](lib/README.md)；维护索引见 [AGENTS.md](AGENTS.md)。
- 让另一个 Agent 代部署：把 [Agent 部署手册](docs/AGENT-SETUP.md) 交给它，内含环境清单、自行探测与向用户索取信息、开通/验证/排障/交接格式。
- 发现安全问题：按[安全策略](SECURITY.md)私下报告，别在公开 issue 贴真实密钥、哈希、cookie 或服务器地址。
- 加载页「小肥鱼」插画仅由网络原版参考重新生成，挥手五指经放大核对；[美术来源与许可](assets/ATTRIBUTION.md)记录参考来源、作者署名、生成过程与 CC BY-NC-SA 4.0 条款。

<div align="center">

**[安装包](https://github.com/cslkkl/dsh-remote-access/releases/latest) · [使用指南](docs/GUIDE.md) · [问题反馈](https://github.com/cslkkl/dsh-remote-access/issues) · [贡献指南](CONTRIBUTING.md)**

[MIT](LICENSE) © cslkkl

</div>
