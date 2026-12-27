import test from 'node:test'
import { strict as assert } from 'node:assert'
import {
  AUDIT_LOG_PATH,
  renderAuditLogReaderScript,
  renderCaddyfile,
  renderProvisionScript,
  renderSiteBlock,
} from '../lib/caddy.js'

const options = {
  scheme: 'http',
  hostHeader: '203.0.113.20',
  publicPort: 80,
  remotePort: 18080,
  gateSecret: 'fixture-gate',
  dshCookie: 'dsh-auth-fixture=fixture',
  passwordHash: '$2a$14$012345678901234567890u0123456789012345678901234567890123',
  passwordUser: 'dsh',
}

test('站点片段带 JSON 访问日志，日志路径与轮转明确', () => {
  const site = renderSiteBlock(options)
  assert.ok(site.includes(`output file ${AUDIT_LOG_PATH}`))
  assert.ok(site.includes('roll_size 2mb'))
  assert.ok(site.includes('roll_keep 3'))
  assert.ok(site.includes('roll_keep_for 168h'))
  assert.ok(site.includes('format json'))
  assert.ok(!site.includes('log_credentials'))
})

test('旧的一次性密钥模式也带审计日志', () => {
  const site = renderSiteBlock({ ...options, passwordHash: '' })
  assert.ok(site.includes('output file /var/log/caddy/dsh-remote-access-access.log'))
  assert.ok(site.includes('@locked'))
})

test('部署脚本预创建日志、双重纠正属主并等待 Caddy 稳定', () => {
  const script = renderProvisionScript({
    mainfile: renderCaddyfile(options),
    snippet: renderSiteBlock(options),
    exposeCa: false,
  })
  assert.ok(script.includes('LOG=/var/log/caddy/dsh-remote-access-access.log'))
  assert.ok(script.includes('touch "$LOG"'))
  assert.ok(script.indexOf('chown caddy:caddy "$LOG"') > script.indexOf('caddy validate'))
  assert.ok(script.includes('chmod 600 "$LOG"'))
  assert.ok(script.includes('systemctl reset-failed caddy'))
  assert.ok(script.includes('Caddy 重载后未稳定运行'))
  assert.ok(script.includes('if [ "$ACTIVE" != "1" ]'))
})

test('日志读取脚本只做存在性判断和 tail，不写远端', () => {
  const script = renderAuditLogReaderScript()
  assert.ok(script.includes('DRA_LOG_MISSING'))
  assert.ok(script.includes('DRA_LOG_PRESENT'))
  assert.ok(script.includes(`tail -n 4000 ${AUDIT_LOG_PATH}`))
  assert.ok(!script.includes('chmod'))
  assert.ok(!script.includes('crontab'))
  assert.ok(!script.includes('curl '))
})
