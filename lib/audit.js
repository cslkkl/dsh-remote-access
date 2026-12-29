/**
 * 已登录设备审计。
 *
 * 数据源是 Caddy 的 JSON 访问日志：basic_auth 失败是 401，不会进入审计；
 * 认证成功后的页面/静态资源/API/WebSocket 请求由 Caddy 记录 remote_ip、
 * User-Agent、时间、状态与方法。插件从服务器只读 tail 当前日志，按
 * (remote_ip + 浏览器/系统家族) 聚合，不读取 cookie 或 Authorization。
 * Safari 会随版本或桌面/移动模式改变完整 UA；完整 UA 仅展示，不参与设备 ID。
 *
 * 计数去重：tail 窗口每轮会重复读到旧日志行。每行日志取 sha1 前 12 hex
 * 作为指纹，全局 FIFO（MAX_SEEN_LINES）记录已计数的行；requests/attempts
 * 只为没见过的行 +1，重复轮询不再翻倍。
 *
 * trusted 是本地人工确认标记，用于把新设备标成“可信”；它不是单独的
 * 身份凭证。真正强制全部设备下线仍靠 rotate 轮换 gateSecret / 密码。
 */

import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const STORE_DIR = 'dsh-remote-access'
const STORE_FILE = 'devices.json'
const ONLINE_WINDOW_MS = 90_000
const DEVICE_RETENTION_DAYS = 90
const FAILURE_RETENTION_DAYS = 7
const MAX_DEVICE_RECORDS = 200
const MAX_FAILURE_RECORDS = 100
const SUSPICIOUS_FAILURES = 5
/** tail 窗口 4000 行；FIFO 保留同量级即可覆盖重复读取，宁可极端情况少量重复也不无限增长。 */
const MAX_SEEN_LINES = 4000

/**
 * 单行日志指纹。Caddy 日志 append-only，同一行在后续窗口逐字重复出现。
 * @param {string} line
 */
function lineHash(line) {
  return createHash('sha1').update(line).digest('hex').slice(0, 12)
}

/**
 * 从观察值里数出没见过的行并登记；返回增量。
 * @param {Set<string>} seen
 * @param {any} observed
 */
function countFreshLines(seen, observed) {
  if (!Array.isArray(observed.lineHashes)) return null
  let inc = 0
  for (const h of observed.lineHashes) {
    if (!seen.has(h)) {
      seen.add(h)
      inc += 1
    }
  }
  return inc
}

/**
 * @param {Set<string>} seen
 */
function seenArray(seen) {
  const arr = [...seen]
  return arr.length > MAX_SEEN_LINES ? arr.slice(arr.length - MAX_SEEN_LINES) : arr
}

/**
 * @param {string} dshHome
 */
function storePath(dshHome) {
  return join(dshHome, STORE_DIR, STORE_FILE)
}

/**
 * 稳定设备指纹：同一 IP 下同一浏览器/系统家族归为一台，避免 Safari
 * 版本号或桌面模式切换把同一部手机裂成多条；不同浏览器仍分开。
 * @param {string} ip
 * @param {string} userAgent
 */
export function auditDeviceId(ip, userAgent) {
  const client = describeClient(userAgent)
  return createHash('sha256').update(`${ip}\n${client.browser}\n${client.os}`).digest('hex').slice(0, 16)
}

/**
 * 零依赖的保守 UA 识别；未知就显示未知，不猜测具体机型。
 * @param {string} userAgent
 */
