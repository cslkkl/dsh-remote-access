import { createHash } from 'node:crypto'
import { readdir, readFile, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

import { probePort, resolveSshBinary, run, sshExec } from './ssh.js'
import { isSafeHost, isSafeSshUser } from './config.js'

/**
 * 面板 Host API：给 DSH Web 里的远程访问面板提供受宿主鉴权保护的本机接口。
 *
 * 这里只做三件事：把工具结果整理成前端可用的状态、接收表单参数、把公网入口
 * 并入宿主 connection.trustedHosts。密码明文只在请求内转交给既有工具，不落日志。
 */

/** Web 路由前缀；前端用相对地址 `dsh-remote-access/...` 调用。 */
export const PANEL_PREFIX = '/dsh-remote-access'

/**
 * 把对象写成 JSON 响应。
 * @param {import('node:http').ServerResponse} res
 * @param {number} status
 * @param {unknown} body
 */
function sendJson(res, status, body) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}

/**
 * 读取并解析有大小上限的 JSON 请求体。
 * @param {import('node:http').IncomingMessage} req
 * @param {number} [limit]
 * @returns {Promise<Record<string, unknown>>}
 */
async function readJsonBody(req, limit = 64 * 1024) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw Object.assign(new Error('请求体过大'), { status: 413 })
    chunks.push(chunk)
  }
  const text = Buffer.concat(chunks).toString('utf8').trim()
  if (text === '') return {}
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    throw Object.assign(new Error('请求体不是合法 JSON'), { status: 400 })
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw Object.assign(new Error('请求体必须是 JSON 对象'), { status: 400 })
  }
  return parsed
}

/**
 * 从面板表单提取 remote_access_setup 接受的参数。
 * @param {Record<string, unknown>} body
 * @returns {Record<string, unknown>}
 */
function setupArgs(body) {
  const args = {}
  for (const key of ['vpsHost', 'sshUser', 'sshKeyPath', 'domain', 'passwordUser']) {
    if (typeof body[key] === 'string') args[key] = body[key]
  }
  // 密码原样转交，不 trim；长度与空白由工具按用户输入处理。
  if (typeof body.password === 'string' && body.password !== '') args.password = body.password
  for (const key of ['sshPort', 'publicPort']) {
    if (typeof body[key] === 'number' && Number.isSafeInteger(body[key])) args[key] = body[key]
  }
  return args
}

/**
 * 读取计划中或已保存的公网入口 authority。
 * @param {{vpsHost?: string, domain?: string}} values
 * @returns {string}
 */
function plannedAuthority(values) {
  const domain = typeof values.domain === 'string' ? values.domain.trim() : ''
  const vpsHost = typeof values.vpsHost === 'string' ? values.vpsHost.trim() : ''
  if (domain !== '') return targetAuthority({ domain, vpsHost, scheme: 'https', publicPort: 443 })
  return vpsHost === '' ? '' : targetAuthority({ domain: '', vpsHost, scheme: 'http', publicPort: 80 })
}

/**
 * 计算 OpenSSH 公钥指纹（SHA256），只读取 .pub，不读取私钥内容。
 * @param {string} publicKeyText
 * @returns {string}
 */
function fingerprintOf(publicKeyText) {
  try {
    const blob = String(publicKeyText).trim().split(/\s+/u)[1]
    if (!blob) return ''
    const digest = createHash('sha256').update(Buffer.from(blob, 'base64')).digest('base64url')
    return `SHA256:${digest}`
  } catch {
    return ''
  }
}

/**
 * 自动发现本机默认私钥、OpenSSH 客户端与本机 DSH 入口。
 * @param {any} ctx
 * @param {string} requestedKeyPath
 */
