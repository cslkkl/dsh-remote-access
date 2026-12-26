# 决策：用 cookie 门禁替代 Basic Auth（2026-11-16）

状态：被取代

被 [Basic Auth 只负责首次登录，会话 cookie 放行后续请求](2026-12-26-basic-auth-with-session-cookie.md) 取代；本文保留为当初放弃纯 Basic Auth 的依据。

## 问题

外部浏览器访问 DSH 需要一个门禁，挡住"知道地址的任何人"。
最省事的做法是 Caddy 的 `basic_auth`：一行配置、浏览器原生弹窗、无需额外页面。

实机验证后发现这条路走不通。

## 决策

用**一次性密钥换 cookie** 的门禁替代 Basic Auth：

- `GET /?k=<secret>` 时 Caddy 种 `dshgate` cookie 并 302 到干净地址。
- 其余请求校验 `dshgate`，缺失返回 403。
- 密钥由插件生成，24 字符、约 120 bit 熵，可通过 `remote_access_rotate` 轮换。

## 替代方案（强制）

- **Basic Auth**：浏览器对 WebSocket 升级请求不会自动携带凭据。
  `/api/remote.mux` 持续返回 401，401 又触发新的认证挑战，前端不停重连，弹窗无限循环，用户永远进不去。
  实测现象是"输完账号密码后一直让我输入，实际还是进不去"。
- **IP 白名单**：手机在移动网络下 IP 会变，酒店/机场 Wi-Fi 更不可控。否定。
- **仅靠 Caddy 注入的 DSH cookie、不加门禁**：任何扫到该 IP 的人都能控制那台机器。否定。

## 影响

- 收益：页面、静态资源、WebSocket 一次通过，用户零输入。
- 代价：密钥出现在 URL 里，会进浏览器历史和可能的代理日志；因此密钥泄露等于控制权泄露，必须轮换能力可用。
- 明文 HTTP 模式下密钥本身不加密传输，这一点在 README 的安全提示里明示。
