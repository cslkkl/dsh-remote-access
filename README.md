<div align="center">

<a href="https://github.com/cslkkl/dsh-remote-access/releases/latest">
  <img src="assets/hero.webp" alt="dsh-remote-station：把本机 DSH，安全带到手机。小肥鱼挥手欢迎" width="880">
</a>

<h1>dsh-remote-station</h1>

<p>
  <a href="https://github.com/cslkkl/dsh-remote-access/actions/workflows/ci.yml"><img src="https://github.com/cslkkl/dsh-remote-access/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://www.npmjs.com/package/dsh-remote-station"><img src="https://img.shields.io/npm/v/dsh-remote-station?label=npm&color=3b5bfd" alt="npm version"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/DSH-%5E0.3.0--rc.4%20%7C%7C%20%5E0.4.0--rc.1-2b7de9.svg" alt="DSH ^0.3.0-rc.4 || ^0.4.0-rc.1"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-26bfa6.svg" alt="MIT License"></a>
  <a href="docs/ARCHITECTURE.md"><img src="https://img.shields.io/badge/runtime-0%20deps-22a6b3.svg" alt="Zero runtime dependencies"></a>
</p>

<p><strong>用你自己的服务器，把电脑上的 DeepSeek Harness 安全带到手机浏览器。</strong></p>

<p>
  填一次服务器信息，自动完成 Caddy 密码门禁、反向 SSH 与宿主信任。<br>
  原生面板会检测环境、守护连接、展示真实的小肥鱼加载页，并告诉你哪些设备真的登录成功。
</p>

<p>
  <a href="#快速开始"><strong>立即安装</strong></a> ·
  <a href="#真实预览"><strong>真实预览</strong></a> ·
  <a href="docs/GUIDE.md"><strong>使用指南</strong></a> ·
  <a href="docs/AGENT-SETUP.md"><strong>交给 Agent 部署</strong></a> ·
  <a href="https://www.npmjs.com/package/dsh-remote-station"><strong>npm</strong></a>
</p>

</div>

> **你的链路，你的数据。** 只经过你的电脑、你的服务器和你的手机；项目不运营中转节点。SSH 私钥、DSH 签名密钥与登录哈希留在本机，接口响应不回传密码哈希、cookie 或私钥内容。

## 核心能力

- **Web 与 Desktop 同一面板** — 原生 DSH React 界面，继承主题与侧栏；在 Web `0.3.0-rc.4` 和官方 Desktop `0.4.0-rc.1` 实测。Desktop 随机回环端口自动跟随。
- **配置自己查，异常才出声** — 找 OpenSSH、密钥指纹并回填路径；只读预检 VPS、root、Caddy 与隧道。正常时界面只有一行就绪，不铺技术面板。
- **不是假手机** — 三款 2026 旗舰外观由纯 CSS 重做（无图片 / 无字体请求）：哑光金属中框、连续黑玻璃内圈、独立侧键与镜头、对应系统状态栏；连接后屏幕内加载**本机真实 DSH iframe**，欢迎页、会话、输入框与弹窗都是真的，鼠标可输入可点击。
- **旧手机内核也能看文件与 PDF** — 自带特性探测兼容层：旧华为 ArkWeb 等内核缺少 PDF 预览依赖的新标准 API 时按需补齐，`dsh-resource:` 解析不出 hostname 时只修这一种 scheme，PDF 的 blob module Worker 自动前置同一份补丁。现代浏览器不覆盖任何原生实现，不改 DSH 宿主。
- **一次开通，日常只管用** — 自动生成强密码、bcrypt、Caddy 片段校验与回滚、反向 SSH、宿主信任。可检测、断开、换密；面板顶部可一键开关「随 DSH 启动自动连接」（默认开启），也可在意外退出后自动拉起 DSH。
- **克制的安全审计** — 每台设备一行摘要，新设备只提示一次；可信/忘记与保留期齐全。401 公网扫描默认折叠为中性「已被密码拦截」，需要时展开，不拿无关噪声吓人。
- **为手机首屏做的细节** — SSH 隧道先压缩原始页面与 JS，Caddy 出口优先 zstd、保留 gzip；零请求的小肥鱼加载页陪到大包下载完、真实控件稳定渲染才退场。
- **自托管，零运行时依赖** — 纯 Node ESM 与原生 React bundle，无第三方运行包、无编译步骤、无公共中转。完整边界见[使用指南](docs/GUIDE.md)。

## 真实预览

桌面侧栏里的原生面板：左边填服务器，右边直接看本机 DSH。

<img src="assets/panel.png" alt="DSH 远程访问面板：极简表单与三款纯 CSS 2026 旗舰外观预览" width="900">

<p align="center">
  <img src="assets/boot-screen.png" alt="小肥鱼品牌加载页：挥手抱饭碗" width="230">
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src="assets/live-mirror.png" alt="连接后手机框内加载真实本机 DSH 页面" width="230">
</p>

<p align="center"><sub>左：手机首次打开的「小肥鱼」加载页。右：连接后手机框内是本机真实 DSH，不是仿造聊天。两图来自隔离实例。</sub></p>

登录设备审计把新设备、在线状态与正常被拦截的扫描噪声分开，默认只呈现需要你看的东西（保留 IP 合成数据）：