async function detectLocal(ctx, requestedKeyPath) {
  const binary = resolveSshBinary()
  const versionResult = await run(binary, ['-V'], { timeoutMs: 5000 })
  const sshVersion = (versionResult.stderr || versionResult.stdout || '').trim().split(/\r?\n/u)[0] || ''
  const sshAvailable = versionResult.code === 0

  const keys = []
  const sshDir = join(homedir(), '.ssh')
  let names = []
  try {
    names = await readdir(sshDir)
  } catch {
    names = []
  }
  for (const [priority, name] of ['id_ed25519', 'id_ecdsa', 'id_rsa'].entries()) {
    if (!names.includes(name)) continue
    const keyPath = join(sshDir, name)
    try {
      const info = await stat(keyPath)
      if (!info.isFile()) continue
    } catch {
      continue
    }
    let fingerprint = ''
    try {
      fingerprint = fingerprintOf(await readFile(`${keyPath}.pub`, 'utf8'))
    } catch {
      fingerprint = ''
    }
    keys.push({ path: keyPath, name, type: name.slice(3), priority, fingerprint })
  }
  keys.sort((a, b) => a.priority - b.priority)
  const recommendedKeyPath = keys[0]?.path || ''

  let selectedKeyExists = null
  if (requestedKeyPath !== '') {
    try {
      selectedKeyExists = (await stat(requestedKeyPath)).isFile()
    } catch {
      selectedKeyExists = false
    }
  }

  let origin = ''
  try {
    origin = ctx.webServer?.getOrigin?.() || ''
  } catch {
    origin = ''
  }
  let dsh = null
  try {
    const url = new URL(origin)
    dsh = {
      origin: url.origin,
      host: url.hostname,
      port: Number(url.port) || (url.protocol === 'https:' ? 443 : 80),
      scheme: url.protocol.replace(':', ''),
    }
  } catch {
    dsh = null
  }
  return {
    ssh: { available: sshAvailable, binary, version: sshVersion },
    keys,
    recommendedKeyPath,
    selectedKeyExists,
    dsh,
  }
}

/**
 * 解析远端只读探测输出。
 * @param {{code: number, stdout: string, stderr: string}} result
 */
export function parseRemoteProbe(result) {
  if (result.code !== 0) {
    const stderr = String(result.stderr || result.stdout || '')
    const tail = stderr.trim().split(/\r?\n/u).at(-1)?.trim().slice(0, 240) || ''
    if (result.code === -2) return { ok: false, stage: 'ssh', errorCode: 'timeout', error: tail }
    if (/Permission denied|no supported authentication methods/iu.test(stderr)) {
      return { ok: false, stage: 'ssh', errorCode: 'auth', error: tail }
    }
    if (/Host key verification failed/iu.test(stderr)) {
      return { ok: false, stage: 'ssh', errorCode: 'hostkey', error: tail }
    }
    if (/Could not resolve hostname/iu.test(stderr)) {
      return { ok: false, stage: 'ssh', errorCode: 'dns', error: tail }
    }
    return { ok: false, stage: 'ssh', errorCode: 'failed', error: tail }
  }
  const stdout = String(result.stdout || '')
  const uidLine = /^uid=(\d+)$/mu.exec(stdout)
  const osLine = /^os=(.*)$/mu.exec(stdout)
  return {
    ok: stdout.includes('DSH_RA_REMOTE_OK'),
    stage: 'ready',
    errorCode: '',
    error: '',
    reachable: true,
    authenticated: stdout.includes('DSH_RA_REMOTE_OK'),
    root: uidLine !== null && Number(uidLine[1]) === 0,
    os: osLine?.[1]?.trim() || '',
    caddyInstalled: /^caddy=installed$/mu.test(stdout),
    tunnelListening: /^tunnel=listening$/mu.test(stdout),
  }
}

/**
 * 只读检测：本机 SSH/密钥/DSH，VPS TCP 与 key-only SSH、系统、Caddy、隧道端口。
 * 不安装任何东西、不改服务器配置、不读取或返回私钥内容。
 * @param {any} ctx
 * @param {Record<string, unknown>} body
 * @param {Record<string, any>} state
 */
