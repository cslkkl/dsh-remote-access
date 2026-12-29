/**
 * dsh-remote-station —— 把 DSH 安全地放到手机上用。
 *
 * ## 它解决的问题
 *
 * DSH 只监听回环地址，手机在外面连不上。常见做法是把电脑暴露到公网，
 * 但那等于把 shell 权限挂到互联网上。本插件走反向隧道：
 *
 * ```
 * 手机 ──► 自己的云服务器 :80/443（Caddy）
 *              │  校验登录密码 → 写入会话 cookie → 注入宿主认证 cookie
 *              ▼ 127.0.0.1:<remotePort>
 *         SSH 反向隧道（本机主动外连，加密）
 *              ▼
 *         本机 127.0.0.1:3080（DSH，公网零端口暴露）
 * ```
 *
 * ## 三个关键设计决定
 *
 * 1. **Basic Auth + 会话 cookie**：纯 Basic Auth 下浏览器对 WebSocket
 *    升级不带凭据，401 会反复触发认证挑战、弹窗不停。现在只用 basic_auth
 *    完成首次登录，成功后写 dshgate HttpOnly cookie，WebSocket 凭 cookie 通过。
 *
 * 2. **预签名 cookie 代替启动 token**：token 每次重启 DSH 都变，
 *    手机上没法记。cookie 的签名密钥持久在 `.credentials.yaml`，
 *    签一次就能长期用。代价是要保证 authority 与 Host 头逐字一致。
 *
 * 3. **Caddy 负责 TLS，插件不碰证书**：有域名时由 Caddy 自动 ACME；
 *    没域名就是明文 HTTP。插件只生成配置，不实现 ACME。
 *
 * @module dsh-remote-station
 */

import { readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { execFile, spawn } from 'node:child_process'

import { normalizeConfig, isSafeHost, isSafeSshUser } from './config.js'
import { extractBrowserSessionSecret, cookieHeader, signCookie } from './cookie-sign.js'
import {
  renderEnsureCaddyScript,
  renderAuditLogReaderScript,
  renderMainCaddyfile,
  renderProvisionScript,
  renderProbeScript,
  renderSiteBlock,
} from './caddy.js'
import { generateGateSecret, generatePassword, readState, statePath, writeState } from './state.js'
import { probePort, run, resolveSshBinary, spawnTunnel, sshExec } from './ssh.js'
import { registerPanelApi } from './panel-api.js'
import { bootLoaderInjections } from './boot-loader.js'
import { ensureSupervisor, getSupervisorInfo, markIntentionalStop, stopSupervisor } from './supervisor.js'
import {
  mergeDeviceObservations,
  mergeFailureObservations,
  parseCaddyAccessLog,
  parseCaddyAuthFailures,
  pruneAuditStore,
  readDeviceStore,
  summarizeDevices,
  writeDeviceStore,
} from './audit.js'

/** 工具依赖的服务。 */
export const inject = ['tools']

/** 插件名，同时也是 loader 行 id。 */
export const name = 'dsh-remote-station'

/**
 * 读宿主签名密钥。
 * @param {string} dshHome
 * @returns {Promise<{ok: true, secret: Buffer} | {ok: false, problem: string}>}
 */
async function loadBrowserSessionSecret(dshHome) {
  let text
  try {
    text = await readFile(join(dshHome, '.credentials.yaml'), 'utf8')
  } catch (error) {
    return { ok: false, problem: `无法读取 .credentials.yaml: ${String(error?.message ?? error)}` }
  }
  return extractBrowserSessionSecret(text)
}

/**
 * 当前环境下 SSH 登录目标。
 * @param {object} config
 * @returns {{host: string, port: number, user: string, keyPath?: string}}
 */
function sshTarget(config) {
  return {
    host: config.vpsHost,
    port: config.sshPort,
    user: config.sshUser,
    keyPath: config.sshKeyPath === '' ? undefined : config.sshKeyPath,
  }
}

/**
 * 对外访问的 base URL。
 * @param {object} config
 * @returns {string}
 */
function publicBaseUrl(config) {
  const host = config.domain !== '' ? config.domain : config.vpsHost
  const defaultPort =
    (config.scheme === 'http' && config.publicPort === 80) ||
    (config.scheme === 'https' && config.publicPort === 443)
  return defaultPort ? `${config.scheme}://${host}` : `${config.scheme}://${host}:${config.publicPort}`
}

/**
 * cookie 的 authority：**必须与浏览器实际发出的 Host 头逐字一致**。
 *
 * 浏览器访问默认端口时不带端口，所以这里只在非默认端口时补上。
 *
 * @param {object} config
 * @returns {string}
 */
function cookieAuthority(config) {
  const host = config.domain !== '' ? config.domain : config.vpsHost
  const defaultPort =
    (config.scheme === 'http' && config.publicPort === 80) ||
    (config.scheme === 'https' && config.publicPort === 443)
  return defaultPort ? host : `${host}:${config.publicPort}`
}

/**
 * 生成旧的一次性密钥入口地址（?k=，仅无密码的存量配置）。
 * @param {object} config
 * @param {string} gateSecret
 * @returns {string}
 */
function entryUrl(config, gateSecret) {
  return `${publicBaseUrl(config)}/?k=${gateSecret}`
}

/**
 * 把上次 setup 写进状态文件的连接参数合并回配置。
 * 这样别人只安装插件、通过对话调用一次 remote_access_setup，
 * 之后 DSH 重启也能凭状态文件自动重连，不必手工编辑 cordis.patch.yml。
 *
 * @param {object} base
 * @param {object|undefined} saved
 * @returns {object}
 */
function mergeSavedConfig(base, saved) {
  if (!saved) return { ...base }
  const int = (value, fallback) => (Number.isSafeInteger(value) && value > 0 ? value : fallback)
  return {
    ...base,
    vpsHost: saved.vpsHost || base.vpsHost,
    sshUser: saved.sshUser || base.sshUser,
    sshPort: int(saved.sshPort, base.sshPort),
    sshKeyPath: typeof saved.sshKeyPath === 'string' ? saved.sshKeyPath : base.sshKeyPath,
    localPort: int(saved.localPort, base.localPort),
    domain: typeof saved.domain === 'string' ? saved.domain : base.domain,
    scheme: saved.scheme === 'http' || saved.scheme === 'https' ? saved.scheme : base.scheme,
    publicPort: int(saved.publicPort, base.publicPort),
    remotePort: int(saved.remotePort, base.remotePort),
    gateSecret: saved.gateSecret || base.gateSecret,
    // 密码只在状态里存 bcrypt 哈希；旧状态没有这个字段时回落到配置里的哈希
    passwordHash: saved.passwordHash || base.passwordHash,
    passwordUser: saved.passwordUser || base.passwordUser,
  }
}

/**
 * 用服务器本机的 Caddy 生成 bcrypt 哈希。密码通过 base64 经 SSH stdin 传递，
 * 不进命令行参数、不落盘。
 *
 * @param {object} target sshTarget() 的返回
 * @param {string} password 明文密码
 * @returns {Promise<{ok: true, hash: string} | {ok: false, error: string}>}
 */
async function hashPasswordRemote(target, password) {
  const ensure = await sshExec(target, renderEnsureCaddyScript(), { timeoutMs: 300_000 })
  if (ensure.code !== 0) {
    return {
      ok: false,
      error: `服务器上安装 Caddy 失败：${(ensure.stderr || ensure.stdout).trim().slice(0, 500)}`,
    }
  }
  const b64 = Buffer.from(password, 'utf8').toString('base64')
  const result = await sshExec(
    target,
    `set -euo pipefail
printf '%s' '${b64}' | base64 -d | caddy hash-password --algorithm bcrypt
`,
    { timeoutMs: 60_000 },
  )
  if (result.code !== 0) {
    return { ok: false, error: `生成密码哈希失败：${(result.stderr || result.stdout).trim().slice(0, 500)}` }
  }
  const hash = result.stdout
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => /^\$2[aby]\$\d{2}\$/.test(line))
    .at(-1)
  if (!hash) return { ok: false, error: '服务器返回的密码哈希格式不正确' }
  return { ok: true, hash }
}

