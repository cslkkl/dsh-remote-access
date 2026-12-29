# tests/ — 可重复自动化回归

- 职责：使用 Node 内置 `node:test` 运行零依赖、离线、可重复的回归测试；不连真实 DSH、VPS 或浏览器。
- 入口：`npm test` → `node --test tests/*.test.mjs`；CI 在冒烟测试后执行。
- `audit.test.mjs`：401 与已登录设备分离、失败尝试聚合与高频标记、可信合并、UA 识别、保留期与上限清理、同 IP Safari版本/桌面模式 UA归并、旧版重复记录迁移；不读取真实凭据。
- `caddy.test.mjs`：站点片段 JSON 日志配置与轮转、旧模式兼容、部署脚本日志属主/权限/重载稳定等待与回滚文案、只读日志读取脚本边界。
- `boot-loader.test.mjs`：小肥鱼生图吉祥物内嵌/零外部请求、结构化 index 注入、窄屏/镜像保护/根挂载淡出/慢网说明，以及 SSH `-C` 与 Caddy `zstd gzip` 回退。
- `shell-art.test.mjs`：三款生图机壳透明 WebP 的 alpha 标志/尺寸/逐字节内嵌、真实逻辑视口与内屏几何不变、素材进入发布包清单。
- 在线浏览器/真实进程验证不属于此目录：见根 `AGENTS.md` 验证快照与发布记录；不得在这里写入真实 IP、密钥或 cookie。
