# DSH Remote Access 架构说明

## 目标与不变量

目标：让 DSH 可以从手机或外部浏览器访问，同时**不把运行它的那台机器的 shell 直接暴露到公网**。

不变量：

1. DSH 本体始终只监听回环地址（`127.0.0.1`），公网侧不暴露本机端口。
2. 外部链路经过使用者自有服务器中转，服务器的隧道监听端口只绑回环。
3. 浏览器不依赖进程级启动令牌：插件从宿主凭证文件派生预签名 cookie，由 Caddy 反代注入。
4. 第三方安装不需要手工改服务器 Caddyfile 才能用：插件只维护自己的片段文件，并在校验失败时回滚。

## 数据流（0.2.x 密码门禁）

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

| 层       | 只负责                                                          | 不负责                     |
| -------- | --------------------------------------------------------------- | -------------------------- |
| Caddy    | TLS、密码挑战、会话 cookie、反代、头注入                        | 认证算法实现、管理宿主凭据 |
| SSH 隧道 | 加密传输、把远端回环端口映射到本机                              | 认证、授权、协议解析       |
| 插件     | 生成配置与密码哈希、签 cookie、建/停/重连隧道、探活、状态持久化 | 实现 TLS/ACME、实现 bcrypt |
| DSH 宿主 | 校验 cookie、Host/Origin 栅栏、提供页面与 API                   | 对外暴露、跨机可达性       |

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
- 插件不改宿主 `connection.trustedHosts`：Caddy 默认保留原始 Host，使用者必须把公网入口写进宿主信任列表，否则 `/api` 与 WebSocket 的 Host/Origin 栅栏返回 403。

### 隧道生命周期

- `apply()` 加载时先合并状态文件，再自动 `spawnTunnel`；子进程退出后每 5 秒重试（除非插件已卸载或用户 `remote_access_stop`）。
- `spawn` 失败（例如本机缺少 `ssh`）只发 `error` 不发 `exit`：`spawnTunnel` 自身留错误兜底并排空 stderr，`apply()` 同时监听 `error` 与 `exit`，共用去重后的重试调度；插件清理与 `stop` 会取消重连定时器。
- `remote_access_setup` 也走同一个 `spawnManagedTunnel`，确保后续断线也会重连。
- `remote_access_stop` 设置 `autoReconnect=false` 并结束子进程，本次进程生命周期内不再拉起；`setup` 会重新启用。

## 为什么是这些技术选择

| 选择                | 替代方案                   | 取舍                                                         |
| ------------------- | -------------------------- | ------------------------------------------------------------ |
| Caddy               | nginx + certbot            | 单二进制、声明式 HTTPS、validate 现成、配置可片段化          |
| SSH 反向隧道        | frp / nps                  | 系统自带、无本机额外安装；每个用户需自己的服务器             |
| basic_auth + cookie | 纯 Basic Auth / 静态 `?k=` | 密码可改可记、不暴露 URL；WebSocket 靠 cookie 通过           |
| 预签名 cookie       | 启动 token                 | token 每次重启变，外部设备无法长期持有                       |
| 零运行时依赖        | schemastery 等             | 只 import `node:` 内置模块和本仓文件，tgz 安装无额外依赖问题 |

## 防错清单

- [ ] 新增 `import` 只指向 `node:` 内置模块或本仓文件？
- [ ] 签 cookie 的 authority 与预期 Host 头逐字一致？
- [ ] 有效期不超过宿主配置上限？
- [ ] Caddyfile 保留了 `flush_interval -1`、`default_sni`、`protocols h1 h2`、`header_up Cookie`？
- [ ] 隧道端口仍只绑回环？
- [ ] 卸载清理隧道子进程；stop 后不自动重连？
- [ ] `npm pack --dry-run` 包含 `cordis.patch.yml`？

## 已知边界

- 只支持 Debian/Ubuntu 系服务器（`apt-get` + Caddy 官方源）。
- 没有图形界面；开通/改密码通过 agent 工具。
- 需要本机已运行 `dsh web` 并安装到该 profile，才随 DSH 自动拉隧道。
- 通过 GitHub Release 的 tarball 或 Git 地址分发；公共 npm 的同名 `dsh-remote-access` 是另一个项目，本插件未发布到 npm。
- 反代注入的宿主 cookie 是静态预签值，默认 30 天；到期后需要重新 `setup` 续签（或用新密码调用 `rotate` 一并换密重签），插件不会在后台自动重签。
- 单机单服务器一组连接参数；轮换密码/用户名通过 `remote_access_rotate` 完成，必须提供与旧密码不同的新密码。
