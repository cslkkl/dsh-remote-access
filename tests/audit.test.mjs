import test from 'node:test'
import { strict as assert } from 'node:assert'
import {
  auditDeviceId,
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
  const failures = mergeFailureObservations({}, observations)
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
  const failures = mergeFailureObservations({}, failureObs)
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
    },
    NOW,
  )
  assert.equal(pruned.version, 2)
  assert.equal(pruned.devices.expired, undefined)
  assert.equal(pruned.failures.expired, undefined)
  assert.equal(Object.keys(pruned.devices).length, 1)
  assert.equal(Object.keys(pruned.failures).length, 1)
})
