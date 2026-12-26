# lib/ — 模块手册

- 职责：反向隧道、Caddy 配置生成、cookie 签名、状态持久化。全部是 DSH 插件在 Host 侧的实现，没有浏览器端代码。

## 文件

| 文件             | 职责                                                                      | 被谁依赖   | 改后必测                                                                   |
| ---------------- | ------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------- |
| `index.js`       | 插件入口：`apply()` 注册 4 个工具；状态恢复、密码哈希、隧道自动重连与清理 | DSH loader | 模拟 ctx 跑 `apply()` 并立即清理，确认 4 个工具注册且不发起真实连接        |
| `cookie-sign.js` | 复刻宿主的 browser-session cookie 算法                                    | `index.js` | 与真实宿主比对：签出的 cookie 名与值能被 `/api` 接受                       |
| `caddy.js`       | 生成站点片段/主配置、远端部署与回滚脚本、探活脚本                         | `index.js` | 片段不含全局块；main import 路径正确；base64 往返一致；Caddy validate 通过 |
| `ssh.js`         | SSH 执行、反向隧道 spawn、TCP 探活、子进程错误兜底与 stderr 排空          | `index.js` | `sshExec` 能跑通一条 `echo`；缺 `ssh` 时 `spawn` 的 error 不拖垮宿主       |
| `config.js`      | 默认值与配置校验，零依赖                                                  | `index.js` | 缺字段取默认；非法值抛错；`scheme: https` 无 `domain` 抛错                 |
| `state.js`       | 状态落盘、会话标记/随机密码生成                                           | `index.js` | 写入后能读回；`generateGateSecret`/`generatePassword` 长度与字符集正确     |

## 关键导出

- `apply(ctx, rawConfig)` — 插件唯一入口。`inject: ['tools']`，因此 `ctx.tools` 在 `apply` 内已就绪。
- `signCookie(secret, authority, issuedAt, maxAgeDays)` — 返回 `{name, value, payload}`。
- `renderSiteBlock(options)` / `renderMainCaddyfile(options)` / `renderProvisionScript(options)` — 纯函数，无 IO。
- `normalizeConfig(raw)` — 抛错式校验，不静默兜底。

## 变更影响路由

- 改 `cookie-sign.js` → 必须同时核对宿主 `dsh-client-connection/lib/index.js` 的实现，否则静默 401；同步 `docs/ARCHITECTURE.md` 的「关键契约」。
- 改 `caddy.js` 的配置模板 → 同步根 [AGENTS.md](../AGENTS.md) 活跃坑（`flush_interval -1`、`default_sni` 两条不能丢）。
- 改 `config.js` 的键 → 同步 `README.md` 配置项表 + `docs/ARCHITECTURE.md`。
- 改 `index.js` 的工具参数或返回结构 → 同步 `README.md` 的工具表；`remote_access_rotate` 必须保留新密码校验。
- 改 `ssh.js` / 隧道生命周期 → 必跑 `npm run smoke` 的「缺少 ssh 客户端」用例，确认 error 被接管、等待重试不会悬挂进程。

## 验证方式

本仓无编译步骤，`lib/` 即产物。

```powershell
# 1. 语法
Get-ChildItem lib -Filter *.js | ForEach-Object { node --check $_.FullName }

# 2. 模拟 cordis 环境跑 apply（把 apply 的工具注册到一个假 ctx）
node -e "const m=await import('./lib/index.js'); const out=[]; m.apply({tools:{register:d=>{out.push(d.name);return()=>{}}},effect:fn=>fn(),logger:{info(){}}},{vpsHost:'1.2.3.4'}); console.log(out)"
```

真正验证 cookie 是否被宿主接受，只有一条路：把签出的 cookie 发给运行中的宿主，看 `/api` 返回 200 而不是 401。

## 工作约束

见 [AGENTS.md](AGENTS.md)。
