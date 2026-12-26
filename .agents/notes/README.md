# .agents/notes/ — 决策与依据记录

记录「为什么这么定」，不记录「现在是什么」。现在的样子看 [docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md) 与代码。

## 两类记录

| 类型 | 触发源                         | 必须有                               |
| ---- | ------------------------------ | ------------------------------------ |
| 决策 | 在几个方案里挑一个             | `## 替代方案（强制）`                |
| 依据 | 勘察、评估、审查，产出支撑结论 | 可选；有下游决策时写 `## 支撑的决策` |

## 现有记录

不逐篇列清单，按文件名找：

- `2026-11-16-gate-cookie-over-basic-auth` — 为什么门禁用 cookie 而不是 Basic Auth
- `2026-12-26-basic-auth-with-session-cookie` — 当前为什么用 Basic Auth 首次登录 + 会话 cookie 放行 WebSocket
- `2026-12-26-dsh-native-panel` — 为什么用 DSH 原生主面板与状态驱动虚拟手机，而不是 iframe 或独立页面
- `2026-11-16-pre-signed-cookie-over-launch-token` — 为什么自己签 cookie 而不是用启动 token
- `2026-11-16-zero-runtime-dependencies` — 为什么不用 Schemastery
- `2026-11-16-mainland-hosting-domain-blocking` — 境内服务器对未备案域名的拦截实测

## 规则

见 [AGENTS.md](AGENTS.md)。
