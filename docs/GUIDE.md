# dsh-remote-access 使用指南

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

| 必需               | 说明                                                                                                                                    |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| 一台云服务器       | Debian/Ubuntu，能 SSH 登录（安装脚本走 `apt-get`，需要 root 权限）                                                                      |
| SSH 免密           | 本机公钥已加入服务器 `~/.ssh/authorized_keys`，隧道以 `BatchMode=yes` 启动                                                              |
| 本机运行 `dsh web` | 插件装进该 profile，并由 DSH 启动时加载                                                                                                 |
| Node 与 DSH 版本   | Node 满足 DSH 自身要求（DSH 0.3.0-rc.4 要求 `^24.22.3` 或 `>=26.13.1`）；插件要求 DSH `^0.3.0-rc.4`，已在 0.3.0-rc.4 验证；零运行时依赖 |

| 可选                 | 说明                                                           |
| -------------------- | -------------------------------------------------------------- |
| 已解析到服务器的域名 | `domain` 填域名后走 HTTPS，Caddy 自动向 Let's Encrypt 申请证书 |
| 没有域名             | 用 `http://服务器IP`，全程明文传输，只适合自己可信网络         |

> 每个使用者都需要**自己的**服务器和 SSH 权限；插件负责把配置、隧道、认证自动化，不提供公共中转服务器。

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
   ssh-keygen -t ed25519 -f "$HOME\.ssh\id_ed25519" -C "dsh-remote-access"
   Get-Content "$HOME\.ssh\id_ed25519.pub"
   ```

   密钥口令可回车留空，方便隧道后台免交互连接；也可以设置口令后自行加载 `ssh-agent`。复制输出的整行公钥。

5. **创建 VPS 并授权公钥**：选 Debian 12 或 Ubuntu 22.04/24.04，粘贴上一步公钥并确保 root 可免密登录；安全组入站放行 TCP `22`、`80`（HTTPS 再放行 `443`）。在本机验证：

   ```powershell
   ssh -o BatchMode=yes -o StrictHostKeyChecking=accept-new root@YOUR_VPS_IP "echo SSH_OK"
   ```

   必须直接输出 `SSH_OK`，全程不出现密码提示。插件安装 Caddy 需要 root 权限，这一步失败时先修好公钥或 root 登录配置。

6. **安装插件**：

   ```powershell
   dsh plugin --profile web add https://github.com/cslkkl/dsh-remote-access/releases/download/v0.2.1/dsh-remote-access-0.2.1.tgz
   ```

   成功时输出包含 `+ dsh-remote-access 0.2.1`。若 PowerShell 提示禁止运行脚本，把命令里的 `dsh` 换成 `dsh.cmd`、`npm` 换成 `npm.cmd`。

7. **配置宿主信任入口**：打开 `%USERPROFILE%\.dsh\profiles\web\cordis.patch.yml`，按[宿主信任配置](#宿主信任配置)加入 `YOUR_VPS_IP`（有域名时一并加入）。漏掉这一步时页面可能能打开，但 `/api` 返回 403。
8. **首次启动 DSH Web**：

   ```powershell
   mkdir "$HOME\dsh-workspace" -ErrorAction SilentlyContinue
   cd "$HOME\dsh-workspace"
   dsh web
   ```

   首次保持默认端口 `3080`。在打开的页面中：进入「设置 → 模型」填入 DeepSeek 或其他提供方的 API Key；添加并选择工作区；随后保持终端与 DSH 进程运行。

9. **让 agent 开通**：**新开一个对话**，输入：

   ```text
   帮我开通手机访问，服务器是 YOUR_VPS_IP，SSH 用户 root。
   ```

   模型须已配置好，因为这一步由 agent 调用 `remote_access_setup`。首次在服务器安装 Caddy 可能需要几分钟。

10. **手机登录**：关闭手机 Wi-Fi、改用移动网络打开 `http://YOUR_VPS_IP/`；浏览器弹出原生账号密码框时输入用户名 `dsh` 与上一步只显示一次的 16 位随机密码。登录后即可看到 DSH Web UI。

## 安装方式

### GitHub Release（推荐）

提供预打包产物，不需要构建权限，也不需要 clone 源码：

```bash
dsh plugin --profile web add https://github.com/cslkkl/dsh-remote-access/releases/download/v0.2.1/dsh-remote-access-0.2.1.tgz
```

### Git 标签

需要本机已有 `git`，适合想跟随标签升级的用户：

```bash
dsh plugin --profile web add github:cslkkl/dsh-remote-access#v0.2.1
```

### 源码目录

```bash
git clone https://github.com/cslkkl/dsh-remote-access.git
dsh plugin --profile web add ./dsh-remote-access
```

把 `web` 换成实际使用的 profile 名。安装或升级后重启 `dsh web`，并**新开一个对话**：已有会话的工具表未必刷新，新会话才会看到 `remote_access_*` 工具。

