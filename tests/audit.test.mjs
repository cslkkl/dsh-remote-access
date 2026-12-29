import test from 'node:test'
import { strict as assert } from 'node:assert'
import {
  auditDeviceId,
  canonicalizeAuditStore,
  describeClient,
  mergeDeviceObservations,
  mergeFailureObservations,
  parseCaddyAccessLog,
  parseCaddyAuthFailures,
  pruneAuditStore,
  summarizeDevices,
} from '../lib/audit.js'

const NOW = Date.UTC(2026, 11, 27, 3, 0, 0)
const androidUa =
  'Mozilla/5.0 (Linux; Android 17; Xiaomi 18 Pro Max) AppleWebKit/537.36 Chrome/152.0 Mobile Safari/537.36'
const edgeUa =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/152.0 Safari/537.36 Edg/152.0'
const entry = (ts, status, ip, ua, uri = '/') =>
  JSON.stringify({
    logger: 'http.log.access',
    msg: 'handled request',
    ts,
    status,
    request: { remote_ip: ip, headers: { 'User-Agent': [ua] }, method: 'GET', uri },
  })

test('401 是失败尝试，不计入已登录设备', () => {
  const text = [
    'DRA_LOG_PRESENT',
    entry(NOW / 1000 - 120, 401, '203.0.113.9', 'Bad-Bot'),
    entry(NOW / 1000 - 45, 200, '203.0.113.20', edgeUa, '/?x=secret'),
    entry(NOW / 1000 - 20, 200, '203.0.113.30', androidUa, '/api/remote.mux'),
    entry(NOW / 1000 - 5, 101, '203.0.113.30', androidUa, '/api/remote.mux'),
  ].join('\n')
  const observations = parseCaddyAccessLog(text, NOW)
  assert.equal(observations.length, 2)
  const phone = observations.find((item) => item.os === 'Android')
  assert.equal(phone.browser, 'Chrome')
  assert.equal(phone.requests, 2)
  assert.equal(phone.lastPath, '/api/remote.mux')
  assert.equal(phone.lastStatus, 101)
  const edge = observations.find((item) => item.os === 'Windows')
  assert.equal(edge.lastPath, '/') // query string is deliberately not persisted.
  assert.equal(auditDeviceId('203.0.113.30', androidUa), phone.id)
})

test('可信标记跨轮询保留，请求计数累加', () => {
  const observations = parseCaddyAccessLog(entry(NOW / 1000 - 10, 200, '203.0.113.30', androidUa), NOW)
  const first = mergeDeviceObservations({}, observations, NOW)
  const id = observations[0].id
  first.devices[id].trusted = true
  first.devices[id].trustedAt = new Date(NOW).toISOString()
  const later = parseCaddyAccessLog(
    entry(NOW / 1000 + 5, 101, '203.0.113.30', androidUa, '/api/remote.mux'),
    NOW + 10_000,
  )
  const again = mergeDeviceObservations(first.devices, later, NOW + 10_000)
  assert.equal(again.devices[id].trusted, true)
  assert.equal(again.devices[id].requests, 2)
  assert.equal(again.devices[id].lastPath, '/api/remote.mux')
  const summary = summarizeDevices(again, NOW + 10_000)
  assert.equal(summary.unknownCount, 0)
  assert.equal(summary.onlineCount, 1)
})

test('失败尝试聚合与高频标记独立于设备名单', () => {
  const text = Array.from({ length: 6 }, (_, index) =>
    entry(NOW / 1000 - 100 + index * 3, 401, '203.0.113.9', 'Bad-Bot'),
  ).join('\n')
  const observations = parseCaddyAuthFailures(text, NOW)
  assert.equal(observations.length, 1)
  assert.equal(observations[0].attempts, 6)
  const failures = mergeFailureObservations({}, observations).failures
  const summary = summarizeDevices({ devices: {}, failures }, NOW)
  assert.equal(summary.total, 0)
  assert.equal(summary.failedAttempts, 6)
  assert.equal(summary.suspiciousFailures, 1)
  assert.equal(summary.failures[0].suspicious, true)
  assert.equal(JSON.stringify(summary).includes('password'), false)
})

test('UA 识别保守且支持 HarmonyOS', () => {
  assert.equal(
    describeClient('Mozilla/5.0 (Linux; HarmonyOS 7.0) HuaweiBrowser/20.0').label,
    '华为浏览器 · HarmonyOS',
  )
  assert.equal(describeClient('curl/8.0').label, 'curl · 未知系统')
  assert.equal(describeClient('').label, '未知浏览器 · 未知系统')
})

test('按保留期和数量上限自动清理', () => {
  const observations = parseCaddyAccessLog(entry(NOW / 1000 - 10, 200, '203.0.113.30', androidUa), NOW)
  const merged = mergeDeviceObservations({}, observations, NOW)
  const failureObs = parseCaddyAuthFailures(entry(NOW / 1000 - 10, 401, '203.0.113.9', 'Bad-Bot'), NOW)
  const failures = mergeFailureObservations({}, failureObs, merged.seenLines).failures
  const pruned = pruneAuditStore(
    {
      devices: {
        expired: { lastSeen: new Date(NOW - 91 * 86_400_000).toISOString() },
        ...merged.devices,
      },
      failures: {
        expired: { lastSeen: new Date(NOW - 8 * 86_400_000).toISOString(), attempts: 3 },
        ...failures,
      },
      seenLines: merged.seenLines,
    },
    NOW,
  )
  assert.equal(pruned.version, 3)
  assert.equal(pruned.devices.expired, undefined)
  assert.equal(pruned.failures.expired, undefined)
  assert.equal(Object.keys(pruned.devices).length, 1)
  assert.equal(Object.keys(pruned.failures).length, 1)
})

