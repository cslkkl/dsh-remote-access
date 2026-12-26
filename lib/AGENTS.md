# lib/ — 规则层

继承根规则，见 [../AGENTS.md](../AGENTS.md)。

本目录特有约束：

- `lib/` 是产物也是源码：本仓无编译步骤，改完直接生效。因此任何改动都要过 `node --check`。
- 新文件必须登记到 [README.md](README.md) 的文件表，否则等于隐身。
- 不允许出现非 `node:` 的 `import`。理由见 [零依赖决策](../.agents/notes/2026-11-16-zero-runtime-dependencies.md)。
- `apply()` 内的注册都是 effect：新增的定时器、监听器、子进程必须挂到 `ctx.effect` 的清理函数上。
- 不在 `lib/` 里读环境变量以外的东西推断部署环境；可配的值走 `config.js`。