async function runPreflight(ctx, body, state) {
  const vpsHost = typeof body.vpsHost === 'string' ? body.vpsHost.trim() : ''
  const sshUser =
    typeof body.sshUser === 'string' && body.sshUser.trim() !== '' ? body.sshUser.trim() : 'root'
  const sshPort =
    typeof body.sshPort === 'number' && Number.isSafeInteger(body.sshPort) && body.sshPort > 0
      ? body.sshPort
      : 22
  const sshKeyPath = typeof body.sshKeyPath === 'string' ? body.sshKeyPath.trim() : ''
  const local = await detectLocal(ctx, sshKeyPath)
  const authority = plannedAuthority({ vpsHost, domain: body.domain })
  const trust = readTrustFor(ctx, authority)
  if (vpsHost === '') {
    return { ok: true, local, trust, remote: { skipped: true, reason: 'server_empty' } }
  }
  // 与 setup 同一白名单：非法主机/用户不做 TCP 探测，也不进 ssh。
  if (!isSafeHost(vpsHost) || !isSafeSshUser(sshUser)) {
    return {
      ok: true,
      local,
      trust,
      remote: {
        ok: false,
        stage: 'input',
        errorCode: 'invalid_host',
        error: '服务器地址或 SSH 用户包含非法字符；地址只支持域名/IPv4/IPv6（不带端口）',
        reachable: false,
        authenticated: false,
      },
    }
  }
  if (!local.ssh.available) {
    return {
      ok: true,
      local,
      trust,
      remote: { ok: false, stage: 'local', errorCode: 'ssh_client', error: '' },
    }
  }
  const reachable = await probePort(vpsHost, sshPort, 3000)
  if (!reachable) {
    return {
      ok: true,
      local,
      trust,
      remote: {
        ok: false,
        stage: 'tcp',
        errorCode: 'unreachable',
        error: '',
        reachable: false,
        authenticated: false,
      },
    }
  }
  const remotePort = Number.isSafeInteger(state?.remotePort) ? state.remotePort : 18080
  const script = `set -uo pipefail
echo DSH_RA_REMOTE_OK
printf 'uid=%s\\n' "$(id -u)"
OS=$(grep '^PRETTY_NAME=' /etc/os-release 2>/dev/null | head -n 1 | cut -d= -f2- | tr -d '"')
echo "os=$OS"
if command -v caddy >/dev/null 2>&1; then echo caddy=installed; else echo caddy=missing; fi
if command -v ss >/dev/null 2>&1 && ss -tln 2>/dev/null | grep -q ':${remotePort} '; then echo tunnel=listening; else echo tunnel=absent; fi
`
  const target = {
    host: vpsHost,
    port: sshPort,
    user: sshUser,
    ...(sshKeyPath === '' ? {} : { keyPath: sshKeyPath }),
  }
  const result = await sshExec(target, script, { timeoutMs: 15_000 })
  const remote = parseRemoteProbe(result)
  return { ok: true, local, trust, remote: { reachable: true, ...remote } }
}

/**
 * 找到宿主 connection 行并读取当前生效配置。
 * @param {any} ctx
 */
function findConnection(ctx) {
  const editor = typeof ctx.get === 'function' ? ctx.get('configEditor') : ctx.configEditor
  if (!editor || typeof editor.configuration !== 'function') return { editor: undefined, row: undefined }
  try {
    const row = editor.configuration().find((item) => item?.entry?.options?.id === 'connection')
    return { editor, row }
  } catch {
    return { editor, row: undefined }
  }
}

/**
 * 当前公网入口使用的 authority（无 scheme；默认端口省略）。
 * @param {Record<string, any>} state
 * @returns {string}
 */
export function targetAuthority(state) {
  const host = state.domain || state.vpsHost || ''
  if (host === '') return ''
  const defaultPort =
    (state.scheme === 'http' && state.publicPort === 80) ||
    (state.scheme === 'https' && state.publicPort === 443)
  return defaultPort ? host : `${host}:${state.publicPort}`
}

/**
 * 与宿主 isTrustedAuthority 的匹配规则一致：带端口精确匹配，无端口条目匹配任意端口。
 * @param {string[]} trustedHosts
 * @param {string} authority
 * @returns {boolean}
 */
export function matchesTrusted(trustedHosts, authority) {
  if (authority === '') return false
  const hostPort = authority.match(/^(.+):(\d+)$/u)
  const host = hostPort ? hostPort[1] : authority
  return trustedHosts.some((entry) => entry === authority || (hostPort !== null && entry === host))
}

/**
 * 读取 connection.trustedHosts 是否已包含当前入口。
 * @param {any} ctx
 * @param {Record<string, any>} state
 */
function readTrustFor(ctx, authority) {
  const { editor, row } = findConnection(ctx)
  if (!editor) return { available: false, trusted: false, authority, error: '宿主未提供 configEditor' }
  if (!row) return { available: false, trusted: false, authority, error: '未找到 connection 配置行' }
  const config = { ...(row.inherited ?? {}), ...(row.override ?? {}), ...(row.entry?.options?.config ?? {}) }
  const trustedHosts = Array.isArray(config.trustedHosts)
    ? config.trustedHosts.filter((item) => typeof item === 'string')
    : []
  return { available: true, trusted: matchesTrusted(trustedHosts, authority), authority, error: '' }
}

