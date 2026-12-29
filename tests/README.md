# tests/ — 可重复自动化回归

- 职责：使用 Node 内置 `node:test` 运行零依赖、离线、可重复的回归测试；不连真实 DSH、VPS 或浏览器。
- 入口：`npm test` → `node --test tests/*.test.mjs`；CI 在冒烟测试后执行。
- `audit.test.mjs`：401 与已登录设备分离、失败尝试聚合与高频标记、可信合并、UA 识别、保留期与上限清理、同 IP Safari版本/桌面模式 UA归并、旧版重复记录迁移；不读取真实凭据。
- `caddy.test.mjs`：站点片段 JSON 日志配置与轮转、旧模式兼容、部署脚本日志属主/权限/重载稳定等待与回滚文案、只读日志读取脚本边界。
- `boot-loader.test.mjs`：小肥鱼生图吉祥物内嵌/零外部请求、结构化 index 注入、窄屏/镜像保护/根挂载淡出/慢网说明，以及 SSH `-C` 与 Caddy `zstd gzip` 回退。
- `phone-shell.test.mjs`：纯 CSS 三机几何（rim/outer/视口）、金属框+screen 黑玻璃圈+屏内镜头/玻璃结构、iOS 状态栏顺序、单处手势条、生图素材与引用清理回归。
- `browser-compat.test.mjs`：旧手机内核（ArkWeb 类）文件/PDF 预览兼容回归——VM 加载完整 Client，删新 API、模拟 `dsh-resource:` 空 hostname，验证 16 项 polyfill 语义、`RegExp.escape` 与 sumPrecise 边界、base64/hex 编解码、URL 回填范围、blob module Worker 前置/回退/幂等，以及现代内核 sentinel 零覆盖。
- 在线浏览器/真实进程验证不属于此目录：见根 `AGENTS.md` 验证快照与发布记录；不得在这里写入真实 IP、密钥或 cookie。
