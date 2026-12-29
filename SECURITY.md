# 安全策略

dsh-remote-station（源码仓库 `dsh-remote-access`）把本机 DSH 的访问能力带到手机浏览器，安全边界是项目的第一优先级。

## 报告漏洞

请通过 GitHub 的私密漏洞报告提交：<https://github.com/cslkkl/dsh-remote-access/security/advisories/new>。

不要在公开 issue、讨论或 PR 里放利用细节、真实域名/IP、SSH 私钥、`.credentials.yaml`、`$DSH_HOME/dsh-remote-access/remote-access.json`、`dshgate` cookie、宿主签名 cookie、bcrypt 哈希或一次性登录密码。

报告尽量包含：

- 受影响的版本、DSH 版本与操作系统；
- 部署模式：IP + HTTP 或域名 + HTTPS、SSH 用户与权限、是否已有反向代理；
- 最小复现步骤、实际影响与建议修复方向；
- 已脱敏的相关日志。

这是个人维护的开源项目，会尽力确认和修复，不承诺固定响应时限。请在修复发布后再公开细节。

## 支持范围

| 版本                                 | 支持状态               |
| ------------------------------------ | ---------------------- |
| 最新 GitHub Release（当前 `0.15.x`） | 接收安全报告与修复     |
| 更早版本或无标签的本地修改           | 建议先复测最新 Release |

## 安全模型要点

- 公网入口是使用者自己的 Caddy；密码校验成功后写 `dshgate` HttpOnly cookie，后续页面与 WebSocket 凭该 cookie 通过。
- 反代注入的宿主 cookie 由本机 `.credentials.yaml` 的签名密钥预签；插件只在本机读取密钥，不向项目作者或第三方传输。
- 密码只保存 bcrypt 哈希；明文经 SSH stdin 发往服务器端 `caddy hash-password`。
- `remote_access_rotate` 必须携带新密码，同时重签哈希与 cookie；只换 cookie 不会撤销浏览器已缓存的 Basic 凭据。
- 隧道远端监听只绑服务器回环 `127.0.0.1`，本机 DSH 保持回环监听。
- 0.3 起的 DSH 面板通过同源 `/dsh-remote-access/*` 接口操作，Web 路由 `auth: 'required'` 复用宿主登录与会话鉴权；未认证请求返回 401。状态接口不返回 `gateSecret`、`passwordHash`、签名 cookie、旧 `?k=` 入口或私钥文件内容。
- 自动生成的明文密码只在当前已登录面板的当次 `setup` 响应里返回；明文不写状态文件、不进日志。面板申请自动信任时只向 `connection.trustedHosts` 追加缺少的入口 authority，不覆盖其它宿主要配置。
- 自动检测 `/preflight` 为只读：本机密钥只读取 `~/.ssh` 中 `.pub` 计算指纹，不返回私钥正文；远端只做 TCP 与 key-only SSH 探测，读取 `id -u`、系统发行版、Caddy 是否存在与隧道监听状态，不安装软件、不改服务器配置。除用户主动点开通/换密外，预检不会发送登录密码。
- 三系统外壳只还原公开外观/触控；未开通时登录是预览模拟。连接后屏幕嵌入固定同源 `src="/"` 的真实本机 DSH 页面，不加载用户提供的任意 URL，仍不运行真实手机系统固件也不抓取远端手机屏幕。iframe 内输入/按钮由真实 DSH 处理，会作用于本机会话；用户点击外层地址栏「连接详情 → 打开真实入口」才会导航实际入口，「重新检测连接」只做只读探活。
- 已登录设备审计只读服务器 Caddy JSON access log：只解析 remote_ip、User-Agent、时间、状态、方法与 URI，不读取 Cookie/Authorization/请求体，不返回 gateSecret、DSH cookie 或密码哈希。401 basic_auth 拒绝不进入已登录设备名单，另按失败尝试聚合 attempts/首末时间/路径且不保存提交的密码；界面默认折叠成中性“已被密码拦截”摘要，展开最多显示前8来源。`/var/log/caddy` 权限 750、日志 2MB 轮转保留3份；设备摘要通过受宿主鉴权的面板 API 返回，名单仅存本机状态目录，属于敏感运维数据。设备90天/200台、失败7天/100个上限自动清理，支持只删本机记录的忘记操作。失败统计只为减少未知噪声，不是限速或封禁；强密码与HTTPS仍是主防线。部署脚本修复日志文件属主并验证 Caddy 稳定 active，失败回滚。
- 设备指纹 = SHA-256(remote_ip + 浏览器/系统家族) 前16位，完整 User-Agent 只展示不作 ID，只用于告警区分，不是独立认证令牌。同一 IP 下同家族的 Safari 版本/桌面模式 UA 变化会合并；更换 IP、换浏览器或 NAT 下多人同家族可能合并或新建记录。`trusted` 不会放行请求，也没有单设备撤销能力；强制全部失效仍靠换密轮换 gateSecret/DSH cookie。缓存 version 3 自动归并旧版重复行，保留最早时间、累计请求与可信标记。新 setup/rotate 自动部署日志配置；既有配置的「部署登录检测」复用原凭据平滑重载，不修改密码或门禁值。
- DSH 自动重启守护仅由本机面板开关启动，无网络监听、无第三方依赖、不接收外部命令；Web 只使用启动它的 Node、DSH CLI 路径与原始参数，Desktop 只使用同一个官方 Electron 可执行文件并以原 `DSH_HOME`/env 打开真实窗口。守护 PID/模式/子进程/重启次数写入本机状态文件，API 不接受命令或可执行路径。正常退出标记会阻止重启；关闭开关只结束守护自身，保持当前 DSH 运行。

## 已知设计取舍

- 无域名模式使用明文 HTTP，只适合可信网络中的首次验证；长期公网使用应配置域名 HTTPS。
- 登录密码等价于远程操作这台电脑的权限；弱密码、复用密码或泄露带来的风险由部署者承担。
- 插件以当前用户权限运行，并需要读取本机 DSH 凭据文件与操作 SSH 客户端；只从官方仓库 Release、Git 标签或审阅过的源码安装。
- 插件只支持 Debian/Ubuntu 服务器与明文 HTTP 的本机 DSH 回环后端；宿主 `connection.trustedHosts` 与 `cookieMaxAgeDays` 需按指南配置。
- npm 上旧名 `dsh-remote-access` 是别的项目，与本仓无关。从 0.12.0 起本插件使用包名 `dsh-remote-station`，通过 GitHub Release tarball、Git 标签、源码目录或该 npm 包名分发。
- 面板接口信任宿主 Web 鉴权与运行本机插件的用户；屏幕共享、公共电脑或恶意本机进程可读取页面里当次显示的密码与表单内容，需自行保护本机会话。

## 加固建议

- 用 `workspace-write` 等较保守的 DSH 权限预设，危险操作保留确认。
- 安全组只放行 SSH 与对外 Web 端口；`18080` 不对外开放。
- 使用至少 12 位的不重复密码并保存在密码管理器；手机丢失后立即用新密码调用 `remote_access_rotate`。
- 定期更新 DSH 与本插件；升级前看 Release 说明与 CI 状态。
