/**
 * browser-session cookie 的签名实现。
 *
 * 算法照抄 DSH 宿主（`dsh-client-connection/lib/index.js`），不自创：
 *
 * | 步 | 宿主出处 |
 * |---|---|
 * | 密钥 = `.credentials.yaml` 的 records 段合体键 `client-connection/browser-session` → `payload.secret` | storedSecret |
 * | cookie 名 = `dsh-auth-` + base64url(sha256(authority)) | cookieName |
 * | payload = `{version:1, authority, issuedAt, expiresAt}` | encodeCookie 调用点 |
 * | 值 = `v1.<base64url(JSON(payload))>.` + base64url(HMAC-SHA256(secret, body)) | encodeCookie |
 *
 * ## 两条实测钉住的约束（改之前先看这里）
 *
 * 1. **authority 必须与浏览器实际发出的 Host 头逐字一致**。
 *    浏览器访问 `https://1.2.3.4/` 时发的是 `Host: 1.2.3.4`（默认端口被省略），
 *    所以 authority 是 `1.2.3.4`，**不是** `1.2.3.4:443`。签成带端口的会 401。
 *
 * 2. **有效期不能超过配置的 `cookieMaxAgeDays`**（默认 30 天）。
 *    签 365 天会被宿主直接拒绝（401），必须先调大该配置。
 */

import { createHash, createHmac } from 'node:crypto'

/** records 段名。 */
const RECORDS_KEY = 'records'
/** 合体键：一个键，不是两层。 */
const BROWSER_SESSION_KEY = 'client-connection/browser-session'
/** 宿主写死的 secret 长度。 */
const SECRET_BYTES = 32
const PAYLOAD_VERSION = 1
const COOKIE_PREFIX = 'dsh-auth-'
const DAY_MILLISECONDS = 1440 * 60 * 1000

/**
 * base64url 编码（宿主 `encodeBase64Url` 的同构实现）。
 * @param {Buffer|string} value 待编码内容
 * @returns {string}
 */
export function encodeBase64Url(value) {
  return Buffer.from(value).toString('base64').replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/u, '')
}

/**
 * base64url 解码；非法输入返回 undefined。
 * @param {string} value
 * @returns {Buffer|undefined}
 */
export function decodeBase64Url(value) {
  if (!/^[A-Za-z0-9_-]*$/u.test(value) || value.length % 4 === 1) return undefined
  const padding = '='.repeat((4 - (value.length % 4)) % 4)
  const decoded = Buffer.from(value.replaceAll('-', '+').replaceAll('_', '/') + padding, 'base64')
  return encodeBase64Url(decoded) === value ? decoded : undefined
}

/**
 * 从 `.credentials.yaml` 全文里取 browser-session 的 secret。
 * @param {string} text 凭证文件全文
 * @returns {{ok: true, secret: Buffer} | {ok: false, problem: string}}
 */
export function extractBrowserSessionSecret(text) {
  const lines = String(text ?? '').split(/\r?\n/u)
  let recordsIndent
  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index] ?? ''
    const trimmed = raw.trim()
    if (trimmed === '' || trimmed.startsWith('#')) continue
    const indent = raw.length - raw.trimStart().length
    if (indent === 0) {
      recordsIndent = trimmed.startsWith(`${RECORDS_KEY}:`) ? indent : undefined
      continue
    }
    if (recordsIndent === undefined || indent <= recordsIndent) continue
    if (trimmed !== `${BROWSER_SESSION_KEY}:`) continue
    const rawSecret = readPayloadSecret(lines, index + 1, indent)
    if (rawSecret === undefined) return { ok: false, problem: 'malformed' }
    const decoded = decodeBase64Url(rawSecret)
    if (decoded === undefined || decoded.byteLength !== SECRET_BYTES) {
      return { ok: false, problem: 'malformed' }
    }
    return { ok: true, secret: decoded }
  }
  return { ok: false, problem: 'missing' }
}

/**
 * 从合体键那一行往下读到 `payload.secret`。
 * @param {string[]} lines
 * @param {number} from 起始行下标
 * @param {number} ownerIndent 合体键缩进
 * @returns {string|undefined}
 */
function readPayloadSecret(lines, from, ownerIndent) {
  for (let index = from; index < lines.length; index += 1) {
    const raw = lines[index] ?? ''
    const trimmed = raw.trim()
    if (trimmed === '' || trimmed.startsWith('#')) continue
    const indent = raw.length - raw.trimStart().length
    if (indent <= ownerIndent) return undefined
    const match = /^secret:\s*(.+)$/u.exec(trimmed)
    if (match !== null) {
      const value = (match[1] ?? '').trim()
      return value === '' ? undefined : value
    }
  }
  return undefined
}

/**
 * cookie 名：`dsh-auth-` + base64url(sha256(authority))。
 * @param {string} authority 必须与实际连的地址逐字一致
 * @returns {string}
 */
export function cookieName(authority) {
  return COOKIE_PREFIX + encodeBase64Url(createHash('sha256').update(authority).digest())
}

/**
 * 签一个 cookie 值。
 * @param {Buffer} secret 密钥字节
 * @param {{version:number, authority:string, issuedAt:number, expiresAt:number}} payload
 * @returns {string}
 */
export function encodeCookie(secret, payload) {
  const body = encodeBase64Url(Buffer.from(JSON.stringify(payload), 'utf8'))
  const signature = createHmac('sha256', secret).update(body).digest()
  return `v1.${body}.${encodeBase64Url(signature)}`
}

/**
 * 一步签发：名 + 值 + 载荷。
 * @param {Buffer} secret 密钥字节
 * @param {string} authority `host` 或 `host:port`，逐字匹配
 * @param {number} issuedAt 签发时刻（ms）
 * @param {number} maxAgeDays 寿命（天），不得超过宿主的 cookieMaxAgeDays
 * @returns {{name: string, value: string, payload: object}}
 */
export function signCookie(secret, authority, issuedAt, maxAgeDays = 30) {
  const maxAgeMilliseconds = maxAgeDays * DAY_MILLISECONDS
  const payload = {
    version: PAYLOAD_VERSION,
    authority,
    issuedAt,
    expiresAt: issuedAt + maxAgeMilliseconds,
  }
  return { name: cookieName(authority), value: encodeCookie(secret, payload), payload }
}

/**
 * 拼出可直接放进 `Cookie:` 头的一段。
 * @param {string} name
 * @param {string} value
 * @returns {string}
 */
export function cookieHeader(name, value) {
  return `${name}=${value}`
}