> **名称提醒**：npm 公共仓库上的同名包 `dsh-remote-access` 是另一个项目（修改 webserver 监听地址）。本插件只通过 GitHub Release、Git 地址或源码目录分发；执行 `dsh plugin add dsh-remote-access` 会装到另一个包。

## 宿主信任配置

DSH 的 Host/Origin 栅栏只接受回环、监听地址与 `connection.trustedHosts`。Caddy 反代保留原始 Host，因此要把手机实际访问的主机名或 IP 写进 profile 的 `cordis.patch.yml`：

```yaml
- id: connection
  name: '@deepseek-ai/dsh-client-connection'
  config:
    trustedHosts:
      - YOUR_VPS_IP
      - your.example.com # 用域名时再保留这一行
```

若已有同 `id` 的 `connection` 覆盖项，只把地址并入它的 `trustedHosts`，保留既有配置。改完与插件一起重启 `dsh web`；未加入信任列表时页面可能能打开，但 `/api` 返回 403，手机无法真正操作。

使用域名 + HTTPS 时，还要确认域名 A 记录指向 VPS、80/443 端口公网可达，且 Caddy 能完成 ACME 验证。中国大陆机房的未备案域名可能被链路拦截，需按服务器所在地与备案要求处理。

## 首次开通与手机登录

对新会话说：

```text
帮我开通手机访问，服务器是 YOUR_VPS_IP，SSH 用户 root。
```

agent 调用 `remote_access_setup`。不传 `password` 时生成 16 位随机密码并只显示一次：

```text
手机打开：http://YOUR_VPS_IP
登录用户名：dsh
自动生成的登录密码（只显示这一次，请保存）：xxxxxxxxxxxxxxxx
```

也可以指定 `passwordUser` 与至少 8 位的 `password`。密码只经 SSH stdin 发给服务器上的 `caddy hash-password`，状态文件只保存 bcrypt 哈希。

浏览器认证通过后写入 `dshgate` HttpOnly cookie，后续页面与 WebSocket 请求凭该 cookie 直通，不需要再粘贴启动 token 或 `?k=` 链接。

要启用 HTTPS，在请求里补充域名并要求 HTTPS，例如：

```text
重新开通手机访问，服务器是 YOUR_VPS_IP，域名是 dsh.example.com，使用 HTTPS。
```

## 工具

| 工具                   | 作用                                                                                                                                                             |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `remote_access_status` | 查状态：配置、隧道、服务器端口、手机入口；不修改任何配置                                                                                                         |
| `remote_access_setup`  | 一键开通或更新：装 Caddy、生成哈希、写站点片段、建隧道；参数含 `vpsHost`、`sshUser`、`sshPort`、`sshKeyPath`、`domain`、`publicPort`、`passwordUser`、`password` |
| `remote_access_stop`   | 主动断开隧道；本次 DSH 进程内不再自动重连，直到再次 `setup` 或重启                                                                                               |
| `remote_access_rotate` | 更换登录密码并轮换全部凭据：必须传至少 8 位的新 `password`（需与旧密码不同），可同时传 `passwordUser`；旧密码、旧 cookie 与已登录设备随即失效                    |

## 自动运行与凭据有效期

- **随 DSH 启动**：插件加载时读取上次 `setup` 写入的状态文件，自动建立反向 SSH 隧道；隧道异常退出或本机缺少 `ssh` 时，错误会被接管并每 5 秒重试。
- **记住配置**：即使没手工编辑 `cordis.patch.yml`，`setup` 的参数也会保存到 `$DSH_HOME/dsh-remote-access/remote-access.json`，重启 DSH 后仍能自动重连。
- **凭据有效期**：外部 `dshgate` cookie 默认 30 天；反代注入的宿主 cookie 默认也签 30 天。到期后重新调用 `remote_access_setup` 续签；`remote_access_rotate` 会换密码并重签。
- **状态文件**：只保存 bcrypt 哈希、宿主签名 cookie 与会话 cookie 随机值，不保存明文密码；仍属敏感文件，不要外传。
- **进程边界**：隧道随 DSH 进程生命周期，DSH 退出、电脑关机或睡眠时手机入口断开；隧道不是独立系统服务。

## 配置项

通常不用手工编辑：`remote_access_setup` 会把结果写入状态文件。需要固定初始值或修改高级项时，写进 profile 的 `cordis.patch.yml`：

```yaml
- id: dsh-remote-access
  name: dsh-remote-access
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
    # 以下通常由 setup 自动生成并写入状态文件：
    gateSecret: '' # 随机会话 cookie 值（不是 URL 密钥）
    passwordHash: '' # bcrypt 哈希；也可作为初始密码哈希种子
    passwordUser: dsh # 手机登录用户名
    cookieMaxAgeDays: 30 # 必须 ≤ 宿主 connection.cookieMaxAgeDays
    magpiePath: '' # 可选（Windows）：随 DSH 拉起的本机程序路径，默认关闭
```

