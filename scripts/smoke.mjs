/**
 * 冒烟测试：不碰网络、不碰 DSH，只验证纯函数与模块可加载。
 *
 * 覆盖三件容易静默失效的事：
 *  1. 模块能加载（零外部依赖）
 *  2. apply() 能注册工具（模拟 cordis ctx）
 *  3. Caddyfile 生成结果里保留了三条不能丢的指令
 */

import { strict as assert } from 'node:assert'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const mod = await import('../lib/index.js')
const config = await import('../lib/config.js')
const cookie = await import('../lib/cookie-sign.js')
const caddy = await import('../lib/caddy.js')
const state = await import('../lib/state.js')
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
  assert.equal(mod.name, 'dsh-remote-access')
})

check('包清单声明 DSH bundle，且与插件入口名一致', () => {
  assert.equal(pkg.name, mod.name)
  assert.equal(typeof pkg.version, 'string')
  assert.ok(pkg.dsh?.bundle?.patch, '缺少 dsh.bundle.patch')
  const patch = readFileSync(join(root, pkg.dsh.bundle.patch), 'utf8')
  assert.match(patch, new RegExp(`^\\s*name:\\s*['"]?${pkg.name}['"]?\\s*$`, 'mu'))
  assert.equal(pkg.exports?.['./package.json'], './package.json')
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
  assert.ok(provision.includes('dsh-remote-access-validate.log'))
})

check('自动生成的密码足够长且只用易辨认字符', () => {
  const a = state.generatePassword()
  const b = state.generatePassword()
  assert.equal(a.length, 16)
  assert.match(a, /^[A-HJ-NP-Za-km-z2-9]+$/)
  assert.notEqual(a, b)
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
