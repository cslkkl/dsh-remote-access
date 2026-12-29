/**
 * 冒烟测试：不碰网络、不碰 DSH，只验证纯函数与模块可加载。
 *
 * 覆盖三件容易静默失效的事：
 *  1. 模块能加载（零外部依赖）
 *  2. apply() 能注册工具（模拟 cordis ctx）
 *  3. Caddyfile 生成结果里保留了三条不能丢的指令
 */

import { strict as assert } from 'node:assert'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { Readable } from 'node:stream'

const mod = await import('../lib/index.js')
const config = await import('../lib/config.js')
const cookie = await import('../lib/cookie-sign.js')
const caddy = await import('../lib/caddy.js')
const state = await import('../lib/state.js')
const panelApi = await import('../lib/panel-api.js')
const supervisor = await import('../lib/supervisor.js')
const audit = await import('../lib/audit.js')
const root = fileURLToPath(new URL('../', import.meta.url))
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

let passed = 0
/** 跑一条断言并计数。 */
function check(name, fn) {
  try {
    fn()
    passed += 1
    console.log(`ok   ${name}`)
  } catch (error) {
    console.error(`FAIL ${name}`)
    console.error(String(error?.message ?? error))
    process.exitCode = 1
  }
}

check('插件导出 apply/inject/name', () => {
  assert.equal(typeof mod.apply, 'function')
  assert.deepEqual(mod.inject, ['tools'])
  assert.equal(mod.name, pkg.name)
  assert.equal(mod.name, 'dsh-remote-station')
})

check('包清单声明 DSH bundle，且与插件入口名一致', () => {
  assert.equal(pkg.name, mod.name)
  assert.equal(typeof pkg.version, 'string')
  assert.ok(pkg.dsh?.bundle?.patch, '缺少 dsh.bundle.patch')
  const patch = readFileSync(join(root, pkg.dsh.bundle.patch), 'utf8')
  assert.match(patch, new RegExp(`^\\s*name:\\s*['"]?${pkg.name}['"]?\\s*$`, 'mu'))
  assert.equal(pkg.exports?.['./package.json'], './package.json')
  assert.equal(pkg.exports?.['./client'], './lib/client/index.js')
  assert.equal(pkg.dsh?.client?.platform, 'web')
  assert.equal(pkg.engines?.dsh, '^0.3.0-rc.4 || ^0.4.0-rc.1')
})

check('图标、MIT 许可证与双语元数据可随包分发', () => {
  assert.equal(pkg.icon, './icon.svg')
  assert.ok(existsSync(join(root, pkg.icon)), '图标文件不存在')
  assert.equal(pkg.license, 'MIT')
  assert.ok(existsSync(join(root, 'LICENSE')), '缺少 LICENSE')
  assert.ok(pkg.files.includes('locale/*.json'), 'files 未包含 locale')
  assert.ok(pkg.files.includes('LICENSE'), 'files 未包含 LICENSE')
  assert.equal(pkg.exports?.['./locale/*.json'], './locale/*.json')
  for (const language of ['en', 'zh']) {
    const locale = JSON.parse(readFileSync(join(root, 'locale', `${language}.json`), 'utf8'))
    assert.ok(locale.meta?.title?.trim(), `${language} 缺少标题`)
    assert.ok(locale.meta?.description?.trim(), `${language} 缺少描述`)
  }
})