> 宿主的 `connection.cookieMaxAgeDays` 默认 30；插件默认也为 30。签出的长期 cookie 超过宿主上限会静默 401。
> 手机入口的主机名/IP 必须加入宿主 `connection.trustedHosts`，见[宿主信任配置](#宿主信任配置)。
> 插件只支持本机 DSH 走明文 HTTP（默认回环监听），公网 TLS 由 Caddy 终止；没有 `localScheme` 开关。

## 它替你做了什么

1. 检测服务器是否装了 Caddy，没有就从官方源安装（`apt-get`）。
2. 需要密码时，通过 SSH stdin 调用服务器上的 `caddy hash-password --algorithm bcrypt` 生成哈希，明文不落盘、不进命令行参数。
3. 从 `$DSH_HOME/.credentials.yaml` 读取宿主签名密钥，签一枚宿主认识的长期 cookie；反代注入该 cookie，手机侧只面对自己的登录密码。
4. **只写自己的站点片段** `/etc/caddy/dsh-remote-access.caddy`，主 `/etc/caddy/Caddyfile` 只追加一行 `import`，不会覆盖服务器上其它站点；旧版本插件生成的独占 Caddyfile 会自动迁移。
5. `caddy validate` 不通过则回滚配置并报错；原文件备份在 `/etc/caddy/.dsh-remote-access-backup/`。
6. 建立 `ssh -N -R 18080:127.0.0.1:3080` 反向隧道（远端只绑回环），探活并写入状态文件；之后随插件加载自动重连。

## 安全边界

- 登录密码等于那台电脑的远程操作权限；别外传、别存公共设备，建议至少 12 位并定期更换。只轮换 cookie 不能撤销浏览器缓存的 Basic 凭据，换密必须传入与旧密码不同的新 `password`。
- 没有域名时是明文 HTTP，账号密码和内容在公网不加密；有可公开解析的域名时配置 `domain` 走 HTTPS。
- 服务器安全组只放行 SSH 与对外 Web 端口；`18080` 只在回环，不需要放行。
- 手机丢失或密码泄露：立即调用 `remote_access_rotate` 并传入新 `password`，旧密码与已登录设备全部失效。
- 状态文件与会话 cookie 按敏感文件保管；DSH 权限预设建议用 `workspace-write`，危险操作保留确认。
- 服务器改造需要 root 级 SSH 权限；先用一台可回滚的测试服务器验证更稳妥。
- DSH 入口的公网 IP、域名、私钥路径、状态文件、cookie 与 bcrypt 哈希都属于敏感信息，提交 issue 或贴日志前先脱敏。

## 已知边界

- 只支持 Debian/Ubuntu 系服务器（`apt-get` + Caddy 官方源），不覆盖其它 Linux 发行版或原生 Windows 服务器。
- 没有图形界面；开通、查状态、停隧道、改密码通过对话里的 agent 工具完成。
- 单机单服务器一组连接参数；轮换密码或用户名通过 `remote_access_rotate`（必须新密码）或重新 `setup` 完成。
- 插件不改宿主 `connection.trustedHosts`，也不在后台自动重签到期 cookie。
- 插件不判断服务器所在地或域名备案状态，`domain` / `scheme` 由使用者选择。

## 故障排查

| 现象                                        | 优先检查                                                                                           |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `dsh`、`pnpm` 或 `npm` 提示禁止运行脚本     | 改用 `dsh.cmd`、`pnpm.cmd`、`npm.cmd`；或新开终端确认 PATH                                         |
| 安装时提示 `incompatible-version`           | 核对 `dsh --version` 为 `^0.3.0-rc.4`、Node 为 `^24.22.3` 或 `>=26.13.1`                           |
| 开通失败在 SSH / 哈希步骤                   | 重跑 `ssh -o BatchMode=yes ... root@YOUR_VPS_IP "echo SSH_OK"`；确认 root 公钥登录与服务器出网正常 |
| 新会话没有 `remote_access_*` 工具           | 安装后重启 `dsh web` 并新开对话；确认插件加载日志与 profile 选择                                   |
| 页面能打开但 `/api` 403、手机停在加载或空白 | `connection.trustedHosts` 是否包含实际访问的 IP/域名，修改后是否重启                               |
| 页面打不开、连接超时                        | 服务器安全组是否放行 `80`（HTTPS 放行 `443`）；Caddy 是否运行；本机网络或代理是否干扰移动网络      |
| 开通显示隧道未就绪                          | 问 agent 调用 `remote_access_status`，看 `127.0.0.1:18080` 监听与 SSH 连接错误                     |
| 手机以前能用，现在跳到登录或 401            | cookie 默认 30 天到期，重新 `setup` 续签；或密码已用 `rotate` 更换，用新密码登录                   |
| 自动生成的密码没保存                        | 让 agent 调用 `remote_access_rotate` 设置新的 `password`（至少 8 位、与旧密码不同）                |
| 电脑重启后手机不通                          | 重新运行 `dsh web`，插件会读取状态自动重建隧道；电脑需保持开机且未睡眠                             |
| 域名 HTTPS 申请证书失败                     | 域名 A 记录、80/443 公网可达、ACME 出网、机房备案策略；先用 IP + HTTP 验证链路                     |