<img src="assets/audit-panel.png" alt="紧凑的设备与失败登录审计面板" width="760">

## 快速开始

**准备**：一台 Debian / Ubuntu VPS，允许 `root` 公钥免密 SSH，安全组放行 TCP `22`、`80`（使用 HTTPS 再放行 `443`）。DSH Web 需 Node `^24.22.3 || >=26.13.1`；官方 Desktop 自带运行时。兼容 DSH `^0.3.0-rc.4 || ^0.4.0-rc.1`。

### DSH Web

```bash
dsh plugin --profile web add dsh-remote-station@0.15.1
```

官方 npm `latest` 与 GitHub [v0.15.1](https://github.com/cslkkl/dsh-remote-access/releases/tag/v0.15.1) 均已上线；npm 包带 GitHub Actions OIDC 发布的 provenance。不固定版本可省略 `@0.15.1`；也可用 [Release tarball](https://github.com/cslkkl/dsh-remote-access/releases/download/v0.15.1/dsh-remote-station-0.15.1.tgz) 或 Git 标签 `github:cslkkl/dsh-remote-access#v0.15.1`。安装后重启 `dsh web` 并刷新，打开左侧 **远程访问**。

### 官方 DSH Desktop

先启动一次应用初始化 `desktop` profile 并完全退出；用应用内插件管理安装，或调用 Desktop 随附 CLI（`<DESKTOP>` 换成安装目录）：

```powershell
& "<DESKTOP>\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add https://github.com/cslkkl/dsh-remote-access/releases/download/v0.15.1/dsh-remote-station-0.15.1.tgz
```

重开 Desktop，左侧同样出现 **远程访问**。

### 面板里填什么

| 字段              | 说明                                                                       |
| ----------------- | -------------------------------------------------------------------------- |
| 服务器地址 / SSH  | VPS 公网 IP 或主机名；默认 `root`、端口 `22`，需要 root 安装 Caddy         |
| SSH 私钥路径      | 找到 `~/.ssh/id_ed25519` 等常用密钥时自动回填                              |
| 访问域名（可选）  | 填了自动走 HTTPS；留空用 `http://IP`，长期公网使用建议 HTTPS               |
| 手机用户名 / 密码 | 用户名默认 `dsh`；密码留空自动生成 16 位随机密码，只在当次开通结果显示一次 |

点 **开通手机访问**，用手机打开显示的入口和一次性密码。已有旧配置升级后，在审计卡点 **部署登录检测**；对话里的 `remote_access_*` 工具可供 Agent 自动化与排障。

> **包名说明**　0.12.0 起包名为 `dsh-remote-station`，源码仓库地址仍是 `cslkkl/dsh-remote-access`。旧 npm 名 `dsh-remote-access` 是另一个项目。已有配置、API 路径、工具名与 Caddy 片段兼容保留。

## 安全边界

- **密码是主认证，HTTPS 是主通道。** 手机丢失或发现陌生已登录设备，立即换密；旧密码、cookie 与全部已登录设备一起失效。无域名时的 HTTP 是明文传输，只适合可信网络验证，公网长期使用请配域名 HTTPS。
- **可信设备只是本地提醒分类。** 当前没有独立设备令牌或单设备踢下线；公网扫描的 401 已被 Caddy 拒绝，默认折叠显示，不自动限速/封禁。强且唯一的随机密码＋HTTPS 才是主防线。
- **界面与能力的边界。** 三种手机是“高保真外观壳＋真实本机 DSH 页面镜像”，不运行真实手机固件，也不是远端手机屏幕投屏；未开通登录表单仅模拟预览。守护进程不是 OS 服务。旧手机内核兼容只覆盖“DSH 整页已能打开、工作区文本或 PDF 预览失败”的情况；整页白屏、脚本语法错误或 Worker 不可用不在兼容层范围，需升级系统 WebView 或换现代浏览器。
- **素材许可。** 小肥鱼由网络原版参考图经生图 MCP 重新生成，挥手五指已核对；参考仓库声明 **CC BY-NC-SA 4.0**，详见 [美术来源与许可](assets/ATTRIBUTION.md)。代码 MIT 不覆盖该美术，商业发行前请评估授权或替换素材。

完整部署、排障与维护见[使用指南](docs/GUIDE.md)；模块契约与设计理由见[架构说明](docs/ARCHITECTURE.md)。

## 给不同角色

- **新用户** → [使用指南](docs/GUIDE.md)：从空白电脑开始、面板、审计、HTTPS 与排障。
- **想自动化部署** → [Agent 部署手册](docs/AGENT-SETUP.md)：可直接交给客户侧 Agent，按清单自行探测、开通、验证、交付与处理失败。
- **贡献者 / 维护者** → [贡献指南](CONTRIBUTING.md) · [模块手册](lib/README.md) · [维护索引](AGENTS.md) · [安全策略](SECURITY.md)。

<div align="center">

**[GitHub Release](https://github.com/cslkkl/dsh-remote-access/releases/latest) · [npm](https://www.npmjs.com/package/dsh-remote-station) · [使用指南](docs/GUIDE.md) · [问题反馈](https://github.com/cslkkl/dsh-remote-access/issues) · [贡献指南](CONTRIBUTING.md)**

[MIT](LICENSE) © cslkkl

</div>
