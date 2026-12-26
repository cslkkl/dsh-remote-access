<div align="center">

<a href="https://github.com/cslkkl/dsh-remote-access/releases/latest">
  <img src="assets/hero.png" alt="dsh-remote-access：把本机 DSH 带进手机浏览器" width="920">
</a>

<h1>dsh-remote-access</h1>

<p>
  <a href="https://github.com/cslkkl/dsh-remote-access/actions/workflows/ci.yml"><img src="https://github.com/cslkkl/dsh-remote-access/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/cslkkl/dsh-remote-access/releases/latest"><img src="https://img.shields.io/github/v/release/cslkkl/dsh-remote-access.svg" alt="Latest release"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/DSH-%5E0.3.0--rc.4-0ea5e9.svg" alt="DSH ^0.3.0-rc.4"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2dd4bf.svg" alt="MIT License"></a>
  <a href="docs/ARCHITECTURE.md"><img src="https://img.shields.io/badge/runtime-0%20deps-34d399.svg" alt="Zero runtime dependencies"></a>
</p>

<p><b>DSH Web 与 Desktop 通用的远程访问面板：自动检测本机与服务器配置，填一次服务器信息，把电脑上的 DeepSeek Harness 带到手机浏览器。</b></p>

<p>
  在左侧栏打开「远程访问」，面板会先自动检测 OpenSSH、本机密钥、免密登录、服务器系统、Caddy 与隧道状态，并自动填好检测到的密钥路径。<br>
  填好 VPS 与登录方式后，面板自动配置 Caddy、密码门禁、反向 SSH 隧道，并把入口加入宿主信任列表。<br>
  右侧的「模拟真机」会实时映出当前填写内容与连接状态——鼠标就是手指：输入框、按钮、会话入口和连接详情都能直接点，还能切换 iPhone、小米与华为三台 2026 旗舰样本。
</p>

</div>

> **数据边界**　链路只经过你自己的电脑、自己的服务器和手机；SSH 私钥、DSH 签名密钥与登录哈希留在本机。面板接口复用宿主登录鉴权，状态响应不返回哈希、cookie 或私钥内容；项目不运营任何中转节点。

![DSH 专属远程访问面板：左侧填写服务器，右侧三系统模拟真机实时交互](assets/panel.png)

## 为什么是它

