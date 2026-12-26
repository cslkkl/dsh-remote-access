# 决策：Basic Auth 只负责首次登录，会话 cookie 放行后续请求（2026-12-26）

状态：生效

## 问题

早期门禁是 `?k=` 一次性链接换 `dshgate` cookie；后来需要改成用户可记住的账号密码，同时不能破坏 WebSocket。
纯 Basic Auth 在 WebSocket 升级时不带 `Authorization`，会反复 401、无限重连（见被取代的旧记录）。

## 决策

当前密码模式分两步：

- Caddy 的 `basic_auth` 只在请求没有有效 `dshgate` cookie 时挑战，校验服务器生成的 bcrypt 哈希。
- 认证通过后写 `dshgate` HttpOnly cookie；后续普通请求和 WebSocket 升级凭该 cookie 直通。
- 反代时仍由 Caddy 注入宿主认识的预签名 cookie；`remote_access_rotate` 必须传新密码，重新生成 bcrypt 哈希，同时轮换 `dshgate` 并重签宿主 cookie。
- 存量无密码配置保留旧的 `?k=` 分支；新的 `remote_access_setup` 总是生成或设置密码。

## 替代方案（强制）

- **纯 Basic Auth**：WebSocket 升级不携带凭据，401 与认证挑战循环，手机不可用。否定。
- **继续只用 `?k=` 链接**：密钥容易留在浏览器历史和代理日志，也不便记忆和改密。降为兼容分支。
- **关掉宿主认证**：等于把机器交给任何知道地址的人。否定。

## 影响

- 收益：账号密码可记可改；WebSocket 与普通页面用同一枚会话 cookie。
- 代价：多一层 Caddy 配置；会话 cookie 默认 30 天。浏览器会缓存 Basic 凭据，手机丢失时必须调用 `remote_access_rotate` 更换密码，单换 cookie 不能让旧设备失效。
- 约束：`dshgate` 值必须与站点配置一致，轮换时 Caddy 重载成功后才更新状态文件。