test('同一 IP 的 Safari 版本/桌面模式 UA 变化合并，仍区分不同浏览器', () => {
  const ip = '203.0.113.132'
  const ios27 =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2.1 Mobile/15E148 Safari/604.1'
  const ios18DesktopMode =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1'
  const chromeIos =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/152.0.0.0 Mobile/15E148 Safari/604.1'
  assert.notEqual(ios27, ios18DesktopMode)
  assert.equal(describeClient(ios27).label, describeClient(ios18DesktopMode).label)
  const phoneId = auditDeviceId(ip, ios27)
  assert.equal(phoneId, auditDeviceId(ip, ios18DesktopMode))
  assert.notEqual(phoneId, auditDeviceId(ip, chromeIos))
  const first = parseCaddyAccessLog(entry(NOW / 1000, 200, ip, ios27), NOW + 1000)
  const second = parseCaddyAccessLog(entry(NOW / 1000 + 5, 200, ip, ios18DesktopMode), NOW + 6000)
  const started = mergeDeviceObservations({}, first, NOW + 1000)
  const merged = mergeDeviceObservations(started.devices, second, NOW + 6000, started.seenLines)
  assert.equal(Object.keys(merged.devices).length, 1)
  assert.equal(merged.devices[phoneId].requests, 2)
})

test('重复读取同一窗口日志不再翻倍计数，新行继续累加', () => {
  const ip = '203.0.113.30'
  const text = [
    entry(NOW / 1000 - 30, 200, ip, androidUa, '/'),
    entry(NOW / 1000 - 20, 200, ip, androidUa, '/app.js'),
  ].join('\n')
  const observations = parseCaddyAccessLog(text, NOW)
  const id = observations[0].id
  const first = mergeDeviceObservations({}, observations, NOW)
  assert.equal(first.devices[id].requests, 2)
  // 20 秒后重读同一 tail 窗口：行指纹全部已见，计数与 lastSeen 都不动。
  const again = mergeDeviceObservations(first.devices, observations, NOW + 20_000, first.seenLines)
  assert.equal(again.devices[id].requests, 2)
  assert.equal(again.devices[id].lastSeen, first.devices[id].lastSeen)
  // 新行照常累加。
  const fresh = parseCaddyAccessLog(entry(NOW / 1000 + 10, 200, ip, androidUa, '/new'), NOW + 40_000)
  const third = mergeDeviceObservations(again.devices, fresh, NOW + 40_000, again.seenLines)
  assert.equal(third.devices[id].requests, 3)
  // 设备与失败共享同一 FIFO：同一行不会既进 requests 又进 attempts，重复读失败也不翻倍。
  const failText = [
    entry(NOW / 1000 - 5, 401, '203.0.113.9', 'Bad-Bot'),
    entry(NOW / 1000 - 4, 401, '203.0.113.9', 'Bad-Bot', '/login'),
  ].join('\n')
  const failObs = parseCaddyAuthFailures(failText, NOW)
  const f1 = mergeFailureObservations({}, failObs, third.seenLines)
  assert.equal(Object.values(f1.failures)[0].attempts, 2)
  const f2 = mergeFailureObservations(f1.failures, failObs, f1.seenLines)
  assert.equal(Object.values(f2.failures)[0].attempts, 2)
})

test('旧版按完整 UA 拆出的多条设备自动归并，保留累计请求、最早时间和可信标记', () => {
  const ip = '203.0.113.132'
  const ios27 =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 Version/27.2.1 Mobile/15E148 Safari/604.1'
  const ios18 =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Version/27.2 Mobile/15E148 Safari/604.1'
  const canonical = canonicalizeAuditStore({
    version: 2,
    devices: {
      legacyA: {
        id: 'legacyA',
        ip,
        userAgent: ios27,
        firstSeen: new Date(NOW).toISOString(),
        lastSeen: new Date(NOW + 1000).toISOString(),
        requests: 1163,
        trusted: false,
      },
      legacyB: {
        id: 'legacyB',
        ip,
        userAgent: ios18,
        firstSeen: new Date(NOW + 2000).toISOString(),
        lastSeen: new Date(NOW + 3000).toISOString(),
        requests: 119,
        trusted: true,
        trustedAt: new Date(NOW + 2500).toISOString(),
      },
    },
    failures: {
      fa: {
        id: 'fa',
        ip,
        userAgent: ios27,
        firstSeen: new Date(NOW).toISOString(),
        lastSeen: new Date(NOW + 1000).toISOString(),
        attempts: 3,
        lastPath: '/',
      },
      fb: {
        id: 'fb',
        ip,
        userAgent: ios18,
        firstSeen: new Date(NOW + 2000).toISOString(),
        lastSeen: new Date(NOW + 3000).toISOString(),
        attempts: 2,
        lastPath: '/login',
      },
    },
    updatedAt: new Date(NOW).toISOString(),
  })
  assert.equal(canonical.changed, true)
  assert.equal(canonical.store.version, 3)
  const id = auditDeviceId(ip, ios27)
  assert.equal(Object.keys(canonical.store.devices).length, 1)
  assert.equal(canonical.store.devices[id].requests, 1282)
  assert.equal(canonical.store.devices[id].trusted, true)
  assert.equal(canonical.store.devices[id].firstSeen, new Date(NOW).toISOString())
  assert.equal(canonical.store.devices[id].lastSeen, new Date(NOW + 3000).toISOString())
  assert.equal(canonical.store.failures[id].attempts, 5)
  assert.equal(canonical.store.failures[id].lastPath, '/login')
})