- **DSH Web / Desktop 同一面板**：左侧栏固定入口 + 独立主页面，继承宿主浅色/深色主题。已在 CLI Web `0.3.0-rc.4` 与官方 Desktop `0.4.0-rc.1`（Electron 44 / Node 24.22.3）实机验证；Desktop 每次启动的随机回环端口会自动作为隧道目标，无需手填。
- **自动检测配置，填前先体检**：打开面板自动发现本机 OpenSSH、`~/.ssh` 常用私钥与指纹并回填私钥路径；输入 VPS 后自动做只读预检：TCP/SSH 端口是否可达、key-only 免密登录、是否 root、服务器发行版、Caddy 是否已装、隧道端口是否监听、计划入口是否已受信任；失败直接给出对应修复提示。
- **三系统模拟真机，鼠标就是手指**：只保留三台最新旗舰样本——**iPhone 18 Pro Max / iOS 27**（6.9″ OLED、2868×1320、灵动岛）、**小米 18 Pro Max / Android 17 · 澎湃OS 4**（6.9″ LTPO、2624×1208、中置挖孔）、**华为 Mate 90 Pro Max / HarmonyOS 7.0**（6.9″ 双层 OLED、2848×1320、全彩灵珑屏）。每台都有自己的金属边框、壁纸色调、状态栏与浏览器地址栏形态；登录页用户名/密码是真实输入框，与左侧表单双向同步，点「开通并登录」触发真实表单；已连接后可点会话入口、输入发送演示消息、返回首页、打开「连接详情」抽屉并跳真实入口；离线可点「重新检测连接」。
- **填写一次即可开通**：自动生成 16 位密码、调用 Caddy 生成 bcrypt 哈希、安装并回滚校验 Caddy 配置、建立 SSH 反向隧道，还会把入口并入宿主 `connection.trustedHosts`。
- **可控的日常操作**：查看隧道、服务器端口与宿主信任状态；检测连接、断开隧道、更换密码；自动生成的密码只在开通结果中出现一次。
- **随 DSH 启动自动连接开关**：在「当前连接」卡片里一键切换并持久保存。开启时下次打开本机 DSH 自动拉起隧道；关闭后下次启动保持不连接，当前已在运行的隧道不变，可手动断开。再打开开关会立即恢复当前会话的托管连接。
- **DSH 意外退出后自动重启**：同一卡片提供第二个持久开关。开启后由脱离 DSH 生命周期的外部守护进程监视当前 DSH；Web 模式用原 Node/CLI 参数重新拉起 `dsh web`，Desktop 模式用同一官方可执行文件重新打开真实应用窗口并继承原 `DSH_HOME` 与 profile。被强制结束、崩溃或意外退出后自动恢复，面板显示守护状态与已重启次数；正常关闭窗口/Ctrl+C 留停止标记，不会又被拉起，快速崩溃指数退避。
- **已登录设备审计与新设备警告**：Caddy JSON 访问日志按来源 IP + User-Agent 聚合出每台通过手机入口认证的浏览器，显示客户端/系统、在线或离线、首次发现、最近活动、请求次数与最后路径。新设备默认标为「新设备待确认」，面板红色告警并给出「更换密码并下线全部设备」入口；确认是自己的设备后可标为可信，后续新出现的未知设备会自动警告。只读取访问日志，不读取 Cookie/Authorization，审计记录只保存在本机。
- **只用自己的服务器**：本机主动外连建立 SSH 反向隧道，服务器入口只绑回环；没有公共中转，也不把本机 DSH 端口暴露到公网。
- **零运行时依赖，Web 与桌面实机已验证**：纯 Node ESM 与原生 React 模块加载器，无编译步骤、无第三方运行包；页面与 WebSocket 在手机经自建服务器访问已跑通，官方 Desktop 实际进程也加载同一面板与虚拟手机。

## 快速开始

**你需要**：一台可 root 公钥免密登录的 Debian/Ubuntu VPS，安全组放行 TCP `22` 与 `80`，HTTPS 再加 `443`。DSH Web 需要 Node `^24.22.3` 或 `>=26.13.1`；插件声明兼容 DSH `^0.3.0-rc.4 || ^0.4.0-rc.1`，已在 Web `0.3.0-rc.4` 与官方 Desktop `0.4.0-rc.1` 实机验证。Desktop 自带运行时，不需要另装 Node。从空白电脑开始的完整步骤见[零基础部署指南](docs/GUIDE.md)。

### 1. 安装并重启

**DSH Web**：

```bash
dsh plugin --profile web add https://github.com/cslkkl/dsh-remote-access/releases/download/v0.10.0/dsh-remote-access-0.10.0.tgz
```

也可以安装 Git 标签：`dsh plugin --profile web add github:cslkkl/dsh-remote-access#v0.10.0`。

重启 `dsh web`，刷新页面；左侧栏会出现带图标的 **远程访问**。

**DSH Desktop**：先打开一次官方桌面应用初始化 `desktop` profile，然后完全退出；在应用内插件管理安装本 Release，或调用 Desktop 自带 CLI 安装（下面的 `<DESKTOP>` 换成实际安装目录）：

```powershell
& "<DESKTOP>\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add https://github.com/cslkkl/dsh-remote-access/releases/download/v0.10.0/dsh-remote-access-0.10.0.tgz
```

重新打开 Desktop，左侧栏同样出现 **远程访问**。Desktop 的 Host 回环端口由系统随机分配，面板状态会返回 `runtime.kind="desktop"` 与实际端口，隧道自动跟随，不写死 `3080`。

![在官方 DSH Desktop 0.4.0-rc.1 中打开的真实远程访问面板](assets/desktop-panel.png)

登录设备审计（展示用保留 IP 样例）：