/**
 * 在服务器端校验新密码是否与旧 bcrypt 哈希相同（python3 + libxcrypt 支持 $2b$）。
 * 密码经 base64 走 stdin，不进 argv；旧哈希是单向值，可进 argv。
 * python3 缺失或 crypt 不支持 bcrypt 时返回 'skip'（fail-open，与旧行为一致）。
 * @param {object} target sshTarget() 的返回
 * @param {string} oldHash 当前保存的 bcrypt 哈希
 * @param {string} password 新密码明文
 * @returns {Promise<'same' | 'diff' | 'skip'>}
 */
async function passwordDiffersFromOld(target, oldHash, password) {
  if (!/^\$2[aby]\$\d{2}\$/.test(oldHash)) return 'skip'
  const hashB64 = Buffer.from(oldHash, 'utf8').toString('base64')
  const passB64 = Buffer.from(password, 'utf8').toString('base64')
  const result = await sshExec(
    target,
    `if ! command -v python3 >/dev/null 2>&1; then echo SKIP; exit 0; fi
printf '%s' '${passB64}' | base64 -d | python3 -c 'import sys,crypt,base64; old=base64.b64decode("${hashB64}").decode(); pw=sys.stdin.read().rstrip("\\n"); print("SAME" if crypt.crypt(pw, old) == old else "DIFF")' 2>/dev/null || echo SKIP
`,
    { timeoutMs: 30_000 },
  )
  const out = String(result.stdout || '').trim()
  if (out.includes('SAME')) return 'same'
  if (out.includes('DIFF')) return 'diff'
  return 'skip'
}

/**
 * 插件入口。
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {Record<string, unknown>} [rawConfig]
 */