/**
 * 读取已保存状态对应的入口是否已受信任。
 * @param {any} ctx
 * @param {Record<string, any>} state
 */
function readTrust(ctx, state) {
  return readTrustFor(ctx, targetAuthority(state))
}

/**
 * 把当前入口加入 connection.trustedHosts；已有条目时零写入。
 * @param {any} ctx
 * @param {Record<string, any>} state
 */
async function ensureTrusted(ctx, state) {
  const before = readTrust(ctx, state)
  if (!before.available || before.trusted || before.authority === '') return { ...before, added: false }
  const { editor, row } = findConnection(ctx)
  try {
    await editor.editRow(row.entry, (current, inherited) => {
      const base = { ...inherited, ...current }
      const existing = Array.isArray(base.trustedHosts)
        ? base.trustedHosts.filter((item) => typeof item === 'string')
        : []
      if (matchesTrusted(existing, before.authority)) return base
      return { ...base, trustedHosts: [...existing, before.authority] }
    })
  } catch (error) {
    return { ...before, added: false, error: String(error?.message ?? error).slice(0, 300) }
  }
  const after = readTrust(ctx, state)
  return { ...after, added: after.trusted }
}

/**
 * 注册 `/dsh-remote-access/*` 面板接口。
 * @param {any} ctx webServer 可用的 Cordis 上下文
 * @param {object} operations
 * @param {() => Promise<Record<string, any>>} operations.describeState 读取脱敏状态
 * @param {(args: Record<string, unknown>) => Promise<any>} operations.setup
 * @param {() => Promise<any>} operations.status
 * @param {() => Promise<any>} operations.stop
 * @param {(args: Record<string, unknown>) => Promise<any>} operations.rotate
 * @param {(enabled: boolean) => Promise<{enabled: boolean}>} operations.setAutoStart
 * @param {(enabled: boolean) => Promise<{enabled: boolean, supervisor?: Record<string, any>, error?: string}>} operations.setAutoRestart
 * @param {() => Promise<Record<string, any>>} operations.listSessions
 * @param {(id: string, trusted: boolean) => Promise<Record<string, any>>} operations.setDeviceTrust
 * @param {(id: string, kind: 'device' | 'failure') => Promise<Record<string, any>>} operations.forgetAuditRecord
 * @param {() => Promise<Record<string, any>>} operations.deployAudit
 */
