## Postmortem: 审计日志属主导致 Caddy 重启失败（2026-12-27）

- 摘要：首次把设备审计部署到真实 VPS 时，root 运行的 `caddy validate` 创建了 root 属主的日志文件，caddy 服务无法打开日志并进入 auto-restart；公网入口短暂不可用，修复文件属主后 `systemctl is-active` 恢复 active，端口 80 监听与真实入口 HTTP 200 恢复。
- 时间线：在真实 Host 调用 `POST /sessions/setup` → 脚本报 `[6/6] 服务状态 activating` 并返回失败；只读 SSH 检查发现 service `activating (auto-restart)`、journal 为 `open /var/log/caddy/dsh-remote-access-access.log: permission denied`；立即 `chown -R caddy:caddy /var/log/caddy`、文件 600、restart 并确认 active；随后真实入口探针 HTTP 200 且 `/sessions` 出现记录。
- 根因：provision 只对日志目录 chown，未预创建日志文件并在 root 的 validate 之后重新纠正属主；末尾仅调用一次 `systemctl is-active`，把短暂 activating/failed 当成普通非零失败，也没有重载后的稳定检查与回滚。
- 防再犯：脚本预创建日志文件并 `chown caddy:caddy`、`chmod 600`，validate 后再次纠正；重载后轮询最多 20 秒确认 active 并复检，失败回滚配置、重启旧服务。`tests/caddy.test.mjs` 与 smoke 固化脚本断言；真实 VPS 已恢复，后续真实入口探针与审计记录清理见发布验证。
- 关联：[架构审计与部署](../ARCHITECTURE.md) · [操作指南部署与安全边界](../GUIDE.md) · [安全策略](../../SECURITY.md)