export function apply(ctx, rawConfig) {
  const config = normalizeConfig(rawConfig)
  const dshHome = process.env.DSH_HOME ?? join(process.env.USERPROFILE ?? process.env.HOME ?? '.', '.dsh')
  /** @type {Record<string, any>} */
  const toolDefinitions = {}
  const registerTool = (definition) => {
    toolDefinitions[definition.name] = definition
    ctx.tools.register(definition)
  }

  // 执行标记：宿主加载插件失败时 loader 可能只记一行日志，而工具缺席没有直接线索。
  // 落到状态目录里，用 remote_access_status 或直接 cat 就能判断 apply 是否真的跑过。
  void (async () => {
    try {
      const { mkdir, appendFile } = await import('node:fs/promises')
      const dir = join(dshHome, 'dsh-remote-access')
      await mkdir(dir, { recursive: true })
      await appendFile(
        join(dir, 'apply.log'),
        `[${new Date().toISOString()}] apply pid=${process.pid} vpsHost=${config.vpsHost || '(empty)'}\n`,
        'utf8',
      )
    } catch {
      /* 标记失败不影响插件功能 */
    }
  })()

  /** 当前由本插件托管的隧道进程。 */
  let tunnel = null

  /** 插件被卸载/重载后置 true，自动建的隧道不再重试。 */
  let disposed = false

  /** 用户用 remote_access_stop 主动停掉后置 false，不再自动重连。 */
  let autoReconnect = true

  /** 持久开关：下次 DSH 启动时是否自动拉起隧道；默认开启。 */
  let autoStartEnabled = true

  /** 持久开关：是否启用外部守护进程，在 DSH 意外退出后重新拉起 `dsh web`。 */
  let autoRestartEnabled = false
  // Desktop Host 运行在 Electron Node 模式的子进程中；守护自身也用同一模式但带 --supervisor。
  const desktopRuntime = Boolean(process.versions.electron) && !process.argv.includes('--supervisor')

  /** 断线重连定时器；清理/主动停止时必须取消，避免留下悬挂计时器。 */
  let reconnectTimer = null

  /** 当前生效的配置：初始值来自 cordis 配置，随后合并状态文件。 */
  let effectiveConfig = { ...config }
  /** 宿主实际监听的入口（Web 通常 127.0.0.1:3080；Desktop 每次启动可能是随机回环端口）。 */
  let runtimeOrigin = ''
  let runtimeLocalPort = null

  /**
   * 状态文件里保存了上次 setup 的结果，对连接参数与密码哈希有更高优先级；
   * 这样默认配置为空也能记住上次开通的服务器。
   */
  const refreshEffective = async () => {
    const saved = await readState(dshHome)
    if (saved) {
      effectiveConfig = mergeSavedConfig(effectiveConfig, saved)
      autoStartEnabled = saved.autoStart !== false
      autoRestartEnabled = saved.autoRestart === true
    }
    // 隧道必须指向本次宿主真正监听的端口；Desktop 的 OS 分配端口会在启动间变化。
    if (runtimeLocalPort !== null) effectiveConfig.localPort = runtimeLocalPort
    return effectiveConfig
  }

  const clearReconnect = () => {
    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
  }

  const scheduleReconnect = () => {
    if (disposed || !autoReconnect || reconnectTimer !== null) return
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      autoTunnel()
    }, 5000)
  }

  // 卸载时确保隧道进程不残留 —— 这是唯一需要显式收尾的资源。
  ctx.effect(
    () => () => {
      if (autoRestartEnabled) markIntentionalStop(dshHome)
      disposed = true
      clearReconnect()
      if (tunnel !== null) {
        tunnel.closing = true
        try {
          tunnel.child.kill('SIGKILL')
        } catch {
          /* 已退出 */
        }
        tunnel = null
      }
    },
    'dsh-remote-access: tunnel cleanup',
  )

  // ── 随 DSH 启动自动拉起隧道 ─────────────────────────────────────────
  // 以前只有 remote_access_setup 会建隧道：dsh web 一重启（插件重载、改配置、
  // 宿主重开），隧道就断了。现在 apply 一跑就自己建，断了每 5 秒重连 ——
  // 终端里打开 dsh web，隧道跟着就起来，不用再喊一次。
  const spawnManagedTunnel = (target, retry = true) => {
    clearReconnect()
    const spawned = spawnTunnel({
      host: target.vpsHost,
      port: target.sshPort,
      user: target.sshUser,
      keyPath: target.sshKeyPath === '' ? undefined : target.sshKeyPath,
      remotePort: target.remotePort,
      localPort: target.localPort,
    })
    tunnel = spawned
    spawned.closing = false
    let failed = false
    const onFailure = () => {
      if (failed || spawned.closing) return
      failed = true
      if (tunnel === spawned) tunnel = null
      if (retry && autoReconnect && !disposed) scheduleReconnect()
    }
    // 正常退出看 exit；spawn 失败（无 ssh 可执行文件）只有 error，没有 exit。
    spawned.child.once('exit', onFailure)
    spawned.child.once('error', onFailure)
    return spawned
  }

  const autoTunnel = () => {
    if (disposed || !autoReconnect || effectiveConfig.vpsHost === '') return
    if (tunnel !== null && tunnel.child.exitCode === null) return
    spawnManagedTunnel(effectiveConfig, true)
  }

  const armSupervisor = () => {
    const mode = desktopRuntime ? 'desktop' : 'cli'
    return ensureSupervisor({
      dshHome,
      // Desktop 由独立的 GUI 主进程托管 Host；监视整个桌面应用而非仅插件宿主子进程。
      parentPid: mode === 'desktop' ? process.ppid : process.pid,
      nodePath: process.execPath,
      entry: mode === 'desktop' ? process.execPath : process.argv[1],
      args: mode === 'desktop' ? [] : process.argv.slice(2),
      cwd: process.cwd(),
      env: process.env,
      mode,
    })
  }

  // 先读状态文件再决定是否建隧道；写操作是异步的，不阻塞 apply。
  void refreshEffective().then(() => {
    if (disposed) return
    autoReconnect = autoStartEnabled
    autoTunnel()
    if (autoRestartEnabled) void armSupervisor()
  })

  // ── 随 DSH 启动一起拉起 Magpie ──────────────────────────────────────
  // 同一时机：dsh web 加载本插件 = DSH 打开。没在跑的 Magpie 就拉起来；
  // 已经在跑就不动它。路径由配置 magpiePath 指定，留空则不做。
  const ensureMagpie = () => {
    if (config.magpiePath === '') return
    const exeName = basename(config.magpiePath)
    execFile('tasklist', ['/FI', `IMAGENAME eq ${exeName}`, '/NH'], (error, stdout) => {
      if (error) return
      if (stdout.toLowerCase().includes(exeName.toLowerCase())) return
      try {
        const child = spawn(config.magpiePath, [], { detached: true, stdio: 'ignore' })
        // ENOENT 等是异步 error 事件；不监听会拖垮宿主。
        child.on('error', () => {})
        child.unref()
      } catch {
        /* 拉不起来不影响隧道 */
      }
    })
  }

  ensureMagpie()

  // ── 工具：状态 ────────────────────────────────────────────────────────
  registerTool({
    name: 'remote_access_status',
    description:
      '查看 DSH 手机/外网访问的当前状态：隧道是否建立、服务器端口是否就绪、' +
      '对外入口地址是什么。不修改任何东西。',
    parameters: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          configured: { type: 'boolean' },
          tunnelAlive: { type: 'boolean' },
          remoteListening: { type: 'boolean' },
          entryUrl: { type: 'string' },
          publicBaseUrl: { type: 'string' },
          notes: { type: 'array', items: { type: 'string' } },
        },
        required: ['configured', 'tunnelAlive', 'remoteListening', 'entryUrl', 'publicBaseUrl', 'notes'],
        additionalProperties: false,
      },
      render: (_args, value) => [
        {
          type: 'text',
          text: [
            `配置状态：${value.configured ? '已配置' : '未配置（先调用 remote_access_setup）'}`,
            `隧道进程：${value.tunnelAlive ? '运行中' : '未运行'}`,
            `服务器端口：${value.remoteListening ? '已就绪' : '未就绪（服务器上可能没有隧道）'}`,
            `对外地址：${value.publicBaseUrl || '（无）'}`,
            `手机入口：${value.entryUrl || '（无）'}`,
            ...value.notes.map((note) => `· ${note}`),
          ].join('\n'),
        },
      ],
    },
    async execute() {
      const notes = []
      const current = await refreshEffective()
      const configured = current.vpsHost !== ''

      let tunnelAlive = false
      if (tunnel !== null) {
        tunnelAlive = tunnel.child.exitCode === null && !tunnel.child.killed
        if (!tunnelAlive) tunnel = null
      }

      let remoteListening = false
      if (configured) {
        const probe = await sshExec(sshTarget(current), renderProbeScript(current.remotePort), {
          timeoutMs: 30_000,
        })
        remoteListening = probe.stdout.includes('LISTENING')
        if (!remoteListening) notes.push('服务器上 127.0.0.1:' + current.remotePort + ' 没有监听')
        if (probe.code !== 0) notes.push(`SSH 连接异常：${probe.stderr.trim().slice(0, 200)}`)
      }

      if (configured) {
        const localUp = await probePort('127.0.0.1', current.localPort)
        if (!localUp) notes.push(`本机 ${current.localPort} 没有监听，DSH 可能没启动`)
        if (current.scheme === 'http') {
          notes.push('当前是明文 HTTP，内容不加密；有已备案域名可切到 https')
        }
      }

      const gateSecret = current.gateSecret || ((await readState(dshHome))?.gateSecret ?? '')

      return {
        configured,
        tunnelAlive,
        remoteListening,
        entryUrl: configured
          ? current.passwordHash !== ''
            ? publicBaseUrl(current)
            : gateSecret !== ''
              ? entryUrl(current, gateSecret)
              : ''
          : '',
        publicBaseUrl: configured ? publicBaseUrl(current) : '',
        notes,
      }
    },
  })

  // ── 工具：一键开通 ────────────────────────────────────────────────────
  registerTool({
    name: 'remote_access_setup',
    description:
      '在指定的云服务器上安装并配置 Caddy 反向代理，建立反向 SSH 隧道，' +
      '让这台机器的 DSH 可以从手机浏览器访问。需要目标服务器能 SSH 免密登录、' +
      '且已知其公网地址。默认用「登录用户名 + 登录密码」保护入口；' +
      '不传 password 时会自动生成一个随机密码并在结果里显示一次。',
    parameters: {
      type: 'object',
      properties: {
        vpsHost: { type: 'string', description: '云服务器公网 IP 或域名' },
        sshUser: { type: 'string', description: 'SSH 用户，默认 root' },
        sshPort: { type: 'number', description: 'SSH 端口，默认 22' },
        sshKeyPath: { type: 'string', description: 'SSH 私钥文件绝对路径' },
        domain: { type: 'string', description: '已备案域名；给了就自动上 HTTPS' },
        publicPort: { type: 'number', description: '对外端口，默认 80（HTTPS 时 443）' },
        passwordUser: { type: 'string', description: '手机登录用户名，默认 dsh' },
        password: { type: 'string', description: '手机登录密码（至少 8 位）；留空则自动生成随机密码' },
      },
      required: ['vpsHost'],
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          ok: { type: 'boolean' },
          entryUrl: { type: 'string' },
          publicBaseUrl: { type: 'string' },
          steps: { type: 'array', items: { type: 'string' } },
          error: { type: 'string' },
          loginUser: { type: 'string' },
          generatedPassword: { type: 'string' },
        },
        required: ['ok', 'entryUrl', 'publicBaseUrl', 'steps', 'error'],
        additionalProperties: false,
      },
      render: (_args, value) => [
        {
          type: 'text',
          text: value.ok
            ? [
                '✅ 手机访问已开通',
                '',
                `手机打开：${value.entryUrl}`,
                value.entryUrl.includes('?k=')
                  ? '（第一次带 ?k= 打开，之后直接访问根地址即可）'
                  : `登录用户名：${value.loginUser || 'dsh'}`,
                ...(value.generatedPassword
                  ? [
                      `自动生成的登录密码（只显示这一次，请保存）：${value.generatedPassword}`,
                      '（之后可用 remote_access_rotate 更换密码，并让旧密码与已登录设备失效）',
                    ]
                  : []),
                '',
                ...value.steps.map((step) => `· ${step}`),
              ].join('\n')
            : `❌ 开通失败：${value.error}\n\n${value.steps.map((s) => `· ${s}`).join('\n')}`,
        },
      ],
    },
    async execute(args) {
      const steps = []
      const previous = await readState(dshHome)
      const current = mergeSavedConfig({ ...config }, previous)
      if (runtimeLocalPort !== null) current.localPort = runtimeLocalPort
      const effective = {
        ...current,
        vpsHost: String(args.vpsHost ?? current.vpsHost),
        sshUser: String(args.sshUser ?? current.sshUser),
        sshPort: Number(args.sshPort ?? current.sshPort),
        sshKeyPath: String(args.sshKeyPath ?? current.sshKeyPath ?? config.sshKeyPath),
        domain: String(args.domain ?? current.domain),
        publicPort: Number(args.publicPort ?? (args.domain ? 443 : current.publicPort)),
        scheme: args.domain ? 'https' : current.scheme,
      }
      if (effective.domain === '' && effective.scheme === 'https') effective.scheme = 'http'

      try {
        if (effective.vpsHost === '') {
          return {
            ok: false,
            entryUrl: '',
            publicBaseUrl: '',
            steps,
            error: '缺少 vpsHost：请提供云服务器的公网 IP 或域名',
          }
        }
        // 主机/用户白名单：拒绝会破坏 Caddyfile 站点地址或被 ssh 当选项解析的输入。
        if (!isSafeHost(effective.vpsHost)) {
          return {
            ok: false,
            entryUrl: '',
            publicBaseUrl: '',
            steps,
            error:
              'vpsHost 只能是域名、IPv4 或 IPv6；不支持端口、空白与特殊字符（端口请在服务器地址外单独配置）',
          }
        }
        if (effective.domain !== '' && !isSafeHost(effective.domain)) {
          return {
            ok: false,
            entryUrl: '',
            publicBaseUrl: '',
            steps,
            error: 'domain 只能是纯域名；不带协议、端口或路径',
          }
        }
        if (!isSafeSshUser(effective.sshUser)) {
          return {
            ok: false,
            entryUrl: '',
            publicBaseUrl: '',
            steps,
            error: 'sshUser 只能包含字母、数字、点、下划线、短横线，且以字母或数字开头',
          }
        }

        // ① 生成或复用门禁 cookie 值（密码模式下它只是会话 cookie 的随机值，不再出现在 URL 里）
        const gateSecret = effective.gateSecret || previous?.gateSecret || generateGateSecret()
        steps.push(`会话 cookie 标记已${previous?.gateSecret || effective.gateSecret ? '复用' : '生成'}`)

        // ② 准备登录账号密码（只保存 bcrypt 哈希；明文不落盘）
        const passwordUser =
          args.passwordUser !== undefined ? String(args.passwordUser).trim() : effective.passwordUser || 'dsh'
        if (!/^[A-Za-z0-9._-]{1,32}$/u.test(passwordUser)) {
          return {
            ok: false,
            entryUrl: '',
            publicBaseUrl: '',
            steps,
            error: 'passwordUser 只能包含字母、数字、点、下划线、短横线，长度 1-32',
          }
        }
        let passwordHash = effective.passwordHash || ''
        let generatedPassword = ''
        const wantedPassword = typeof args.password === 'string' ? args.password : ''
        if (wantedPassword !== '' && wantedPassword.length < 8) {
          return { ok: false, entryUrl: '', publicBaseUrl: '', steps, error: '登录密码至少 8 位' }
        }
        if (wantedPassword !== '') {
          steps.push('正在用服务器上的 Caddy 生成密码哈希')
          const hashed = await hashPasswordRemote(sshTarget(effective), wantedPassword)
          if (!hashed.ok) {
            return { ok: false, entryUrl: '', publicBaseUrl: '', steps, error: hashed.error }
          }
          passwordHash = hashed.hash
          steps.push('已按指定密码生成 bcrypt 哈希')
        } else if (passwordHash === '') {
          generatedPassword = generatePassword()
          steps.push('未指定密码，正在生成随机登录密码')
          const hashed = await hashPasswordRemote(sshTarget(effective), generatedPassword)
          if (!hashed.ok) {
            return { ok: false, entryUrl: '', publicBaseUrl: '', steps, error: hashed.error }
          }
          passwordHash = hashed.hash
          steps.push('已生成随机登录密码并完成哈希')
        } else {
          steps.push('沿用已配置的登录密码')
        }

        // ③ 签宿主 cookie
        const secretResult = await loadBrowserSessionSecret(dshHome)
        if (!secretResult.ok) {
          return {
            ok: false,
            entryUrl: '',
            publicBaseUrl: '',
            steps,
            error: `读取宿主签名密钥失败：${secretResult.problem}`,
          }
        }
        const authority = cookieAuthority(effective)
        const signed = signCookie(secretResult.secret, authority, Date.now(), effective.cookieMaxAgeDays)
        steps.push(`已签认证 cookie（authority=${authority}，有效期 ${effective.cookieMaxAgeDays} 天）`)

        // ④ 生成并部署 Caddy 配置（独立站点片段，不覆盖服务器上已有站点）
        const siteOptions = {
          scheme: effective.scheme,
          hostHeader: effective.domain !== '' ? effective.domain : effective.vpsHost,
          publicPort: effective.publicPort,
          remotePort: effective.remotePort,
          gateSecret,
          dshCookie: cookieHeader(signed.name, signed.value),
          passwordHash,
          passwordUser,
          domain: effective.domain,
          exposeCa: false,
        }
        const provision = await sshExec(
          sshTarget(effective),
          renderProvisionScript({
            mainfile: renderMainCaddyfile(siteOptions),
            snippet: renderSiteBlock(siteOptions),
            exposeCa: false,
          }),
          { timeoutMs: 300_000 },
        )
        if (provision.code !== 0) {
          steps.push('Caddy 部署失败')
          return {
            ok: false,
            entryUrl: '',
            publicBaseUrl: '',
            steps,
            error: (provision.stderr || provision.stdout).trim().slice(0, 1500),
          }
        }
        steps.push('Caddy 已安装并重载')

        // ⑤ 建隧道（统一走 spawnManagedTunnel，断开后自动重连）
        if (tunnel !== null) {
          tunnel.closing = true
          try {
            tunnel.child.kill('SIGKILL')
          } catch {
            /* 已退出 */
          }
          tunnel = null
        }
        effectiveConfig = { ...effective, gateSecret, passwordHash, passwordUser }
        autoReconnect = true
        spawnManagedTunnel(effectiveConfig, true)
        steps.push('反向隧道已建立')

        await new Promise((resolve) => setTimeout(resolve, 4000))

        const probe = await sshExec(sshTarget(effective), renderProbeScript(effective.remotePort), {
          timeoutMs: 30_000,
        })
        const listening = probe.stdout.includes('LISTENING')
        steps.push(
          listening
            ? `服务器 127.0.0.1:${effective.remotePort} 已监听`
            : '⚠️ 服务器上未检测到监听，隧道可能没起来',
        )

        await writeState(dshHome, {
          version: 1,
          vpsHost: effective.vpsHost,
          sshUser: effective.sshUser,
          sshPort: effective.sshPort,
          sshKeyPath: effective.sshKeyPath,
          localPort: effective.localPort,
          domain: effective.domain,
          scheme: effective.scheme,
          publicPort: effective.publicPort,
          remotePort: effective.remotePort,
          gateSecret,
          passwordHash,
          passwordUser,
          cookieAuthority: authority,
          autoStart: autoStartEnabled,
          autoRestart: autoRestartEnabled,
          configuredAt: new Date().toISOString(),
          auditDeployedAt: new Date().toISOString(),
        })
        steps.push(`状态已写入 ${statePath(dshHome)}`)

        return {
          ok: listening,
          entryUrl: passwordHash ? publicBaseUrl(effective) : entryUrl(effective, gateSecret),
          publicBaseUrl: publicBaseUrl(effective),
          steps,
          error: listening ? '' : '隧道未就绪，请用 remote_access_status 复查',
          loginUser: passwordUser,
          generatedPassword,
        }
      } catch (error) {
        return {
          ok: false,
          entryUrl: '',
          publicBaseUrl: '',
          steps,
          error: String(error?.message ?? error),
          loginUser: '',
          generatedPassword: '',
        }
      }
    },
  })

  // ── 工具：停止 ────────────────────────────────────────────────────────
  registerTool({
    name: 'remote_access_stop',
    description: '断开反向隧道，立刻切断手机/外网访问。服务器上的 Caddy 保持运行但不再有后端。',
    parameters: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: { stopped: { type: 'boolean' } },
        required: ['stopped'],
        additionalProperties: false,
      },
      render: (_args, value) => [
        { type: 'text', text: value.stopped ? '已断开隧道，手机现在无法访问。' : '当前没有运行中的隧道。' },
      ],
    },
    async execute() {
      autoReconnect = false
      clearReconnect()
      if (tunnel === null) return { stopped: false }
      tunnel.closing = true
      try {
        tunnel.child.kill('SIGKILL')
      } catch {
        /* 已退出 */
      }
      tunnel = null
      return { stopped: true }
    },
  })

  // ── 工具：轮换凭据 ────────────────────────────────────────────────────
  registerTool({
    name: 'remote_access_rotate',
    description:
      '更换手机登录密码并轮换全部会话凭据：必须传入新的 password（至少 8 位），可同时传 passwordUser 修改登录用户名。' +
      '旧密码、旧 cookie 与旧入口立即失效，已登录的外部设备需要重新登录。',
    parameters: {
      type: 'object',
      properties: {
        password: { type: 'string', description: '手机登录新密码（至少 8 位）；必填' },
        passwordUser: { type: 'string', description: '可选的手机登录新用户名' },
      },
      required: ['password'],
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          ok: { type: 'boolean' },
          entryUrl: { type: 'string' },
          error: { type: 'string' },
          loginUser: { type: 'string' },
        },
        required: ['ok', 'entryUrl', 'error'],
        additionalProperties: false,
      },
      render: (_args, value) => [
        {
          type: 'text',
          text: value.ok
            ? `已更换登录密码并轮换凭据，旧密码与已登录设备均已失效。\n手机入口：${value.entryUrl}\n登录用户名：${value.loginUser || 'dsh'}`
            : `轮换失败：${value.error}`,
        },
      ],
    },
    async execute(args) {
      const wantedPassword = typeof args.password === 'string' ? args.password : ''
      if (wantedPassword.length < 8) {
        return {
          ok: false,
          entryUrl: '',
          error: '轮换必须同时提供至少 8 位的新 password，才能让旧密码与已登录设备失效',
        }
      }
      const previous = await readState(dshHome)
      if (previous === undefined) {
        return { ok: false, entryUrl: '', error: '尚未配置，先调用 remote_access_setup' }
      }
      const effective = mergeSavedConfig({ ...config }, previous)
      let passwordHash = effective.passwordHash || ''
      let passwordUser =
        args.passwordUser !== undefined ? String(args.passwordUser).trim() : effective.passwordUser || 'dsh'
      if (!/^[A-Za-z0-9._-]{1,32}$/u.test(passwordUser)) {
        return {
          ok: false,
          entryUrl: '',
          error: 'passwordUser 只能包含字母、数字、点、下划线、短横线，长度 1-32',
        }
      }
      // 「旧密码失效」承诺要求新密码确实不同；服务器端 bcrypt 校验，环境不支持时跳过。
      if (passwordHash !== '') {
        const differs = await passwordDiffersFromOld(sshTarget(effective), passwordHash, wantedPassword)
        if (differs === 'same') {
          return {
            ok: false,
            entryUrl: '',
            error: '新密码与旧密码相同；换密必须使用不同的新密码，否则旧密码依然有效',
          }
        }
      }
      const hashed = await hashPasswordRemote(sshTarget(effective), wantedPassword)
      if (!hashed.ok) return { ok: false, entryUrl: '', error: hashed.error }
      passwordHash = hashed.hash

      const gateSecret = generateGateSecret()
      const secretResult = await loadBrowserSessionSecret(dshHome)
      if (!secretResult.ok) {
        return { ok: false, entryUrl: '', error: `读取签名密钥失败：${secretResult.problem}` }
      }
      const authority = cookieAuthority(effective)
      const signed = signCookie(secretResult.secret, authority, Date.now(), effective.cookieMaxAgeDays)

      const siteOptions = {
        scheme: effective.scheme,
        hostHeader: effective.domain !== '' ? effective.domain : effective.vpsHost,
        publicPort: effective.publicPort,
        remotePort: effective.remotePort,
        gateSecret,
        dshCookie: cookieHeader(signed.name, signed.value),
        passwordHash,
        passwordUser,
        domain: effective.domain,
        exposeCa: false,
      }
      const provision = await sshExec(
        sshTarget(effective),
        renderProvisionScript({
          mainfile: renderMainCaddyfile(siteOptions),
          snippet: renderSiteBlock(siteOptions),
          exposeCa: false,
        }),
        { timeoutMs: 300_000 },
      )
      if (provision.code !== 0) {
        return { ok: false, entryUrl: '', error: (provision.stderr || provision.stdout).trim().slice(0, 800) }
      }

      await writeState(dshHome, {
        ...previous,
        gateSecret,
        passwordHash,
        passwordUser,
        cookieAuthority: authority,
        rotatedAt: new Date().toISOString(),
        auditDeployedAt: new Date().toISOString(),
      })
      effectiveConfig = { ...effectiveConfig, ...effective, gateSecret, passwordHash, passwordUser }
      return {
        ok: true,
        entryUrl: passwordHash ? publicBaseUrl(effective) : entryUrl(effective, gateSecret),
        error: '',
        loginUser: passwordUser,
      }
    },
  })

  /** 面板轮询用的快速状态：完全不访问 SSH，不返回 gateSecret / 哈希 / 旧入口密钥。 */
  const describePanelState = async () => {
    const current = await refreshEffective()
    const saved = await readState(dshHome)
    const configured = current.vpsHost !== ''
    const tunnelAlive = tunnel !== null && tunnel.child.exitCode === null && !tunnel.child.killed
    const hasPassword = current.passwordHash !== ''
    return {
      configured,
      tunnelAlive,
      autoReconnect,
      autoStart: autoStartEnabled,
      autoRestart: autoRestartEnabled,
      supervisor: getSupervisorInfo(dshHome),
      runtime: {
        kind: desktopRuntime ? 'desktop' : 'web',
        origin: runtimeOrigin,
        localPort: runtimeLocalPort,
      },
      vpsHost: current.vpsHost,
      sshUser: current.sshUser,
      sshPort: current.sshPort,
      sshKeyPath: current.sshKeyPath,
      domain: current.domain,
      scheme: current.scheme,
      publicPort: current.publicPort,
      localPort: current.localPort,
      remotePort: current.remotePort,
      passwordUser: current.passwordUser,
      cookieMaxAgeDays: current.cookieMaxAgeDays,
      hasPassword,
      legacyEntry:
        configured && !hasPassword && (current.gateSecret !== '' || (saved?.gateSecret ?? '') !== ''),
      publicBaseUrl: configured ? publicBaseUrl(current) : '',
      entryUrl: configured && hasPassword ? publicBaseUrl(current) : '',
      configuredAt: typeof saved?.configuredAt === 'string' ? saved.configuredAt : '',
      rotatedAt: typeof saved?.rotatedAt === 'string' ? saved.rotatedAt : '',
    }
  }

  /**
   * 串行化写状态的操作（setup/rotate/开关/部署审计）：都按“读状态→改→写回”
   * 工作，并发会互相覆盖字段或交错 spawn 隧道/守护。
   */
  let opChain = Promise.resolve()
  const withOpLock = (fn) => {
    const result = opChain.then(fn, fn)
    opChain = result.then(
      () => {},
      () => {},
    )
    return result
  }

  /** 面板开关：持久保存下次 DSH 启动是否自动连接；开启时立即恢复当前会话的托管隧道。 */
  const setAutoStart = (enabled) =>
    withOpLock(async () => {
      const saved = await readState(dshHome)
      await writeState(dshHome, {
        ...(saved ?? {}),
        version: saved?.version ?? 1,
        autoStart: enabled,
      })
      autoStartEnabled = enabled
      if (enabled && !disposed) {
        await refreshEffective()
        autoReconnect = true
        clearReconnect()
        autoTunnel()
      }
      return { enabled: autoStartEnabled }
    })

  /** 面板开关：持久保存是否由外部守护进程在 DSH 意外退出后自动重启。 */
  const setAutoRestart = (enabled) =>
    withOpLock(async () => {
      const saved = await readState(dshHome)
      await writeState(dshHome, {
        ...(saved ?? {}),
        version: saved?.version ?? 1,
        autoRestart: enabled,
      })
      autoRestartEnabled = enabled
      if (!enabled) {
        stopSupervisor(dshHome)
        return { enabled, supervisor: getSupervisorInfo(dshHome), error: '' }
      }
      const supervisor = await armSupervisor()
      if (supervisor.error) {
        autoRestartEnabled = false
        const latest = await readState(dshHome)
        await writeState(dshHome, {
          ...(latest ?? saved ?? {}),
          version: latest?.version ?? 1,
          autoRestart: false,
        })
        return { enabled: false, supervisor, error: supervisor.error }
      }
      return { enabled, supervisor, error: supervisor.error || '' }
    })

  // 工具入口与面板 API（共用同一 execute）也走同一把锁，setup/rotate 不与开关并发。
  for (const name of ['remote_access_setup', 'remote_access_rotate']) {
    const def = toolDefinitions[name]
    const raw = def.execute.bind(def)
    def.execute = (args) => withOpLock(() => raw(args))
  }

  /** 不访问 SSH 的空/已缓存设备摘要。 */
  const cachedAudit = (configured, extra = {}) => ({
    ready: false,
    configured,
    needsSetup: false,
    error: '',
    lastReadAt: '',
    logLines: 0,
    ...extra,
    ...summarizeDevices(readDeviceStore(dshHome)),
  })

  /** 从服务器只读 tail Caddy JSON 访问日志，聚合并标记可疑新设备。 */
  const listSessions = async () => {
    const current = await refreshEffective()
    if (current.vpsHost === '') return { ok: true, audit: cachedAudit(false) }
    const probe = await sshExec(sshTarget(current), renderAuditLogReaderScript(), { timeoutMs: 20_000 })
    if (probe.code !== 0) {
      return {
        ok: true,
        audit: cachedAudit(true, {
          error: (probe.stderr || probe.stdout || '读取服务器登录日志失败').trim().slice(0, 300),
        }),
      }
    }
    if (!probe.stdout.includes('DRA_LOG_PRESENT')) {
      return {
        ok: true,
        audit: cachedAudit(true, {
          needsSetup: true,
          error: '服务器尚未启用登录设备日志；点「部署登录检测」或重新开通后生效',
        }),
      }
    }
    const now = Date.now()
    const observations = parseCaddyAccessLog(probe.stdout, now)
    const failureObservations = parseCaddyAuthFailures(probe.stdout, now)
    const previous = readDeviceStore(dshHome)
    const mergedDevices = mergeDeviceObservations(previous.devices, observations, now, previous.seenLines)
    const mergedFailures = mergeFailureObservations(
      previous.failures,
      failureObservations,
      mergedDevices.seenLines,
    )
    const pruned = pruneAuditStore(
      {
        devices: mergedDevices.devices,
        failures: mergedFailures.failures,
        seenLines: mergedFailures.seenLines,
      },
      now,
    )
    const prunedChanged =
      Object.keys(pruned.devices || {}).length !== Object.keys(previous.devices || {}).length ||
      Object.keys(pruned.failures || {}).length !== Object.keys(previous.failures || {}).length
    // 只有真正出现新行（或记录被清理）才落盘；重复读取同一窗口不再写 updatedAt。
    const prevSeen = new Set(Array.isArray(previous.seenLines) ? previous.seenLines : [])
    const freshLines = [...observations, ...failureObservations].reduce(
      (sum, item) => sum + (item.lineHashes || []).filter((h) => !prevSeen.has(h)).length,
      0,
    )
    const changed = freshLines > 0 || prunedChanged
    const merged = {
      ...previous,
      ...pruned,
      updatedAt: changed ? new Date(now).toISOString() : previous.updatedAt,
    }
    if (changed) writeDeviceStore(dshHome, merged)
    return {
      ok: true,
      audit: {
        ...cachedAudit(true),
        ready: true,
        lastReadAt: new Date().toISOString(),
        logLines: observations.length,
        failureLogLines: failureObservations.length,
        ...summarizeDevices(merged),
      },
    }
  }

  /** 仅修改本地设备名单的人工可信标记，不触碰服务器或登录凭据。 */
  const setDeviceTrust = async (id, trusted) => {
    const store = readDeviceStore(dshHome)
    if (!store.devices[id]) return { ok: false, error: '设备记录不存在，先刷新登录设备' }
    store.devices[id] = {
      ...store.devices[id],
      trusted,
      trustedAt: trusted ? new Date().toISOString() : '',
    }
    store.updatedAt = new Date().toISOString()
    writeDeviceStore(dshHome, store)
    return { ok: true, audit: cachedAudit(true, { ready: true, ...summarizeDevices(store) }) }
  }

  /** 从本机审计名单移除设备或失败记录；不登出设备、不改服务器。 */
  const forgetAuditRecord = async (id, kind) => {
    const store = readDeviceStore(dshHome)
    const bucket = kind === 'failure' ? 'failures' : 'devices'
    if (!store[bucket]?.[id]) return { ok: false, error: '审计记录不存在，先刷新登录设备' }
    delete store[bucket][id]
    store.version = 3
    store.updatedAt = new Date().toISOString()
    writeDeviceStore(dshHome, store)
    return { ok: true, audit: cachedAudit(true, { ready: true, ...summarizeDevices(store) }) }
  }

  /** 不更换密码，只把带审计日志的新 Caddy 片段平滑重载到服务器。 */
  const deployAudit = () =>
    withOpLock(async () => {
      const previous = await readState(dshHome)
      if (!previous || typeof previous.vpsHost !== 'string' || previous.vpsHost === '') {
        return { ok: false, error: '尚未开通，先配置服务器并开通手机访问' }
      }
      const effective = mergeSavedConfig({ ...config }, previous)
      const gateSecret = effective.gateSecret || previous.gateSecret || ''
      if (gateSecret === '') return { ok: false, error: '状态缺少门禁凭据，请重新开通或更换密码' }
      const secretResult = await loadBrowserSessionSecret(dshHome)
      if (!secretResult.ok) return { ok: false, error: `读取签名密钥失败：${secretResult.problem}` }
      const authority = cookieAuthority(effective)
      const signed = signCookie(secretResult.secret, authority, Date.now(), effective.cookieMaxAgeDays)
      const siteOptions = {
        scheme: effective.scheme,
        hostHeader: effective.domain !== '' ? effective.domain : effective.vpsHost,
        publicPort: effective.publicPort,
        remotePort: effective.remotePort,
        gateSecret,
        dshCookie: cookieHeader(signed.name, signed.value),
        passwordHash: effective.passwordHash || '',
        passwordUser: effective.passwordUser || 'dsh',
        domain: effective.domain,
        exposeCa: false,
      }
      const provision = await sshExec(
        sshTarget(effective),
        renderProvisionScript({
          mainfile: renderMainCaddyfile(siteOptions),
          snippet: renderSiteBlock(siteOptions),
          exposeCa: false,
        }),
        { timeoutMs: 300_000 },
      )
      if (provision.code !== 0) {
        return { ok: false, error: (provision.stderr || provision.stdout || '部署失败').trim().slice(0, 800) }
      }
      const auditDeployedAt = new Date().toISOString()
      await writeState(dshHome, { ...previous, auditDeployedAt })
      return { ok: true, auditDeployedAt, message: '登录设备审计已部署，Caddy 已平滑重载' }
    })

  // Web 面板是可选增强：没有 webServer 的 profile 仍能只用对话工具。
  if (typeof ctx.inject === 'function') {
    ctx.inject(['webServer'], (webCtx) => {
      try {
        runtimeOrigin = String(webCtx.webServer?.getOrigin?.() || runtimeOrigin || '')
        const url = new URL(runtimeOrigin)
        if ((url.protocol === 'http:' || url.protocol === 'https:') && url.port !== '') {
          const port = Number(url.port)
          if (Number.isSafeInteger(port) && port > 0 && port <= 65535) {
            runtimeLocalPort = port
            effectiveConfig.localPort = port
          }
        }
      } catch {
        // 非 HTTP 入口或宿主未暴露 origin 时沿用配置/状态中的 localPort。
      }
      registerPanelApi(webCtx, {
        describeState: describePanelState,
        setup: (args) => toolDefinitions.remote_access_setup.execute(args),
        status: () => toolDefinitions.remote_access_status.execute({}),
        stop: () => toolDefinitions.remote_access_stop.execute({}),
        rotate: (args) => toolDefinitions.remote_access_rotate.execute(args),
        setAutoStart,
        setAutoRestart,
        listSessions,
        setDeviceTrust,
        forgetAuditRecord,
        deployAudit,
      })
      // 手机首次打开时先显示品牌加载页；脚本在宽屏与镜像 iframe 中自行移除，不参与任何认证/业务逻辑。
      webCtx.on('webserver/index-inject', (table) => {
        table.push(...bootLoaderInjections())
      })
    })
  }

  ctx.logger?.info?.('dsh-remote-station 已加载', { vpsHost: config.vpsHost || '(未配置)' })
}