check('零运行时依赖：包清单与 lib 源码均不引用第三方包', () => {
  assert.deepEqual(Object.keys(pkg.dependencies ?? {}), [])
  for (const file of readdirSync(join(root, 'lib')).filter((name) => name.endsWith('.js'))) {
    const source = readFileSync(join(root, 'lib', file), 'utf8').replace(/\/\*[\s\S]*?\*\//gu, '')
    for (const match of source.matchAll(/(?:from\s+|import\s*\(\s*)['"]([^'"]+)['"]/gu)) {
      const specifier = match[1]
      assert.ok(
        specifier.startsWith('node:') || specifier.startsWith('./') || specifier.startsWith('../'),
        `${file} 引用了第三方模块 ${specifier}`,
      )
    }
  }
})

check('apply() 注册 4 个工具', () => {
  const names = []
  mod.apply(
    {
      tools: {
        register: (definition) => {
          names.push(definition.name)
          return () => {}
        },
      },
      effect: (fn) => {
        // Cordis effect 接收「返回清理函数的工厂」；跑完后立即清理，
        // 避免测试去连 192.0.2.1 建隧道 / 定时重连。
        const dispose = fn()
        if (typeof dispose === 'function') dispose()
      },
      logger: { info() {} },
    },
    { vpsHost: '192.0.2.1' },
  )
  assert.deepEqual(names.sort(), [
    'remote_access_rotate',
    'remote_access_setup',
    'remote_access_status',
    'remote_access_stop',
  ])
})

check('守护状态识别 Desktop 模式并丢弃过期 PID', () => {
  const home = mkdtempSync(join(tmpdir(), 'dsh-ra-smoke-guard-'))
  try {
    const paths = supervisor.supervisorPaths(home)
    mkdirSync(paths.dir, { recursive: true })
    writeFileSync(
      paths.status,
      JSON.stringify({
        pid: process.pid,
        mode: 'desktop',
        childPid: process.pid,
        state: 'watching',
        restarts: 2,
      }),
    )
    const active = supervisor.getSupervisorInfo(home)
    assert.equal(active.active, true)
    assert.equal(active.mode, 'desktop')
    assert.equal(active.restarts, 2)
    writeFileSync(
      paths.status,
      JSON.stringify({ pid: 2147483647, mode: 'cli', state: 'watching', restarts: 9 }),
    )
    const stale = supervisor.getSupervisorInfo(home)
    assert.equal(stale.active, false)
    assert.equal(stale.pid, null)
    assert.equal(stale.state, 'stopped')
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

check('配置默认值完整', () => {
  const normalized = config.normalizeConfig({})
  assert.equal(normalized.localPort, 3080)
  assert.equal(normalized.remotePort, 18080)
  assert.equal(normalized.scheme, 'http')
  assert.equal(normalized.passwordHash, '')
  assert.equal(normalized.passwordUser, 'dsh')
  assert.equal(normalized.magpiePath, '')
  assert.equal('localScheme' in normalized, false, '未实现的 localScheme 选项不应继续公开')
})

check('https 无域名时抛错', () => {
  assert.throws(() => config.normalizeConfig({ scheme: 'https' }), /domain/)
})

check('端口非法时抛错', () => {
  assert.throws(() => config.normalizeConfig({ localPort: 0 }), /localPort/)
})

check('cookie 名由 authority 哈希决定', () => {
  assert.equal(cookie.cookieName('example.com'), cookie.cookieName('example.com'))
  assert.notEqual(cookie.cookieName('example.com'), cookie.cookieName('example.com:443'))
})

check('cookie 值为 v1.<body>.<sig> 结构', () => {
  const secret = Buffer.alloc(32, 7)
  const signed = cookie.signCookie(secret, 'example.com', 1_700_000_000_000, 30)
  assert.match(signed.value, /^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/)
  assert.equal(signed.payload.authority, 'example.com')
})

check('Caddyfile 保留三条关键指令', () => {
  const text = caddy.renderCaddyfile({
    scheme: 'http',
    hostHeader: 'example.com',
    publicPort: 80,
    remotePort: 18080,
    gateSecret: 'gate',
    dshCookie: 'dsh-auth-x=v1.y.z',
  })
  assert.ok(text.includes('flush_interval -1'), '缺 flush_interval 会让 SSE/WebSocket 被缓冲')
  assert.ok(text.includes('default_sni'), '缺 default_sni 会让裸 IP 的 TLS 握手失败')
  assert.ok(text.includes('header_up Cookie'), '缺 cookie 注入则无法绕过启动 token')
  assert.ok(text.includes('protocols h1 h2'), '缺此项会启用 QUIC，移动网络下不稳')
})

check('密码模式的 Caddyfile 使用 basic_auth + 会话 cookie', () => {
  const text = caddy.renderCaddyfile({
    scheme: 'http',
    hostHeader: '203.0.113.10',
    publicPort: 80,
    remotePort: 18080,
    gateSecret: 'gate',
    dshCookie: 'dsh-auth-x=v1.y.z',
    passwordHash: '$2a$14$abc',
    passwordUser: 'csl',
  })
  assert.ok(text.includes('basic_auth @no_cookie'))
  assert.ok(text.includes('csl $2a$14$abc'))
  assert.ok(text.includes('Set-Cookie "dshgate=gate;'))
  assert.ok(!text.includes('@unlock query k='), '密码模式不应再暴露 ?k= 入口')
})

check('站点片段不含全局块，可安全 import 进已有 Caddyfile', () => {
  const options = {
    scheme: 'http',
    hostHeader: 'example.com',
    publicPort: 80,
    remotePort: 18080,
    gateSecret: 'gate',
    dshCookie: 'dsh-auth-x=v1.y.z',
    passwordHash: '$2a$14$abc',
  }
  const snippet = caddy.renderSiteBlock(options)
  const main = caddy.renderMainCaddyfile(options)
  assert.ok(!snippet.includes('default_sni'), '片段不能带全局选项，否则多站点配置会冲突')
  assert.ok(snippet.includes('http://example.com {'))
  assert.ok(main.includes('default_sni example.com'))
  assert.ok(main.includes('import /etc/caddy/dsh-remote-access.caddy'))
})

check('部署脚本以 base64 传片段与主配置，并带校验回滚', () => {
  const mainfile = 'main {}\n'
  const snippet = 'site {}\n'
  const provision = caddy.renderProvisionScript({ mainfile, snippet, exposeCa: false })
  const carriers = [...provision.matchAll(/printf '%s' '([^']+)' \| base64 -d/g)].map((m) => m[1])
  assert.ok(carriers.length >= 2, '应有片段、主配置的 base64 载体')
  assert.equal(Buffer.from(carriers[0], 'base64').toString('utf8'), snippet)
  assert.deepEqual([...new Set(carriers.slice(1))], [Buffer.from(mainfile, 'utf8').toString('base64')])
  assert.ok(provision.includes('rollback_config'))
  // validate 输出用 mktemp（0600），不再落 /tmp 固定文件。
  assert.ok(provision.includes('VLOG=$(mktemp)'))
  assert.ok(!provision.includes('dsh-remote-access-validate.log'))
  assert.ok(provision.includes('touch "$LOG"'))
  assert.ok(provision.includes('chown caddy:caddy "$LOG"'))
  assert.ok(provision.includes('chmod 600 "$LOG"'))
  assert.ok(provision.includes('chmod 600 "$SNIPPET"'))
  assert.ok(provision.includes('chmod 700 /etc/caddy/.dsh-remote-access-backup'))
  assert.ok(provision.includes('Caddy 重载后未稳定运行'))
  assert.ok(provision.includes('systemctl reset-failed caddy'))
})

check('自动生成的密码足够长且只用易辨认字符', () => {
  const a = state.generatePassword()
  const b = state.generatePassword()
  assert.equal(a.length, 16)
  assert.match(a, /^[A-HJ-NP-Za-km-z2-9]+$/)
  assert.notEqual(a, b)
})

check('Client bundle 可在 DSH 模块加载器协议下注册主面板与侧栏入口', () => {
  let definition
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(value) {
          definition = value
        },
      },
    },
    console,
  }
  vm.runInNewContext(readFileSync(join(root, 'lib/client/index.js'), 'utf8'), sandbox, {
    filename: 'client/index.js',
  })
  assert.equal(definition?.id, pkg.name)
  assert.equal(typeof definition.factory, 'function')
  const ReactStub = {
    createElement: () => null,
    useState: (value) => [value, () => {}],
    useEffect: () => {},
    useRef: (value) => ({ current: value }),
    useCallback: (fn) => fn,
    useMemo: (fn) => fn(),
  }
  const plugin = definition.factory((name) => {
    assert.equal(name, 'react')
    return ReactStub
  })
  assert.deepEqual(Array.from(plugin.inject), ['slots', 'locale'])
  const registrations = []
  const dictionaries = {}
  const cleanups = []
  plugin.apply({
    locale: {
      register(namespace, values) {
        dictionaries[namespace] = values
        return () => {}
      },
      bind: () => (key) => `t:${key}`,
    },
    slots: {
      inject: (_name, factory) => factory(),
      register: (options, component) => {
        registrations.push({ options, component })
        return () => {}
      },
    },
    effect: (factory) => {
      const cleanup = factory()
      if (typeof cleanup === 'function') cleanups.push(cleanup)
    },
  })
  assert.deepEqual(
    registrations.map((item) => [item.options.name, item.options.id || item.options.key]).sort(),
    [
      ['main', 'dsh-remote-access'],
      ['sidebar.panellist', 'dsh-remote-access'],
    ],
  )
  const entry = registrations.find((item) => item.options.name === 'sidebar.panellist')
  assert.equal(entry.options.label(), 't:entry')
  const dict = dictionaries['dsh-remote-access']
  assert.deepEqual(Object.keys(dict.zh).sort(), Object.keys(dict.en).sort())
  assert.ok(Object.keys(dict.zh).length > 80)
  const devices = Array.from(plugin.__test.DEVICES)
  assert.deepEqual(
    Array.from(devices, (item) => [item.id, item.os, item.label]),
    [
      ['iphone18promax', 'ios', 'iPhone 18 Pro Max'],
      ['xiaomi18promax', 'android', '小米 18 Pro Max'],
      ['mate90promax', 'harmony', '华为 Mate 90 Pro Max'],
    ],
  )
  assert.equal(new Set(devices.map((item) => item.os)).size, 3)
  for (const device of devices) {
    assert.ok(device.w >= 430 && device.h >= 940 && device.scale > 0)
    assert.ok(device.osName && device.display.includes('6.9″'))
  }
  assert.match(devices[0].display, /2868 × 1320/u)
  assert.match(devices[1].display, /2624 × 1208/u)
  assert.match(devices[2].display, /2848 × 1320/u)
  for (const cleanup of cleanups) cleanup()
})

check('真实 DSH 镜像 iframe 内不再注册远程访问面板，避免嵌套递归', () => {
  let definition
  const sandbox = {
    window: {
      top: {},
      self: {},
      __ModuleLoader__: {
        load(value) {
          definition = value
        },
      },
    },
    console,
  }
  vm.runInNewContext(readFileSync(join(root, 'lib/client/index.js'), 'utf8'), sandbox, {
    filename: 'client/index.js',
  })
  const ReactStub = {
    createElement: () => null,
    useState: (value) => [value, () => {}],
    useEffect: () => {},
    useRef: (value) => ({ current: value }),
    useCallback: (fn) => fn,
    useMemo: (fn) => fn(),
  }
  const plugin = definition.factory(() => ReactStub)
  let registrations = 0
  plugin.apply({
    effect: () => registrations++,
    locale: { register: () => (registrations++, () => {}) },
    slots: { inject: () => registrations++, register: () => registrations++ },
  })
  assert.equal(registrations, 0)
})

check('连接态手机预览嵌入同源真实 DSH iframe，已移除仿造首页与假聊天', () => {
  const client = readFileSync(join(root, 'lib/client/index.js'), 'utf8')
  assert.ok(client.includes("className: 'dra-pv-live-frame'"))
  assert.ok(client.includes("src: '/'"))
  assert.ok(client.includes("title: t('phone.liveActualTitle')"))
  assert.ok(client.includes("className: 'dra-pv-live-loading'"))
  assert.ok(client.includes("mode === 'connected' && 'is-action'"))
  assert.ok(!client.includes('function DshHomeArt'))
  assert.ok(!client.includes('sendMessage(fromHome)'))
  assert.ok(!client.includes('phone.sampleReply)'))
})

check('面板默认只呈现当前状态与主操作，检测/运行设置/技术细节按需展开', () => {
  const client = readFileSync(join(root, 'lib/client/index.js'), 'utf8')
  assert.ok(!client.includes('function Guide('))
  assert.ok(!client.includes('function DetectItem('))
  assert.ok(!client.includes('h(Guide, { t })'))
  assert.ok(!client.includes("className: 'dra-detect-grid' }"))
  assert.ok(client.includes('hidden: !showRuntime'))
  assert.ok(client.includes('hidden: !showTech'))
  assert.ok(client.includes("t(editOpen ? 'edit.close' : 'edit.open')"))
  assert.ok(client.includes('!state?.configured'))
})

check('连接详情可选键盘关闭并还原焦点，HTTP 明文风险在已连接主卡可见', () => {
  const client = readFileSync(join(root, 'lib/client/index.js'), 'utf8')
  assert.ok(client.includes("event.key === 'Escape'"))
  assert.ok(client.includes('sheetTriggerRef.current?.focus()'))
  assert.ok(client.includes('const closeSheet = () => {'))
  assert.ok(client.includes('ref: sheetDialogRef'))
  assert.ok(client.includes("event.key !== 'Tab'"))
  assert.equal((client.match(/onClick: closeSheet,/gu) || []).length, 3)
  assert.ok(client.includes("'aria-haspopup': mode === 'connected' ? 'dialog' : undefined"))
  assert.ok(client.includes("'aria-modal': true"))
  assert.ok(client.includes('dra-audit-review dra-http-warning'))
  assert.ok(client.includes("'current.httpWarning'"))
})

check('随 DSH 启动自动连接开关固定在面板顶部，默认开启且折叠区不重复', () => {
  const client = readFileSync(join(root, 'lib/client/index.js'), 'utf8')
  const headerStart = client.indexOf("{ className: 'dra-head-side' }")
  assert.ok(headerStart > 0)
  const header = client.slice(headerStart, client.indexOf('h(StatusPill,', headerStart))
  assert.ok(header.includes("role: 'switch'"))
  assert.ok(header.includes("'aria-checked': state?.autoStart !== false"))
  assert.ok(header.includes("h(Icon, { name: 'play', size: 12 })"))
  assert.ok(header.includes("cx('dra-startup-toggle', state?.autoStart !== false && 'is-on')"))
  assert.ok(header.includes('onClick: () => onAutoStart(state?.autoStart === false)'))
  assert.ok(header.includes("t('autostart.label')"))
  assert.ok(client.includes('.dra-startup-toggle{display:inline-flex'))
  const cardStart = client.indexOf('function CurrentCard(')
  const cardEnd = client.indexOf('function RemoteAccessApp(')
  assert.ok(cardStart > 0 && cardEnd > cardStart)
  const currentCard = client.slice(cardStart, cardEnd)
  assert.equal((currentCard.match(/role: 'switch'/g) || []).length, 1)
  assert.ok(currentCard.includes("t('autorestart.label')"))
  assert.ok(currentCard.includes('hidden: !showRuntime'))
  assert.ok(!currentCard.includes("t('autostart.label')"))
  assert.ok(!currentCard.includes('onAutoStart'))
})

check('P1 安全加固：Caddy 片段权限/Secure cookie/mktemp、主机白名单、rotate 旧密校验、开关与操作互斥', () => {
  const caddy = readFileSync(join(root, 'lib/caddy.js'), 'utf8')
  const config = readFileSync(join(root, 'lib/config.js'), 'utf8')
  const index = readFileSync(join(root, 'lib/index.js'), 'utf8')
  const state = readFileSync(join(root, 'lib/state.js'), 'utf8')
  const supervisor = readFileSync(join(root, 'lib/supervisor.js'), 'utf8')
  const client = readFileSync(join(root, 'lib/client/index.js'), 'utf8')
  // 片段与备份 600、备份目录 700、只留 10 份、validate 用 mktemp。
  assert.ok(caddy.includes('chmod 600 "$SNIPPET"'))
  assert.ok(caddy.includes('chown caddy:caddy "$SNIPPET"'))
  assert.ok(caddy.includes('chmod 700 /etc/caddy/.dsh-remote-access-backup'))
  assert.ok(caddy.includes('chmod 600 "$BACKUP_MAIN" "$BACKUP_SNIPPET"'))
  assert.ok(caddy.includes('tail -n +11'))
  assert.ok(caddy.includes('VLOG=$(mktemp)'))
  assert.ok(!caddy.includes('/tmp/dsh-remote-access-validate.log'))
  assert.ok(!caddy.includes('chown -R caddy:caddy /srv'))
  // https 时 dshgate cookie 带 Secure（两处：密码模式与旧密钥模式）。
  assert.equal((caddy.match(/SameSite=Lax\$\{scheme === 'https' \? '; Secure' : ''\}/gu) || []).length, 2)
  // 主机/用户白名单。
  assert.ok(config.includes('export function isSafeHost'))
  assert.ok(config.includes('export function isSafeSshUser'))
  assert.ok(index.includes('if (!isSafeHost(effective.vpsHost))'))
  assert.ok(index.includes("if (effective.domain !== '' && !isSafeHost(effective.domain))"))
  assert.ok(index.includes('if (!isSafeSshUser(effective.sshUser))'))
  // rotate 服务器端校验新旧密码不同（fail-open）。
  assert.ok(index.includes('async function passwordDiffersFromOld'))
  assert.ok(index.includes("differs === 'same'"))
  // 状态原子写 + 敏感权限；写操作互斥；magpie error 兜底；守护双启动让位。
  assert.ok(state.includes('mode: 0o600'))
  assert.ok(state.includes('await rename(temp, target)'))
  assert.ok(index.includes('const withOpLock = (fn) => {'))
  assert.ok(index.includes("for (const name of ['remote_access_setup', 'remote_access_rotate'])"))
  assert.ok(
    index.includes('const setAutoStart = (enabled) =>\n    withOpLock(async () => {') ||
      index.includes('withOpLock(async () => {'),
  )
  assert.ok(index.includes("child.on('error', () => {})"))
  assert.ok(supervisor.includes('let ensureChain = Promise.resolve()'))
  assert.ok(supervisor.includes('info.pid !== guard.pid'))
  // 前端：失败保留表单、部分成功仍交付密码、对比度、审计竞态序号。
  assert.ok(client.includes('applySnapshot(body, body.ok === true)'))
  assert.ok(client.includes("'notice.setupPartial.title'"))
  assert.ok(client.includes('auditSeqRef.current += 1'))
  assert.ok(client.includes('.dra-startup-toggle.is-on{color:var(--dsw-alias-label-primary)'))
  assert.ok(client.includes('.dra-startup-toggle.is-on>svg{color:var(--dsw-alias-state-success-primary)}'))
})

check('面板 API 的 authority 与 trustedHosts 匹配遵循宿主规则', () => {
  assert.equal(
    panelApi.targetAuthority({ scheme: 'http', publicPort: 80, vpsHost: '203.0.113.10' }),
    '203.0.113.10',
  )
  assert.equal(
    panelApi.targetAuthority({
      scheme: 'https',
      publicPort: 443,
      domain: 'dsh.example.com',
      vpsHost: '203.0.113.10',
    }),
    'dsh.example.com',
  )
  assert.equal(
    panelApi.targetAuthority({ scheme: 'http', publicPort: 8080, vpsHost: '203.0.113.10' }),
    '203.0.113.10:8080',
  )
  assert.equal(panelApi.matchesTrusted(['203.0.113.10'], '203.0.113.10'), true)
  assert.equal(panelApi.matchesTrusted(['dsh.example.com'], 'dsh.example.com:8443'), true)
  assert.equal(panelApi.matchesTrusted(['other.example.com'], 'dsh.example.com'), false)
  const ready = panelApi.parseRemoteProbe({
    code: 0,
    stdout: 'DSH_RA_REMOTE_OK\nuid=0\nos=Ubuntu 24.04 LTS\ncaddy=installed\ntunnel=listening\n',
    stderr: '',
  })
  assert.equal(ready.ok, true)
  assert.equal(ready.root, true)
  assert.equal(ready.os, 'Ubuntu 24.04 LTS')
  assert.equal(ready.caddyInstalled, true)
  assert.equal(ready.tunnelListening, true)
  const denied = panelApi.parseRemoteProbe({
    code: 255,
    stdout: '',
    stderr: 'Permission denied (publickey).',
  })
  assert.equal(denied.ok, false)
  assert.equal(denied.errorCode, 'auth')
})

/** 异步检查，用于需要真实子进程或等待应用初始化的用例。 */
async function checkAsync(name, fn) {
  try {
    await fn()
    passed += 1
    console.log(`ok   ${name}`)
  } catch (error) {
    console.error(`FAIL ${name}`)
    console.error(String(error?.stack ?? error))
    process.exitCode = 1
  }
}

await checkAsync('面板 API 自动把入口并入 connection.trustedHosts，状态不泄漏密钥', async () => {
  const stateValue = {
    configured: true,
    tunnelAlive: true,
    autoStart: true,
    autoRestart: false,
    supervisor: { active: false, pid: null, restarts: 0 },
    vpsHost: '203.0.113.10',
    domain: '',
    scheme: 'http',
    publicPort: 80,
  }
  const connectionRow = {
    entry: { options: { id: 'connection' } },
    inherited: { trustedHosts: ['existing.example.com'] },
    override: {},
    entryConfig: {},
  }
  let edits = 0
  const editor = {
    configuration: () => [
      {
        ...connectionRow,
        entry: {
          ...connectionRow.entry,
          options: { ...connectionRow.entry.options, config: connectionRow.entryConfig },
        },
      },
    ],
    async editRow(entry, change) {
      edits += 1
      const next = change(
        { ...connectionRow.inherited, ...connectionRow.entryConfig },
        connectionRow.inherited,
      )
      connectionRow.entryConfig = next
    },
  }
  let route
  panelApi.registerPanelApi(
    {
      get: (name) => (name === 'configEditor' ? editor : undefined),
      effect: (factory) => factory(),
      webServer: {
        register: (value) => {
          route = value
          return () => {}
        },
        getOrigin: () => 'http://127.0.0.1:4321',
      },
      logger: { error() {} },
    },
    {
      describeState: async () => ({ ...stateValue }),
      setup: async () => ({ ok: true }),
      status: async () => ({ configured: true, tunnelAlive: true, remoteListening: true, notes: [] }),
      stop: async () => ({ stopped: true }),
      rotate: async () => ({ ok: true }),
      setAutoStart: async (enabled) => {
        stateValue.autoStart = enabled
        return { enabled }
      },
      setAutoRestart: async (enabled) => {
        stateValue.autoRestart = enabled
        stateValue.supervisor = { active: enabled, pid: enabled ? 4242 : null, restarts: 0 }
        return { enabled, supervisor: stateValue.supervisor, error: '' }
      },
      listSessions: async () => ({
        ok: true,
        audit: {
          ready: true,
          total: 1,
          unknownCount: 1,
          devices: [{ id: '0123456789abcdef', trusted: false }],
        },
      }),
      setDeviceTrust: async (id, trusted) => ({
        ok: true,
        audit: { ready: true, total: 1, unknownCount: trusted ? 0 : 1, devices: [{ id, trusted }] },
      }),
      forgetAuditRecord: async (id, kind) => ({
        ok: true,
        audit: { ready: true, total: 0, devices: [], failures: [], forgotten: { id, kind } },
      }),
      deployAudit: async () => ({ ok: true, auditDeployedAt: '2026-12-27T00:00:00.000Z' }),
    },
  )
  assert.equal(route.auth, 'required')
  const call = async (method, url, body) => {
    let text = ''
    const response = {
      statusCode: 0,
      headers: {},
      headersSent: false,
      setHeader(key, value) {
        this.headers[key] = value
      },
      end(chunk) {
        text += chunk || ''
        this.headersSent = true
      },
    }
    const request = Readable.from(body === undefined ? [] : [Buffer.from(body)])
    request.method = method
    request.url = url
    await route.handler(request, response)
    return { status: response.statusCode, body: JSON.parse(text) }
  }
  const before = await call('GET', '/dsh-remote-access/state')
  assert.equal(before.status, 200)
  assert.equal(before.body.trust.trusted, false)
  for (const forbidden of ['passwordHash', 'gateSecret', 'password', 'cookie']) {
    assert.equal(JSON.stringify(before.body).includes(`"${forbidden}"`), false, `state 泄漏字段 ${forbidden}`)
  }
  const trust = await call('POST', '/dsh-remote-access/trust')
  assert.equal(trust.status, 200)
  assert.equal(trust.body.ok, true)
  assert.equal(edits, 1)
  assert.deepEqual(connectionRow.entryConfig.trustedHosts, ['existing.example.com', '203.0.113.10'])
  const again = await call('POST', '/dsh-remote-access/trust')
  assert.equal(again.body.ok, true)
  assert.equal(edits, 1, '已信任时不应重复写宿主配置')
  const preflight = await call('POST', '/dsh-remote-access/preflight', '{}')
  assert.equal(preflight.status, 200)
  assert.equal(preflight.body.remote.skipped, true)
  assert.equal(preflight.body.local.dsh.port, 4321)
  assert.equal(typeof preflight.body.local.ssh.available, 'boolean')
  assert.ok(Array.isArray(preflight.body.local.keys))
  assert.equal(typeof preflight.body.local.recommendedKeyPath, 'string')
  assert.equal(preflight.body.trust.authority, '')
  const autoOff = await call('POST', '/dsh-remote-access/auto-start', '{"enabled":false}')
  assert.equal(autoOff.status, 200)
  assert.equal(autoOff.body.result.enabled, false)
  assert.equal(autoOff.body.state.autoStart, false)
  const autoBad = await call('POST', '/dsh-remote-access/auto-start', '{"enabled":"no"}')
  assert.equal(autoBad.status, 400)
  const restartOn = await call('POST', '/dsh-remote-access/auto-restart', '{"enabled":true}')
  assert.equal(restartOn.status, 200)
  assert.equal(restartOn.body.ok, true)
  assert.equal(restartOn.body.state.autoRestart, true)
  assert.equal(restartOn.body.state.supervisor.active, true)
  const restartBad = await call('POST', '/dsh-remote-access/auto-restart', '{"enabled":1}')
  assert.equal(restartBad.status, 400)
  const sessions = await call('GET', '/dsh-remote-access/sessions')
  assert.equal(sessions.status, 200)
  assert.equal(sessions.body.audit.devices[0].id, '0123456789abcdef')
  const trustDevice = await call(
    'POST',
    '/dsh-remote-access/sessions/trust',
    '{"id":"0123456789abcdef","trusted":true}',
  )
  assert.equal(trustDevice.status, 200)
  assert.equal(trustDevice.body.audit.unknownCount, 0)
  const trustBad = await call('POST', '/dsh-remote-access/sessions/trust', '{"id":"bad","trusted":true}')
  assert.equal(trustBad.status, 400)
  const deployAudit = await call('POST', '/dsh-remote-access/sessions/setup', '{}')
  assert.equal(deployAudit.status, 200)
  assert.equal(deployAudit.body.ok, true)
  const forget = await call(
    'POST',
    '/dsh-remote-access/sessions/forget',
    '{"id":"0123456789abcdef","kind":"failure"}',
  )
  assert.equal(forget.status, 200)
  assert.equal(forget.body.audit.total, 0)
  const forgetBad = await call('POST', '/dsh-remote-access/sessions/forget', '{"id":"bad","kind":"device"}')
  assert.equal(forgetBad.status, 400)
})

check('Caddy 访问日志聚合登录设备、忽略 401 并保留人工可信标记', () => {
  const now = Date.UTC(2026, 11, 27, 3, 0, 0)
  const entry = (ts, status, ip, ua, uri = '/') =>
    JSON.stringify({
      logger: 'http.log.access',
      msg: 'handled request',
      ts,
      status,
      request: { remote_ip: ip, headers: { 'User-Agent': [ua] }, method: 'GET', uri },
    })
  const androidUa =
    'Mozilla/5.0 (Linux; Android 17; Xiaomi 18 Pro Max) AppleWebKit/537.36 Chrome/152.0 Mobile Safari/537.36'
  const edgeUa =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/152.0 Safari/537.36 Edg/152.0'
  const text = [
    'DRA_LOG_PRESENT',
    entry(now / 1000 - 120, 401, '203.0.113.9', 'Bad-Bot'),
    entry(now / 1000 - 45, 200, '203.0.113.20', edgeUa, '/?x=1'),
    entry(now / 1000 - 20, 200, '203.0.113.30', androidUa, '/api/remote.mux'),
    entry(now / 1000 - 5, 101, '203.0.113.30', androidUa, '/api/remote.mux'),
  ].join('\n')
  const observations = audit.parseCaddyAccessLog(text, now)
  assert.equal(observations.length, 2)
  const phone = observations.find((item) => item.os === 'Android')
  assert.equal(phone.requests, 2)
  assert.equal(phone.browser, 'Chrome')
  assert.equal(phone.lastPath, '/api/remote.mux')
  assert.equal(
    audit.describeClient('Mozilla/5.0 (Linux; HarmonyOS 7.0) HuaweiBrowser/20.0').label,
    '华为浏览器 · HarmonyOS',
  )
  const merged = audit.mergeDeviceObservations({}, observations, now)
  merged.devices[phone.id].trusted = true
  // 传行指纹 FIFO 重读同一窗口：计数不翻倍，trusted 保留。
  const again = audit.mergeDeviceObservations(merged.devices, observations, now + 1000, merged.seenLines)
  assert.equal(again.devices[phone.id].trusted, true)
  assert.equal(again.devices[phone.id].requests, 2)
  const summary = audit.summarizeDevices(again, now + 1000)
  assert.equal(summary.total, 2)
  assert.equal(summary.unknownCount, 1)
  assert.equal(summary.onlineCount, 2)
  const failuresText = Array.from({ length: 6 }, (_, index) =>
    entry(now / 1000 - 120 + index, 401, '203.0.113.9', 'Bad-Bot', '/'),
  ).join('\n')
  const failureObs = audit.parseCaddyAuthFailures(failuresText, now)
  assert.equal(failureObs.length, 1)
  assert.equal(failureObs[0].attempts, 6)
  const failures = audit.mergeFailureObservations({}, failureObs, again.seenLines).failures
  const withFailures = audit.summarizeDevices({ devices: again.devices, failures }, now + 1000)
  assert.equal(withFailures.failedAttempts, 6)
  assert.equal(withFailures.suspiciousFailures, 1)
  assert.equal(withFailures.failures[0].suspicious, true)
  const stale = audit.pruneAuditStore(
    {
      devices: { old: { lastSeen: new Date(now - 91 * 86400000).toISOString() }, ...again.devices },
      failures: {
        old: { lastSeen: new Date(now - 8 * 86400000).toISOString(), attempts: 3 },
        ...failures,
      },
    },
    now + 1000,
  )
  assert.equal(stale.devices.old, undefined)
  assert.equal(stale.failures.old, undefined)
  assert.equal(Object.keys(stale.devices).length, 2)
  assert.equal(Object.keys(stale.failures).length, 1)
})

await checkAsync('缺少 ssh 客户端时子进程错误被接管，不拖垮宿主', async () => {
  const home = await mkdtemp(join(tmpdir(), 'dsh-ra-smoke-'))
  const saved = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, DSH_HOME: process.env.DSH_HOME }
  let dispose
  try {
    process.env.DSH_HOME = home
    process.env.PATH = ''
    process.env.SystemRoot = join(home, 'missing-system-root')
    mod.apply(
      {
        tools: { register: () => () => {} },
        effect: (factory) => {
          dispose = factory()
        },
        logger: { info() {} },
      },
      { vpsHost: '203.0.113.10' },
    )
    // spawn 的 error 是异步事件；这段窗口同时覆盖状态读取和第一次重试调度。
    await new Promise((resolve) => setTimeout(resolve, 300))
  } finally {
    if (typeof dispose === 'function') dispose()
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    await rm(home, { recursive: true, force: true })
  }
})

await checkAsync('轮换必须带新密码，缺密码或太短时明确拒绝', async () => {
  const home = await mkdtemp(join(tmpdir(), 'dsh-ra-smoke-'))
  const savedHome = process.env.DSH_HOME
  const tools = {}
  let dispose
  try {
    process.env.DSH_HOME = home
    mod.apply(
      {
        tools: {
          register: (definition) => {
            tools[definition.name] = definition
            return () => {}
          },
        },
        effect: (factory) => {
          dispose = factory()
        },
        logger: { info() {} },
      },
      {},
    )
    const missing = await tools.remote_access_rotate.execute({})
    assert.equal(missing.ok, false)
    assert.match(missing.error, /新 password/u)
    const short = await tools.remote_access_rotate.execute({ password: '1234567' })
    assert.equal(short.ok, false)
    assert.match(short.error, /新 password/u)
  } finally {
    if (typeof dispose === 'function') dispose()
    if (savedHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = savedHome
    await rm(home, { recursive: true, force: true })
  }
})

console.log(`\n${passed} 条通过`)