![已登录设备审计：新设备告警、在线状态与可信标记](assets/audit-panel.png)

> [!NOTE]
> npm 公共仓库的同名包 `dsh-remote-access` 是另一个项目。本插件通过上面的 GitHub Release 或 Git 地址分发，不要用裸包名安装。

### 2. 在面板里填一次

打开左侧「远程访问」，先看「自动检测配置」的结果：SSH 缺失、密钥不存在、端口不可达、非 root 或免密失败都会直接提示。检测到默认私钥时路径会自动回填，然后按页面上的三步说明补全：

| 字段                  | 填什么                                                                  |
| --------------------- | ----------------------------------------------------------------------- |
| 服务器地址            | VPS 公网 IP 或主机名，必填                                              |
| SSH 用户 / 端口       | 默认 `root` / `22`；需要 root 权限安装 Caddy                            |
| SSH 私钥路径          | 检测到 `~/.ssh/id_ed25519` 等常用密钥时自动回填；也可手填自定义绝对路径 |
| 访问域名              | 可选；填了自动走 HTTPS，留空用 `http://IP`                              |
| 手机登录用户名 / 密码 | 用户名默认 `dsh`；密码留空自动生成 16 位随机密码                        |

继续修改地址、端口或密钥时，预检会自动重新运行。点 **开通手机访问**，面板显示进度，成功后给出手机入口、用户名和一次性随机密码；同时自动把入口加入宿主 `connection.trustedHosts`，并把私钥路径写入状态文件，重启后也能自动重连。

### 3. 用手机打开

手机浏览器打开面板显示的手机入口，输入登录用户名与密码即可进入 DSH。右侧三系统模拟真机在开通前可直接输入并点按钮开通；开通后可点会话入口、发送本地演示消息或从连接详情打开真实入口；隧道断开时显示离线状态并可点重新检测。屏幕内的会话回复只用于交互演示，不会发送到真实 DSH。

对话里的 `remote_access_*` 工具仍可使用，适合通过 agent 批量操作或排查问题。使用域名 HTTPS 时，把域名 A 记录指向 VPS 并在面板里填写域名即可。

## 安全边界

- 登录密码等同于这台电脑的远程操作权限；保存好自动生成的密码，建议随后用面板「更换密码」换成自己更强的密码。
- 手机丢失或密码泄露：在面板里更换密码，必须输入与旧密码不同的新密码；旧密码、旧 cookie 与已登录设备随即失效。
- 定期看「已登录设备审计」：只统计通过手机入口认证的浏览器，不显示本机直连。新设备默认红色告警，确认是自己的设备后才标记可信；不认识就立刻换密下线全部设备。IP+UA 只用于审计提醒，不是单独的设备令牌。
- 没有域名时是明文 HTTP，只适合在可信网络中做首次验证；长期使用建议配置域名与 HTTPS。
- 服务器安全组只放行 SSH 与对外 Web 端口；`18080` 只监听服务器回环，不需要开放。插件只支持 Debian/Ubuntu 服务器。
- 隧道随 `dsh web` 进程生命周期，DSH 退出即断；反代注入的宿主 cookie 默认 30 天，到期在面板重新开通即可续签。

完整字段说明、对话工具、架构边界与故障排查见[使用指南](docs/GUIDE.md)；认证与模块契约见[架构说明](docs/ARCHITECTURE.md)。

## 参与和文档

- 想改代码或补文档：先看[贡献指南](CONTRIBUTING.md)与[模块手册](lib/README.md)。
- 发现安全问题：按[安全策略](SECURITY.md)私下报告，别把真实密钥、登录哈希、cookie 或服务器地址贴进公开 issue。
- 维护者文档地图见 [AGENTS.md](AGENTS.md)。

<div align="center">

**[安装包](https://github.com/cslkkl/dsh-remote-access/releases/latest) · [使用指南](docs/GUIDE.md) · [问题反馈](https://github.com/cslkkl/dsh-remote-access/issues) · [贡献指南](CONTRIBUTING.md)**

[MIT](LICENSE) © cslkkl

</div>
