# DSH Remote Access 插件详情

## 一句话

用你自己的一台云服务器，把 DSH 映射到手机浏览器。带 DSH 专属控制面板与实时虚拟手机预览：反向 SSH 隧道 + Caddy 反代 + 登录密码门禁；DSH 本体只监听回环。

## 适合谁

- 家里跑 DSH，想在外面用手机接着用
- 有云服务器和 SSH 密钥，但不想手写 frp / nps / Caddy 配置
- 不接受把电脑端口直接暴露到公网

## 不适合谁

- 没有云服务器或 SSH 权限：需要先准备服务器，或改用 Tailscale 等方案
- 想要纯图形界面：0.3 起提供 DSH 侧栏专属面板，填写一次即可开通；对话工具仍保留给自动化与排障
- 要 7×24 守护：隧道随 DSH 进程生命周期，插件不装系统服务

## 安装后它能干什么

1. 在 DSH 左侧栏提供带图标的「远程访问」专属面板，继承浅色/深色主题与移动端布局
2. 面板里填一次服务器与登录信息；右侧虚拟手机在 iPhone 15 Pro / iPhone SE / Android 360 / Pixel 8 Pro 间切换，实时映出地址、用户名、密码、HTTPS 与在线/离线状态
3. 面板自动检测本机 OpenSSH、常用 SSH 密钥与指纹、宿主实际端口；填好 VPS 后自动只读预检 TCP、免密登录、root、服务器系统、Caddy 与隧道状态，并随着输入变化重新检测、给出对应修复提示
4. 自动生成 16 位随机登录密码（或使用你指定的密码），远程调用 `caddy hash-password` 生成 bcrypt 哈希，并把入口自动并入宿主 `connection.trustedHosts`
5. 生成自己的 Caddy 站点片段并只向主 Caddyfile 追加 import，不覆盖服务器上已有站点；校验失败自动回滚
6. 从 `.credentials.yaml` 读宿主签名密钥，签一枚宿主认识的 cookie，由反代注入
7. 建立只绑服务器回环的反向 SSH 隧道，探活并落状态；面板可检测连接、断开隧道、更换密码并下线旧设备
8. DSH 重启或插件重载时从状态恢复并自动重连；断线每 5 秒重试

## 三个设计取舍

### 不用纯 Basic Auth

浏览器对 WebSocket 升级不携带 Basic 凭据，`/api/remote.mux` 会持续 401 并反复触发认证挑战。现在用 basic_auth 完成首次登录，成功后写 `dshgate` 会话 cookie，WebSocket 携带 cookie 通过（实测 101）。

### 不用启动 token，也不用长期 URL 密钥

启动 token 每次重启都变，静态 `?k=` 密钥又会留在历史/日志里。新流程用用户可记的账号密码；只在首次验证时发凭据，之后靠 30 天 HttpOnly cookie。

### Caddy 负责 TLS

有备案域名且配置 `domain` + `scheme: https` 时交给 Caddy 自动 ACME。无域名就是明文 HTTP，只适合自己可信网络。

## 安全提醒

- 登录密码等于电脑的远程操作权限；建议至少 12 位且不要复用
- 服务器安全组只放行 SSH 与对外 Web 端口；`18080` 只绑回环
- 手机丢失/密码泄露：调用 `remote_access_rotate` 并传入与旧密码不同的新 `password`；只换 cookie 无法撤销浏览器缓存的旧 Basic 凭据
- 状态文件含会话 cookie 值与密码哈希，按敏感文件保管
- 建议 DSH 权限预设用 `workspace-write`，危险操作保留确认
