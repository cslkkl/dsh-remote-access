/**
 * 插件配置与规范化。
 *
 * ## 为什么不用 Schemastery
 *
 * 本插件以 `link:` 方式装进 profile，Node 解析模块时跟随 symlink 的真实路径
 * （`--preserve-symlinks` 未开启），于是从插件目录向上找 `node_modules` 会落到
 * 用户桌面而不是 profile，`@deepseek-ai/schemastery` 解析不到、插件直接加载失败。
 *
 * 与其为一个纯校验层引入安装步骤，不如自己校验：默认值在这里合并，非法值在
 * {@link normalizeConfig} 里显式报错 —— 也符合"配置错误要大声失败"的要求。
 */

/**
 * 主机名/IPv4/IPv6 白名单校验：拒绝空白、引号、花括号、斜杠、`@`、`?`、`#` 等
 * 会破坏 Caddyfile 站点地址或被 ssh 当选项解析的字符；也拒绝以 `-` 开头。
 * 域名与 vpsHost 都不允许带端口（端口走 publicPort）。
 * @param {unknown} value
 */
export function isSafeHost(value) {
  const v = String(value ?? '')
  if (v === '' || v.length > 253) return false
  if (v.startsWith('-') || /[\s'"{}()<>\\/@?#:;|&$`^]/u.test(v)) return false
  if (v.includes(':')) return /^[0-9a-fA-F.]*:[0-9a-fA-F.:]+$/u.test(v)
  return /^[A-Za-z0-9]([A-Za-z0-9._-]{0,251}[A-Za-z0-9])?$/u.test(v)
}

/**
 * SSH 用户白名单：字母数字开头，允许 `._-`；防 `${user}@${host}` 被 ssh 解析为选项。
 * @param {unknown} value
 */
export function isSafeSshUser(value) {
  const v = String(value ?? '')
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/u.test(v)
}

/** 默认配置。 */
export const DEFAULT_CONFIG = Object.freeze({
  vpsHost: '',
  sshPort: 22,
  sshUser: 'root',
  sshKeyPath: '',
  localPort: 3080,
  remotePort: 18080,
  scheme: 'http',
  publicPort: 80,
  domain: '',
  gateSecret: '',
  passwordHash: '',
  passwordUser: 'dsh',
  magpiePath: '',
  cookieMaxAgeDays: 30,
})

/**
 * 校验并合并配置。非法值抛错而不是静默取默认 —— 静默会把"端口写错"
 * 变成"连不上但没有线索"。
 *
 * @param {Record<string, unknown>|undefined} raw loader 传入的配置
 * @returns {typeof DEFAULT_CONFIG}
 */
export function normalizeConfig(raw) {
  const merged = { ...DEFAULT_CONFIG, ...(raw ?? {}) }

  for (const key of [
    'vpsHost',
    'sshUser',
    'sshKeyPath',
    'domain',
    'gateSecret',
    'passwordHash',
    'passwordUser',
    'magpiePath',
    'scheme',
  ]) {
    if (typeof merged[key] !== 'string') {
      throw new Error(`dsh-remote-station: 配置项 ${key} 必须是字符串`)
    }
  }

  for (const key of ['sshPort', 'localPort', 'remotePort', 'publicPort', 'cookieMaxAgeDays']) {
    const value = merged[key]
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
      throw new Error(`dsh-remote-station: 配置项 ${key} 必须是正整数`)
    }
  }

  if (merged.scheme !== 'http' && merged.scheme !== 'https') {
    throw new Error('dsh-remote-station: scheme 只能是 http 或 https')
  }
  if (merged.scheme === 'https' && merged.domain === '') {
    throw new Error('dsh-remote-station: scheme 为 https 时必须提供 domain')
  }
  if (
    merged.sshPort > 65535 ||
    merged.localPort > 65535 ||
    merged.remotePort > 65535 ||
    merged.publicPort > 65535
  ) {
    throw new Error('dsh-remote-station: 端口必须在 1..65535 之间')
  }

  return merged
}
