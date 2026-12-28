# lib/ — 模块手册

- 职责：反向隧道、Caddy 配置生成、cookie 签名、状态持久化。全部是 DSH 插件在 Host 侧的实现，没有浏览器端代码。

## 文件

| 文件              | 职责                                                                                                                                                                            | 被谁依赖         | 改后必测                                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.js`        | 插件入口：`apply()` 注册 4 个工具与可选面板 API；状态恢复、密码哈希、隧道自动重连与清理；Web/Desktop 实际端口适配、脱敏状态                                                     | DSH loader       | 模拟 ctx 清理不发起真实连接；状态不泄漏密钥；Desktop 随机 origin 覆盖隧道目标并返回 runtime.kind                                                            |
| `panel-api.js`    | `/dsh-remote-access/*` Host API：脱敏状态、只读 `/preflight` 自动检测、开通、停隧道、换密、自启动/自动重启开关、登录设备审计、自动维护 `trustedHosts`                           | `index.js`       | `auth:required`；非法 JSON 400；`/auto-start` 与 `/auto-restart` 只收布尔值并持久化；自动信任只追加且幂等；状态不含 `gateSecret` / `passwordHash`；预检只读 |
| `boot-loader.js`  | 手机窄屏的品牌启动加载页：内嵌生图「小肥鱼」WebP、DSH 元素、暗色/减弱动效、根挂载后淡出、15 秒慢网提示；零网络请求                                                              | `index.js`       | `tests/boot-loader.test.mjs`：自包含、结构化注入行、宽屏/镜像 iframe 自移除、只顶层窄屏显示；不参与认证/业务                                                |
| `supervisor.js`   | 外部 DSH 守护：Web 用原 Node/CLI 隐藏后台重启；Desktop 用同 exe 清 RunAsNode 恢复真实窗口；退避、正常退出标记、原子状态                                                         | `index.js`       | 强制结束隔离 Web/Desktop 后确认重启；窗口恢复可见；正常关闭/关闭开关不重启；仅 node 内置模块                                                                |
| `client/index.js` | DSH Client 半端：原生模块加载器 bundle、侧栏入口、整页面板、自动检测状态卡、自启动/自动重启开关、三系统真机外观、连接态真实本机 DSH iframe 镜像、设备审计卡片、中英词典         | DSH Web loader   | `npm run check` + `npm run smoke`；真实 Web 验证未开通登录同步、连接态 iframe 加载真实 DSH/可键入、地址栏抽屉、响应式/主题/无错误                           |
| `audit.js`        | 已登录设备审计：解析 Caddy JSON 日志、401单列失败聚合、按 IP+浏览器/系统家族聚合（完整UA仅展示）、浏览器/OS、可信/忘记/保留期与上限清理                                         | `index.js`       | `npm test`/冒烟覆盖401分离、失败高频、可信合并、Safari多UA归并、旧名单迁移、清理；不读取 Cookie/Authorization；仅 node 内置模块                             |
| `boot-mascot.js`  | `assets/xiaofeiyu-anim.webp` 的 base64 data URI（生图 MCP 动画稿，8 帧挥手 224×224 约64KB），仅供 boot-loader 内嵌；不手改内容；静态稿保留 `assets/xiaofeiyu.webp` 供文档与降级 | `boot-loader.js` | `tests/boot-loader.test.mjs`：与动图源文件逐字节一致、VP8X animation bit、8 个 ANMF；无外部 URL；启动页真实 WebP/WebKit 回归                                |
| `cookie-sign.js`  | 复刻宿主的 browser-session cookie 算法                                                                                                                                          | `index.js`       | 与真实宿主比对：签出的 cookie 名与值能被 `/api` 接受                                                                                                        |
| `caddy.js`        | 生成站点片段/主配置、远端部署与回滚脚本、探活脚本                                                                                                                               | `index.js`       | 片段不含全局块；main import 路径正确；base64 往返一致；Caddy validate 通过                                                                                  |
| `ssh.js`          | SSH 执行、反向隧道 spawn、TCP 探活、子进程错误兜底与 stderr 排空                                                                                                                | `index.js`       | `sshExec` 能跑通一条 `echo`；缺 `ssh` 时 `spawn` 的 error 不拖垮宿主                                                                                        |
| `config.js`       | 默认值与配置校验，零依赖                                                                                                                                                        | `index.js`       | 缺字段取默认；非法值抛错；`scheme: https` 无 `domain` 抛错                                                                                                  |
| `state.js`        | 状态落盘、会话标记/随机密码生成                                                                                                                                                 | `index.js`       | 写入后能读回；`generateGateSecret`/`generatePassword` 长度与字符集正确                                                                                      |

## 关键导出

- `apply(ctx, rawConfig)` — 插件唯一入口。`inject: ['tools']`，因此 `ctx.tools` 在 `apply` 内已就绪。
- `signCookie(secret, authority, issuedAt, maxAgeDays)` — 返回 `{name, value, payload}`。
- `renderSiteBlock(options)` / `renderMainCaddyfile(options)` / `renderProvisionScript(options)` — 纯函数，无 IO。
- `normalizeConfig(raw)` — 抛错式校验，不静默兜底。
- `registerPanelApi(ctx, operations)` — 注册受宿主鉴权的面板接口；`operations` 由 `index.js` 绑定到既有工具 execute，避免逻辑分叉。
- `lib/client/index.js` — 无 ESM import；外层 `window.__ModuleLoader__.load({ id:'dsh-remote-station', factory(require) })`（0.12.0 包名；内部 NS/KEY 仍为旧名以兼容 UI 状态），内部只 `require('react')`，不 import 宿主 Client 包。

## 变更影响路由

- 改 `cookie-sign.js` → 必须同时核对宿主 `dsh-client-connection/lib/index.js` 的实现，否则静默 401；同步 `docs/ARCHITECTURE.md` 的「关键契约」。
- 改 `caddy.js` 的配置模板 → 同步根 [AGENTS.md](../AGENTS.md) 活跃坑（`flush_interval -1`、`default_sni` 两条不能丢）。
- 改 `config.js` 的键 → 同步 `README.md` 配置项表 + `docs/ARCHITECTURE.md`。
- 改 `index.js` 的工具参数或返回结构 → 同步 `README.md` 的工具表；`remote_access_rotate` 必须保留新密码校验。
- 改 `panel-api.js` 的路由或返回字段 → 同步 `client/index.js`、`dsh-plugin.naming.json` 的 routes、指南的面板与安全章节；保持状态脱敏与 `auth:'required'`；`/preflight` 维持只读，密钥只读 `.pub` 指纹。
- 改 `client/index.js` → 只使用 `--dsw-alias-*` 主题 token；中英词典键集合保持一致；更新 `scripts/smoke.mjs` client 用例并重建/重装检查真实页面。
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