export function describeClient(userAgent) {
  const ua = String(userAgent || '')
  let browser = '未知浏览器'
  if (/MicroMessenger\//iu.test(ua)) browser = '微信内置浏览器'
  else if (/HuaweiBrowser\//iu.test(ua)) browser = '华为浏览器'
  else if (/Edg(?:e|A|iOS)?\//iu.test(ua)) browser = 'Microsoft Edge'
  else if (/OPR\//iu.test(ua)) browser = 'Opera'
  else if (/Firefox\/|FxiOS\//iu.test(ua)) browser = 'Firefox'
  else if (/CriOS\//iu.test(ua)) browser = 'Chrome · iOS'
  else if (/Chrome\//iu.test(ua)) browser = 'Chrome'
  else if (/Safari\//iu.test(ua)) browser = 'Safari'
  else if (/^curl\//iu.test(ua)) browser = 'curl'
  else if (/^Microsoft-WebDAV|^Windows-Update|^python-requests|^node/iu.test(ua)) browser = '非浏览器客户端'

  let os = '未知系统'
  if (/HarmonyOS/iu.test(ua)) os = 'HarmonyOS'
  else if (/iPhone|iPad|iPod/iu.test(ua)) os = 'iOS / iPadOS'
  else if (/Android/iu.test(ua)) os = 'Android'
  else if (/Windows NT/iu.test(ua)) os = 'Windows'
  else if (/Mac OS X|Macintosh/iu.test(ua)) os = 'macOS'
  else if (/Linux/iu.test(ua)) os = 'Linux'
  return { browser, os, label: `${browser} · ${os}` }
}

/**
 * @param {Record<string, unknown>} headers
 * @param {string} name
 */
function headerValue(headers, name) {
  if (!headers || typeof headers !== 'object') return ''
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() !== name) continue
    if (Array.isArray(value)) return String(value[0] ?? '')
    return String(value ?? '')
  }
  return ''
}

/**
 * 解析 Caddy JSON access log，仅保留越过门禁的请求并聚合为设备观察值。
 * 每个观察值携带 lineHashes，供 merge 阶段按行去重。
 * @param {string} text
 * @param {number} fallbackNow
 */
export function parseCaddyAccessLog(text, fallbackNow = Date.now()) {
  /** @type {Map<string, any>} */
  const devices = new Map()
  for (const raw of String(text || '').split(/\r?\n/u)) {
    const line = raw.trim()
    if (!line.startsWith('{')) continue
    let entry
    try {
      entry = JSON.parse(line)
    } catch {
      continue
    }
    if (!entry || typeof entry !== 'object') continue
    const request = entry.request
    if (!request || typeof request !== 'object') continue
    if (typeof entry.logger === 'string' && !entry.logger.includes('http.log.access')) continue
    const status = Number(entry.status)
    // 401 是 basic_auth 拒绝，不能算登录设备；其余状态来自已通过门禁的下游。
    if (status === 401) continue
    const ip = String(request.remote_ip || request.client_ip || '')
      .trim()
      .slice(0, 64)
    if (ip === '') continue
    const timestamp = Number(entry.ts) > 0 ? Number(entry.ts) * 1000 : fallbackNow
    const rawAgent = headerValue(request.headers, 'user-agent')
      .replace(/[\u0000-\u001f\u007f]/gu, '')
      .slice(0, 300)
    const client = describeClient(rawAgent)
    const id = auditDeviceId(ip, rawAgent)
    const existing = devices.get(id)
    const path = String(request.uri || '/')
      .split('?')[0]
      .slice(0, 160)
    const method = String(request.method || 'GET').slice(0, 12)
    const hash = lineHash(line)
    if (!existing) {
      devices.set(id, {
        id,
        ip,
        userAgent: rawAgent,
        ...client,
        firstSeen: new Date(timestamp).toISOString(),
        lastSeen: new Date(timestamp).toISOString(),
        requests: 1,
        lineHashes: [hash],
        lastPath: path,
        lastMethod: method,
        lastStatus: Number.isFinite(status) ? status : 0,
      })
      continue
    }
    existing.requests += 1
    existing.lineHashes.push(hash)
    if (timestamp < Date.parse(existing.firstSeen)) existing.firstSeen = new Date(timestamp).toISOString()
    if (timestamp >= Date.parse(existing.lastSeen)) {
      existing.lastSeen = new Date(timestamp).toISOString()
      existing.lastPath = path
      existing.lastMethod = method
      existing.lastStatus = Number.isFinite(status) ? status : 0
    }
  }
  return [...devices.values()]
}

/**
 * 聚合 basic_auth 返回 401 的失败尝试，仅用于异常提醒；这些记录不属于已登录设备。
 * @param {string} text
 * @param {number} fallbackNow
 */
export function parseCaddyAuthFailures(text, fallbackNow = Date.now()) {
  /** @type {Map<string, any>} */
  const failures = new Map()
  for (const raw of String(text || '').split(/\r?\n/u)) {
    const line = raw.trim()
    if (!line.startsWith('{')) continue
    let entry
    try {
      entry = JSON.parse(line)
    } catch {
      continue
    }
    if (!entry || Number(entry.status) !== 401) continue
    if (typeof entry.logger === 'string' && !entry.logger.includes('http.log.access')) continue
    const request = entry.request
    if (!request || typeof request !== 'object') continue
    const ip = String(request.remote_ip || request.client_ip || '')
      .trim()
      .slice(0, 64)
    if (ip === '') continue
    const timestamp = Number(entry.ts) > 0 ? Number(entry.ts) * 1000 : fallbackNow
    const rawAgent = headerValue(request.headers, 'user-agent')
      .replace(/[\u0000-\u001f\u007f]/gu, '')
      .slice(0, 300)
    const id = auditDeviceId(ip, rawAgent)
    const path = String(request.uri || '/')
      .split('?')[0]
      .slice(0, 160)
    const existing = failures.get(id)
    const hash = lineHash(line)
    if (!existing) {
      failures.set(id, {
        id,
        ip,
        userAgent: rawAgent,
        ...describeClient(rawAgent),
        firstSeen: new Date(timestamp).toISOString(),
        lastSeen: new Date(timestamp).toISOString(),
        attempts: 1,
        lineHashes: [hash],
        lastPath: path,
      })
      continue
    }
    existing.attempts += 1
    existing.lineHashes.push(hash)
    if (timestamp < Date.parse(existing.firstSeen)) existing.firstSeen = new Date(timestamp).toISOString()
    if (timestamp >= Date.parse(existing.lastSeen)) {
      existing.lastSeen = new Date(timestamp).toISOString()
      existing.lastPath = path
    }
  }
  return [...failures.values()]
}

/**
 * @param {string} dshHome
 */
export function canonicalizeAuditStore(parsed) {
  let changed = false
  const devices = {}
  for (const raw of Object.values(parsed?.devices || {})) {
    if (!raw || typeof raw !== 'object' || typeof raw.ip !== 'string') continue
    const rawAgent = String(raw.userAgent || '')
    const id = auditDeviceId(raw.ip, rawAgent)
    if (raw.id !== id) changed = true
    const record = {
      ...describeClient(rawAgent),
      ...raw,
      id,
      requests: Number(raw.requests) || 0,
      trusted: raw.trusted === true,
    }
    delete record.lineHashes
    const previous = devices[id]
    if (!previous) {
      devices[id] = record
      continue
    }
    changed = true
    const newer = Date.parse(record.lastSeen || '') >= Date.parse(previous.lastSeen || '')
    devices[id] = {
      ...previous,
      ...(newer ? record : {}),
      id,
      firstSeen:
        Date.parse(previous.firstSeen || '') <= Date.parse(record.firstSeen || '')
          ? previous.firstSeen
          : record.firstSeen,
      lastSeen: newer ? record.lastSeen : previous.lastSeen,
      requests: (Number(previous.requests) || 0) + record.requests,
      trusted: previous.trusted || record.trusted,
      trustedAt: previous.trustedAt || record.trustedAt || '',
    }
  }
  const failures = {}
  for (const raw of Object.values(parsed?.failures || {})) {
    if (!raw || typeof raw !== 'object' || typeof raw.ip !== 'string') continue
    const rawAgent = String(raw.userAgent || '')
    const id = auditDeviceId(raw.ip, rawAgent)
    if (raw.id !== id) changed = true
    const record = { ...describeClient(rawAgent), ...raw, id, attempts: Number(raw.attempts) || 0 }
    delete record.lineHashes
    const previous = failures[id]
    if (!previous) {
      failures[id] = record
      continue
    }
    changed = true
    const newer = Date.parse(record.lastSeen || '') >= Date.parse(previous.lastSeen || '')
    failures[id] = {
      ...previous,
      ...(newer ? record : {}),
      id,
      firstSeen:
        Date.parse(previous.firstSeen || '') <= Date.parse(record.firstSeen || '')
          ? previous.firstSeen
          : record.firstSeen,
      lastSeen: newer ? record.lastSeen : previous.lastSeen,
      attempts: (Number(previous.attempts) || 0) + record.attempts,
      lastPath: newer ? record.lastPath : previous.lastPath,
    }
  }
  return {
    changed,
    store: {
      version: 3,
      devices,
      failures,
      seenLines: Array.isArray(parsed?.seenLines) ? parsed.seenLines : [],
      updatedAt: String(parsed?.updatedAt || ''),
    },
  }
}

/**
 * @param {string} dshHome
 */
export function readDeviceStore(dshHome) {
  try {
    const parsed = JSON.parse(readFileSync(storePath(dshHome), 'utf8'))
    if (parsed && typeof parsed === 'object' && parsed.devices && typeof parsed.devices === 'object') {
      const canonical = canonicalizeAuditStore(parsed)
      if (canonical.changed || parsed.version !== 3) {
        try {
          writeDeviceStore(dshHome, canonical.store)
        } catch {
          // 迁移落盘失败仍返回合并后的内存结果，下次轮询重试。
        }
      }
      return canonical.store
    }
  } catch {
    // 首次启用或文件损坏时从空名单开始，不阻塞面板。
  }
  return { version: 3, devices: {}, failures: {}, seenLines: [], updatedAt: '' }
}

/**
 * @param {string} dshHome
 * @param {{version:number, devices:Record<string, any>, updatedAt:string}} store
 */
export function writeDeviceStore(dshHome, store) {
  const target = storePath(dshHome)
  mkdirSync(join(dshHome, STORE_DIR), { recursive: true })
  const temp = `${target}.${process.pid}.tmp`
  writeFileSync(temp, `${JSON.stringify(store, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
  renameSync(temp, target)
}

/**
 * 把本次日志观察值并入本机记录，保留人工 trusted 与最早 firstSeen。
 * 计数只为没见过的行 +1；observed.lineHashes 缺失时回退为直接累加（兼容旧调用）。
 * @param {Record<string, any>} existingDevices
 * @param {any[]} observations
 * @param {number} now
 * @param {string[]} [seenLines] 已计数行指纹 FIFO
 */
export function mergeDeviceObservations(existingDevices, observations, now = Date.now(), seenLines = []) {
  const next = { ...(existingDevices || {}) }
  const seen = new Set(Array.isArray(seenLines) ? seenLines : [])
  for (const observed of observations) {
    const inc = countFreshLines(seen, observed)
    const fallback = Number(observed.requests) || 0
    const effectiveInc = inc === null ? fallback : inc
    const payload = { ...observed }
    delete payload.lineHashes
    const previous = next[observed.id]
    if (!previous) {
      next[observed.id] = { ...payload, requests: effectiveInc, trusted: false, trustedAt: '' }
      continue
    }
    // 整批都是已见过的行：不动计数，也不把 lastSeen 拨新。
    if (effectiveInc === 0) continue
    const observedNewer = Date.parse(observed.lastSeen) >= Date.parse(previous.lastSeen)
    next[observed.id] = {
      ...previous,
      ...payload,
      firstSeen:
        Date.parse(previous.firstSeen) <= Date.parse(observed.firstSeen)
          ? previous.firstSeen
          : observed.firstSeen,
      lastSeen:
        Date.parse(previous.lastSeen) >= Date.parse(observed.lastSeen)
          ? previous.lastSeen
          : observed.lastSeen,
      requests: (Number(previous.requests) || 0) + effectiveInc,
      lastPath: observedNewer ? observed.lastPath : previous.lastPath,
      lastMethod: observedNewer ? observed.lastMethod : previous.lastMethod,
      lastStatus: observedNewer ? observed.lastStatus : previous.lastStatus,
      trusted: previous.trusted === true,
      trustedAt: previous.trusted === true ? previous.trustedAt || '' : '',
    }
  }
  return { version: 3, devices: next, seenLines: seenArray(seen), updatedAt: new Date(now).toISOString() }
}

/**
 * 失败尝试与设备观察共享同一份行指纹 FIFO（同一行日志只会属于其中一个桶）。
 * @param {Record<string, any>} existingFailures
 * @param {any[]} observations
 * @param {string[]} [seenLines]
 */
export function mergeFailureObservations(existingFailures, observations, seenLines = []) {
  const next = { ...(existingFailures || {}) }
  const seen = new Set(Array.isArray(seenLines) ? seenLines : [])
  for (const observed of observations) {
    const inc = countFreshLines(seen, observed)
    const fallback = Number(observed.attempts) || 0
    const effectiveInc = inc === null ? fallback : inc
    const payload = { ...observed }
    delete payload.lineHashes
    const previous = next[observed.id]
    if (!previous) {
      next[observed.id] = { ...payload, attempts: effectiveInc }
      continue
    }
    if (effectiveInc === 0) continue
    const observedNewer = Date.parse(observed.lastSeen) >= Date.parse(previous.lastSeen)
    next[observed.id] = {
      ...previous,
      ...payload,
      firstSeen:
        Date.parse(previous.firstSeen) <= Date.parse(observed.firstSeen)
          ? previous.firstSeen
          : observed.firstSeen,
      lastSeen: observedNewer ? observed.lastSeen : previous.lastSeen,
      attempts: (Number(previous.attempts) || 0) + effectiveInc,
      lastPath: observedNewer ? observed.lastPath : previous.lastPath,
    }
  }
  return { failures: next, seenLines: seenArray(seen) }
}

/**
 * 只保留保留期内、数量有上限的名单，防止设备记录无限增长。
 * @param {{devices?:Record<string,any>, failures?:Record<string,any>, seenLines?:string[]}} store
 * @param {number} now
 */
export function pruneAuditStore(store, now = Date.now()) {
  const keepRecent = (records, days, limit) => {
    const cutoff = now - days * 86_400_000
    return Object.fromEntries(
      Object.entries(records || {})
        .filter(([, record]) => Date.parse(record.lastSeen || '') >= cutoff)
        .sort((a, b) => Date.parse(b[1].lastSeen || '') - Date.parse(a[1].lastSeen || ''))
        .slice(0, limit),
    )
  }
  return {
    version: 3,
    devices: keepRecent(store.devices, DEVICE_RETENTION_DAYS, MAX_DEVICE_RECORDS),
    failures: keepRecent(store.failures, FAILURE_RETENTION_DAYS, MAX_FAILURE_RECORDS),
    seenLines: Array.isArray(store.seenLines) ? store.seenLines.slice(-MAX_SEEN_LINES) : [],
  }
}

/**
 * 输出给已鉴权本地面板的设备摘要；不包含 cookie/Authorization。
 * @param {{devices: Record<string, any>}} store
 * @param {number} now
 */
export function summarizeDevices(store, now = Date.now()) {
  const devices = Object.values(store.devices || {})
    .map((device) => ({
      id: device.id,
      label: device.label || '未知客户端',
      browser: device.browser || '未知浏览器',
      os: device.os || '未知系统',
      ip: device.ip || '',
      userAgent: device.userAgent || '',
      firstSeen: device.firstSeen || '',
      lastSeen: device.lastSeen || '',
      requests: Number(device.requests) || 0,
      lastPath: device.lastPath || '/',
      lastMethod: device.lastMethod || 'GET',
      lastStatus: Number(device.lastStatus) || 0,
      trusted: device.trusted === true,
      trustedAt: device.trustedAt || '',
      online: now - Date.parse(device.lastSeen || '') <= ONLINE_WINDOW_MS,
    }))
    .sort((a, b) => Date.parse(b.lastSeen) - Date.parse(a.lastSeen))
  const failures = Object.values(store.failures || {})
    .map((failure) => ({
      id: failure.id,
      label: failure.label || '未知客户端',
      ip: failure.ip || '',
      firstSeen: failure.firstSeen || '',
      lastSeen: failure.lastSeen || '',
      attempts: Number(failure.attempts) || 0,
      lastPath: failure.lastPath || '/',
      suspicious: (Number(failure.attempts) || 0) >= SUSPICIOUS_FAILURES,
    }))
    .sort((a, b) => Date.parse(b.lastSeen) - Date.parse(a.lastSeen))
  return {
    devices,
    failures,
    total: devices.length,
    onlineCount: devices.filter((device) => device.online).length,
    unknownCount: devices.filter((device) => !device.trusted).length,
    failedAttempts: failures.reduce((sum, failure) => sum + failure.attempts, 0),
    suspiciousFailures: failures.filter((failure) => failure.suspicious).length,
    suspiciousThreshold: SUSPICIOUS_FAILURES,
    onlineWindowSeconds: ONLINE_WINDOW_MS / 1000,
    deviceRetentionDays: DEVICE_RETENTION_DAYS,
    failureRetentionDays: FAILURE_RETENTION_DAYS,
  }
}
