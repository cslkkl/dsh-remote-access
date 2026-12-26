# 决策：零运行时依赖，不用 Schemastery 做配置校验（2026-11-16）

状态：生效

## 问题

DSH 插件的标准做法是 `export const Config = z.object({...})`，用 `@deepseek-ai/schemastery` 声明配置 Schema，由框架填默认值并校验。

本插件以 `link:` 方式装进 profile。
Node 解析模块时**跟随 symlink 的真实路径**（未开 `--preserve-symlinks`），于是从插件目录向上找 `node_modules` 会落到用户桌面，而不是 profile 的 `node_modules`。
`@deepseek-ai/schemastery` 因此解析不到，插件**加载即失败**。

## 决策

不引入 Schemastery。
`lib/config.js` 导出 `DEFAULT_CONFIG` 和 `normalizeConfig(raw)`：

- 默认值在这里合并。
- 非法值抛错，不静默取默认。

## 替代方案（强制）

- **在插件目录 `npm install` 一份 schemastery**：能跑，但让一个纯配置校验层引入了安装步骤与版本漂移风险，且外部使用者要多做一步。否定。
- **改走 `file:` 协议安装**：能解决解析问题，但那是使用者的安装方式约束，插件不该依赖它。否定。
- **不校验、直接读 config**：端口写错会变成"连不上但没有线索"的排查地狱。否定。

## 影响

- 收益：插件零运行时依赖，`link:` / 打包 / 本地路径三种安装方式都能加载。
- 代价：没有 Schema 驱动的设置界面，配置只能通过 `cordis.patch.yml` 手写。
- 约束：新增配置项必须同时改 `DEFAULT_CONFIG`、`normalizeConfig` 的类型检查、以及 README 的配置表，三处漏一处就等于没有这个键。
