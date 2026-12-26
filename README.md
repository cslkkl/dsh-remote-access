# dsh-remote-access

[![CI](https://github.com/cslkkl/dsh-remote-access/actions/workflows/ci.yml/badge.svg)](https://github.com/cslkkl/dsh-remote-access/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/cslkkl/dsh-remote-access)](https://github.com/cslkkl/dsh-remote-access/releases)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

把 DeepSeek Harness（DSH）映射到手机浏览器：用**你自己的一台云服务器**中转，不用公网 IP、不用路由器端口映射、不用第三方内网穿透服务。

```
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
| 一台云服务器       | Debian/Ubuntu，能 SSH 登录（建议 root；安装脚本走 `apt-get`）                                                                           |
| SSH 免密           | 本机公钥已加入服务器 `~/.ssh/authorized_keys`                                                                                           |
| 本机运行 `dsh web` | 插件装进该 profile，并由 DSH 启动时加载                                                                                                 |
| Node 与 DSH 版本   | Node 满足 DSH 自身要求（DSH 0.3.0-rc.4 要求 `^24.22.3` 或 `>=26.13.1`）；插件要求 DSH `^0.3.0-rc.4`，已在 0.3.0-rc.4 验证；零运行时依赖 |

| 可选                 | 说明                                                           |
| -------------------- | -------------------------------------------------------------- |
| 已解析到服务器的域名 | `domain` 填域名后走 HTTPS，Caddy 自动向 Let's Encrypt 申请证书 |
| 没有域名             | 用 `http://服务器IP`，全程明文传输，只适合自己可信网络         |

> 每个使用者都需要**自己的**服务器和 SSH 权限；插件负责把配置、隧道、认证自动化，不提供公共中转服务器。

## 安装

### 从 GitHub Release 安装（推荐）

下载预打包产物，不需要构建权限，也不需要把源码 clone 到本机：

```bash
dsh plugin --profile web add https://github.com/cslkkl/dsh-remote-access/releases/download/v0.2.1/dsh-remote-access-0.2.1.tgz
```

### 从 Git 仓库安装

适合想跟随标签升级的用户，需要本机已有 `git`：

```bash
dsh plugin --profile web add github:cslkkl/dsh-remote-access#v0.2.1
```

### 从源码目录安装

```bash
git clone https://github.com/cslkkl/dsh-remote-access.git
dsh plugin --profile web add ./dsh-remote-access
```

> 把 `web` 换成你实际使用的 profile 名（`dsh plugin --profile <name> ...`）。
> 安装后重启 `dsh web`，并**新开一个对话**：已有会话的工具表未必会刷新，新会话才会看到 `remote_access_*` 工具。

> **名称提醒**：npm 公共仓库上的同名包 `dsh-remote-access` 是另一个项目（修改 webserver 监听地址）。
> 本插件目前通过上面的 GitHub Release 或 Git 地址分发；不要执行 `dsh plugin add dsh-remote-access`，那会装到另一个包。

### 让 DSH 接受手机入口（必做）

DSH 的 Host/Origin 栅栏只接受回环、监听地址与 `connection.trustedHosts`。Caddy 反代会保留原始 Host，因此要把手机实际访问的主机名或 IP 写进 profile 的 `cordis.patch.yml`：

```yaml
- id: connection
  name: '@deepseek-ai/dsh-client-connection'
  config:
    trustedHosts:
      - YOUR_VPS_IP
      - your.example.com # 用域名时再保留这一行
```

如果 profile 里已有同 `id` 的 `connection` 覆盖项，只把地址并入它的 `trustedHosts`，不要删掉既有配置。
改完与插件一起重启 `dsh web`；未加入信任列表时页面可能能打开，但 `/api` 返回 403，手机无法真正操作。

## 使用

重启并新开会话后，直接对 agent 说：

> 帮我开通手机访问，服务器是 `YOUR_VPS_IP`，SSH 用户 root。

agent 会调用 `remote_access_setup`。不传 `password` 时，插件生成 16 位随机密码并在结果里显示一次：

```
手机打开：http://YOUR_VPS_IP
登录用户名：dsh
自动生成的登录密码（只显示这一次，请保存）：xxxxxxxxxxxxxxxx
```

也可以在请求里指定 `passwordUser` 和至少 8 位的 `password`；密码只经 SSH stdin 传给服务器上的 `caddy hash-password`，插件状态文件只保存 bcrypt 哈希。

手机浏览器打开地址，弹原生账号密码框；认证通过后写入 `dshgate` HttpOnly cookie，后续页面与 WebSocket 请求凭该 cookie 直通，**不需要再粘贴启动 token 或 `?k=` 链接**。

### 工具

| 工具                   | 作用                                                                                                                                                            |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `remote_access_status` | 查状态：配置、隧道、服务器端口、手机入口；不修改任何配置                                                                                                        |
| `remote_access_setup`  | 一键开通/更新：装 Caddy、生成哈希、写站点片段、建隧道；参数含 `vpsHost`、`sshUser`、`sshPort`、`sshKeyPath`、`domain`、`publicPort`、`passwordUser`、`password` |
| `remote_access_stop`   | 主动断开隧道；本次 DSH 进程内不再自动重连，直到再次 `setup` 或重启                                                                                              |
| `remote_access_rotate` | 更换密码并强制旧设备重新登录：必须传至少 8 位的新 `password`，可同时传 `passwordUser`；重新生成 bcrypt 哈希、轮换 `dshgate` 与宿主 cookie                       |

### 自动运行

- **随 DSH 启动**：插件加载时读取上次 `setup` 写入的状态文件，自动建立反向 SSH 隧道；隧道断开后每 5 秒重连。
- **记住配置**：即使没手工编辑 `cordis.patch.yml`，`setup` 的参数也会保存到 `$DSH_HOME/dsh-remote-access/remote-access.json`，重启 DSH 后仍能自动重连。
- **凭据有效期**：外部 `dshgate` cookie 默认 30 天；反代注入的宿主 cookie 默认也签 30 天。到期后重新调用 `remote_access_setup` 续签；`remote_access_rotate` 会换密码并重签。
- **状态文件**：只保存密码的 bcrypt 哈希、宿主签名 cookie 与会话 cookie 随机值，不保存明文密码；仍属敏感文件，不要外传。

## 配置项

通常不用手工编辑配置：`remote_access_setup` 会把结果写入状态文件。需要固定初始值或修改高级项时，写进 profile 的 `cordis.patch.yml`：

```yaml
- id: dsh-remote-access
  name: dsh-remote-access
  config:
    vpsHost: 1.2.3.4 # 云服务器公网 IP 或域名
    sshUser: root
    sshPort: 22
    sshKeyPath: C:\Users\you\.ssh\id_ed25519
    localPort: 3080 # 本机 DSH Web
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
> 手机入口的主机名/IP 必须加入宿主 `connection.trustedHosts`，见上文「让 DSH 接受手机入口」。

## 它替你做了什么

1. 检测服务器是否装了 Caddy，没有就从官方源安装（`apt-get`）。
2. 需要密码时，通过 SSH stdin 调用服务器上的 `caddy hash-password --algorithm bcrypt` 生成哈希，明文不落盘、不进命令行参数。
3. 从 `$DSH_HOME/.credentials.yaml` 读取宿主签名密钥，签一枚宿主认识的长期 cookie；反代注入该 cookie，手机侧只面对自己的登录密码。
4. **只写自己的站点片段** `/etc/caddy/dsh-remote-access.caddy`，主 `/etc/caddy/Caddyfile` 只追加一行 `import`，不会覆盖服务器上其它站点；旧版本插件生成的独占 Caddyfile 会自动迁移。
5. `caddy validate` 不通过则回滚配置并报错；原文件备份在 `/etc/caddy/.dsh-remote-access-backup/`。
6. 建立 `ssh -N -R 18080:127.0.0.1:3080` 反向隧道（远端只绑回环），探活并写入状态文件；之后随插件加载自动重连。

## 安全边界

- 登录密码等于那台电脑的远程操作权限；别外传、别存公共设备，建议至少 12 位并定期用 `remote_access_rotate` 更换。只轮换 cookie 不能撤销浏览器缓存的 Basic 凭据，所以换密必须传入与旧密码不同的新 `password`。
- 没有域名时是明文 HTTP，账号密码和内容在公网不加密；有可公开解析的域名时配置 `domain` 走 HTTPS。
- 服务器安全组只放行 SSH 与对外 Web 端口；`18080` 只在回环，不需要放行。
- 手机丢失或密码泄露：立即调用 `remote_access_rotate` 并传入新 `password`，旧密码与已登录设备全部失效。
- 状态文件与会话 cookie 按敏感文件保管；DSH 权限预设建议用 `workspace-write`，危险操作保留确认。
- 服务器改造需要 root 级 SSH 权限；先用一台可回滚的测试服务器验证更稳妥。

## 已知边界

- 只支持 Debian/Ubuntu 系服务器（`apt-get` + Caddy 官方源）。
- 没有图形界面，开通/改密码通过对话里的 agent 工具。
- 隧道随 DSH 进程生命周期，DSH 退出即断；长期常驻需要外部进程守护。
- 单机单服务器一组连接参数；轮换密码/用户名通过 `remote_access_rotate`（必须新密码）或重新 `setup` 完成。
- 插件不判断服务器所在地或域名备案状态，`domain` / `scheme` 由使用者选择。

## 开发与验证

```bash
npm ci --ignore-scripts
npm run check        # 语法 + Prettier 格式
npm run smoke        # 离线冒烟：apply 注册、配置、cookie、Caddy 模板、包清单、元数据、零依赖
npm run check:docs   # 文档链接 + 双件自检
npm run check:pack   # 预览 npm/GitHub Release 分发包内容
npm pack             # 生成 dsh-remote-access-<version>.tgz
```

架构与契约见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)，模块手册见 [lib/README.md](lib/README.md)，维护规则与文档地图见 [AGENTS.md](AGENTS.md)。

欢迎 Issue / PR：请附复现步骤、DSH 版本、操作系统与服务器发行版；改 `lib/` 请同时跑 `npm run check` 与 `npm run smoke`。

## License

[MIT](LICENSE) © cslkkl