export function registerPanelApi(ctx, operations) {
  /**
   * @param {import('node:http').IncomingMessage} req
   * @param {import('node:http').ServerResponse} res
   */
  async function dispatch(req, res) {
    const url = new URL(req.url || '/', 'http://local')
    const path = url.pathname.slice(PANEL_PREFIX.length) || '/'
    const method = (req.method || 'GET').toUpperCase()

    if (path === '/state' && method === 'GET') {
      const state = await operations.describeState()
      return sendJson(res, 200, { ok: true, state, trust: readTrust(ctx, state) })
    }
    if (path === '/preflight' && method === 'POST') {
      const body = await readJsonBody(req)
      const state = await operations.describeState()
      return sendJson(res, 200, await runPreflight(ctx, body, state))
    }
    if (path === '/status' && method === 'GET') {
      const result = await operations.status()
      const state = await operations.describeState()
      return sendJson(res, 200, {
        ok: true,
        result: {
          configured: Boolean(result.configured),
          tunnelAlive: Boolean(result.tunnelAlive),
          remoteListening: Boolean(result.remoteListening),
          notes: Array.isArray(result.notes) ? result.notes : [],
        },
        state,
        trust: readTrust(ctx, state),
      })
    }
    if (path === '/setup' && method === 'POST') {
      const body = await readJsonBody(req)
      const result = await operations.setup(setupArgs(body))
      const state = await operations.describeState()
      const trust = result.ok ? await ensureTrusted(ctx, state) : readTrust(ctx, state)
      return sendJson(res, 200, {
        ok: Boolean(result.ok),
        result,
        state: await operations.describeState(),
        trust,
      })
    }
    if (path === '/rotate' && method === 'POST') {
      const body = await readJsonBody(req)
      const args = {}
      if (typeof body.password === 'string') args.password = body.password
      if (typeof body.passwordUser === 'string') args.passwordUser = body.passwordUser
      const result = await operations.rotate(args)
      const state = await operations.describeState()
      const trust = result.ok ? await ensureTrusted(ctx, state) : readTrust(ctx, state)
      return sendJson(res, 200, {
        ok: Boolean(result.ok),
        result,
        state: await operations.describeState(),
        trust,
      })
    }
    if (path === '/stop' && method === 'POST') {
      const result = await operations.stop()
      const state = await operations.describeState()
      return sendJson(res, 200, { ok: true, result, state, trust: readTrust(ctx, state) })
    }
    if (path === '/auto-start' && method === 'POST') {
      const body = await readJsonBody(req)
      if (typeof body.enabled !== 'boolean')
        return sendJson(res, 400, { ok: false, error: 'enabled 必须是布尔值' })
      const result = await operations.setAutoStart(body.enabled)
      const state = await operations.describeState()
      return sendJson(res, 200, { ok: true, result, state, trust: readTrust(ctx, state) })
    }
    if (path === '/auto-restart' && method === 'POST') {
      const body = await readJsonBody(req)
      if (typeof body.enabled !== 'boolean')
        return sendJson(res, 400, { ok: false, error: 'enabled 必须是布尔值' })
      const result = await operations.setAutoRestart(body.enabled)
      const state = await operations.describeState()
      return sendJson(res, 200, {
        ok: !result.error,
        result,
        error: result.error || '',
        state,
        trust: readTrust(ctx, state),
      })
    }
    if (path === '/sessions' && method === 'GET') {
      return sendJson(res, 200, await operations.listSessions())
    }
    if (path === '/sessions/trust' && method === 'POST') {
      const body = await readJsonBody(req)
      if (
        typeof body.id !== 'string' ||
        !/^[a-f0-9]{16}$/u.test(body.id) ||
        typeof body.trusted !== 'boolean'
      ) {
        return sendJson(res, 400, { ok: false, error: '需要有效的设备 id 与布尔 trusted' })
      }
      const result = await operations.setDeviceTrust(body.id, body.trusted)
      return sendJson(res, result.ok ? 200 : 404, result)
    }
    if (path === '/sessions/setup' && method === 'POST') {
      const result = await operations.deployAudit()
      return sendJson(res, result.ok ? 200 : 502, result)
    }
    if (path === '/sessions/forget' && method === 'POST') {
      const body = await readJsonBody(req)
      if (
        typeof body.id !== 'string' ||
        !/^[a-f0-9]{16}$/u.test(body.id) ||
        (body.kind !== 'device' && body.kind !== 'failure')
      ) {
        return sendJson(res, 400, { ok: false, error: '需要有效的审计 id 与 kind=device|failure' })
      }
      const result = await operations.forgetAuditRecord(body.id, body.kind)
      return sendJson(res, result.ok ? 200 : 404, result)
    }
    if (path === '/trust' && method === 'POST') {
      const state = await operations.describeState()
      if (!state.configured)
        return sendJson(res, 400, { ok: false, error: '尚未开通，先填写服务器信息并开通' })
      const trust = await ensureTrusted(ctx, state)
      return sendJson(res, 200, { ok: trust.trusted, state, trust })
    }
    return sendJson(res, 404, { ok: false, error: '接口不存在' })
  }

  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'prefix',
        path: PANEL_PREFIX,
        auth: 'required',
        handler: async (req, res) => {
          try {
            await dispatch(req, res)
          } catch (error) {
            const status = Number(error?.status) || 500
            if (status >= 500) {
              ctx.logger?.error?.(
                `dsh-remote-access: ${req.method} ${req.url} → ${status} ${error?.stack ?? error}`,
              )
            }
            if (!res.headersSent) {
              sendJson(res, status, {
                ok: false,
                error:
                  status >= 500
                    ? '操作失败，请查看 DSH 日志或换用 agent 工具重试'
                    : String(error?.message ?? error),
              })
            } else {
              res.end()
            }
          }
        },
      }),
    'dsh-remote-access: panel API',
  )
}
