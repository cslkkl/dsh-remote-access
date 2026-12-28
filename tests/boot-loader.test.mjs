import test from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  BOOT_LOADER_HTML,
  BOOT_LOADER_ID,
  BOOT_LOADER_STYLE,
  bootLoaderInjections,
} from '../lib/boot-loader.js'
import { BOOT_MASCOT_DATA_URI } from '../lib/boot-mascot.js'

test('启动加载页是自包含的结构化 index 注入行', () => {
  const rows = bootLoaderInjections()
  assert.equal(rows.length, 2)
  assert.equal(rows[0].kind, 'style')
  assert.equal(rows[1].kind, 'html')
  assert.equal(rows[1].placement, 'body')
  assert.ok(rows[0].text.includes(`#${BOOT_LOADER_ID}`))
  assert.ok(rows[1].html.includes(`id="${BOOT_LOADER_ID}"`))
  assert.ok(!BOOT_LOADER_STYLE.includes('url('))
  const withoutXmlns = BOOT_LOADER_HTML.replaceAll('http://www.w3.org/2000/svg', '')
  assert.ok(!withoutXmlns.includes('http://'))
  assert.ok(!withoutXmlns.includes('https://'))
})

test('小肥鱼加载页带生图吉祥物、品牌元素、暗色与减弱动效适配', () => {
  assert.ok(BOOT_LOADER_HTML.includes('dshsb-mascot'))
  assert.ok(BOOT_LOADER_HTML.includes('data:image/webp;base64,'))
  assert.ok(BOOT_LOADER_HTML.includes('小肥鱼正在整理你的工作台'))
  assert.ok(!BOOT_LOADER_HTML.includes('鲸鱼娘'))
  assert.ok(BOOT_LOADER_HTML.includes('正在游向你'))
  assert.ok(BOOT_LOADER_HTML.includes('DeepSeek Harness · Remote Station'))
  assert.ok(BOOT_LOADER_HTML.includes('dshsb-tail'))
  assert.ok(BOOT_LOADER_HTML.includes('dshsb-track'))
  assert.ok(BOOT_LOADER_STYLE.includes('prefers-color-scheme:dark'))
  assert.ok(BOOT_LOADER_STYLE.includes('prefers-reduced-motion:reduce'))
  // 减弱动效只停装饰动效；加载条扫光是功能性反馈，必须继续动（放缓为 linear 2.4s）
  const reduced = BOOT_LOADER_STYLE.slice(BOOT_LOADER_STYLE.indexOf('prefers-reduced-motion:reduce'))
  assert.ok(!reduced.includes('.dshsb-track i{animation:none'))
  assert.ok(
    reduced.includes(
      '#dsh-station-boot .dshsb-track i{animation-duration:2.4s;animation-timing-function:linear}',
    ),
  )
  assert.ok(BOOT_LOADER_STYLE.includes('env(safe-area-inset-bottom)'))
  assert.ok(BOOT_LOADER_STYLE.includes('aspect-ratio:1'))
})

test('加载页只在顶层窄屏显示，真实控件稳定渲染后才淡出；慢网提示不假装进度百分比', () => {
  assert.ok(BOOT_LOADER_HTML.includes('max-width:860px'))
  assert.ok(BOOT_LOADER_HTML.includes('w.top!==w.self'))
  assert.ok(BOOT_LOADER_HTML.includes("d.getElementById('root')"))
  assert.ok(BOOT_LOADER_HTML.includes('root.childElementCount===0'))
  assert.ok(BOOT_LOADER_HTML.includes('root.querySelector('))
  assert.ok(BOOT_LOADER_HTML.includes('[contenteditable="true"]'))
  assert.ok(BOOT_LOADER_HTML.includes('[role="dialog"]'))
  assert.ok(BOOT_LOADER_HTML.includes('readySince=Date.now()'))
  assert.ok(BOOT_LOADER_HTML.includes('Date.now()-readySince<360'))
  assert.ok(BOOT_LOADER_HTML.includes('is-leaving'))
  assert.ok(BOOT_LOADER_HTML.includes('is-slow'))
  assert.ok(!/width:\s*\d+%/i.test(BOOT_LOADER_HTML))
})

test('反向隧道启用 SSH 压缩，VPS 出口优先 zstd 并保留 gzip 回退', () => {
  const ssh = readFileSync(new URL('../lib/ssh.js', import.meta.url), 'utf8')
  const caddy = readFileSync(new URL('../lib/caddy.js', import.meta.url), 'utf8')
  assert.match(ssh, /'-N',\s*\n\s*\/\/[^\n]*\n\s*'-C'/u)
  assert.equal((caddy.match(/encode zstd gzip/gu) || []).length, 2)
  assert.ok(!/encode gzip\b/u.test(caddy))
})

test('加载页小肥鱼是 8 帧挥手动画，与 assets 动图源文件逐字节一致', () => {
  assert.ok(BOOT_MASCOT_DATA_URI.startsWith('data:image/webp;base64,'))
  const bytes = Buffer.from(BOOT_MASCOT_DATA_URI.slice('data:image/webp;base64,'.length), 'base64')
  const asset = readFileSync(fileURLToPath(new URL('../assets/xiaofeiyu-anim.webp', import.meta.url)))
  assert.deepEqual(bytes, asset)
  assert.equal(bytes.subarray(12, 16).toString('ascii'), 'VP8X')
  assert.ok(bytes.readUInt8(20) & 2, 'VP8X flags 必须带 animation bit')
  assert.equal(bytes.readUIntLE(24, 3) + 1, 224, '画布宽 224（编码存值-1）')
  assert.equal(bytes.readUIntLE(27, 3) + 1, 224, '画布高 224（编码存值-1）')
  assert.ok(bytes.includes(Buffer.from('ANIM', 'ascii')))
  assert.equal(bytes.includes(Buffer.from('ANMF', 'ascii')), true)
  assert.equal((bytes.toString('latin1').match(/ANMF/gu) || []).length, 8, '8 帧 ANMF')
})
