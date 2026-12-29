import test from 'node:test'
import { strict as assert } from 'node:assert'
import { existsSync, readFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const read = (rel) => readFileSync(new URL(rel, root), 'utf8')
const client = read('lib/client/index.js')
const deviceChunk = (id) => client.split("id: '").find((part) => part.startsWith(id)) || ''

test('三机几何回到纯 CSS 窄边：rim 11/9/10、外圆角 68/48/54、逻辑视口不变', () => {
  assert.ok(client.includes('const PHONE_STAGE_W = Math.ceil(Math.max(...DEVICES.map'))
  assert.ok(client.includes('const PHONE_STAGE_H = Math.ceil(Math.max(...DEVICES.map'))
  assert.ok(client.includes('const innerRadius = device.outer - device.rim'))
  assert.ok(!client.includes('device.pad'))
  assert.ok(!client.includes('device.inner'))
  // iPhone 18 Pro Max：深空黑、11px 金属+黑玻璃总边、96×28 灵动岛。
  assert.match(
    deviceChunk('iphone18promax'),
    /w: 440,\s*h: 956,\s*scale: 0\.52,\s*rim: 11,\s*outer: 68,\s*cutout: 'island',\s*cutoutW: 96,\s*cutoutH: 28,\s*cutoutTop: 9,\s*cutoutR: 14,/u,
  )
  // 小米 18 Pro Max：Cosmic Blue 微曲铝框、9px 窄边、12px 居中挖孔。
  assert.match(
    deviceChunk('xiaomi18promax'),
    /w: 436,\s*h: 947,\s*scale: 0\.52,\s*rim: 9,\s*outer: 48,\s*cutout: 'punch',\s*cutoutW: 12,\s*cutoutH: 12,\s*cutoutTop: 10,/u,
  )
  // Mate 90 Pro Max：玫瑰金/墨棕、10px 边、13px 居中挖孔。
  assert.match(
    deviceChunk('mate90promax'),
    /w: 438,\s*h: 945,\s*scale: 0\.52,\s*rim: 10,\s*outer: 54,\s*cutout: 'punch',\s*cutoutW: 13,\s*cutoutH: 13,\s*cutoutTop: 10,/u,
  )
  for (const id of ['iphone18promax', 'xiaomi18promax', 'mate90promax']) {
    assert.ok(deviceChunk(id).includes('keys: ['), `${id} 应有外凸侧键数据`)
    assert.ok(deviceChunk(id).includes("side: 'left'"), `${id} 应有左侧按键`)
    assert.ok(deviceChunk(id).includes("side: 'right'"), `${id} 应有右侧按键`)
  }
})

test('机壳结构为金属框 + screen 外黑玻璃圈 + 屏内镜头/玻璃，无生图与黑边遮罩', () => {
  for (const forbidden of [
    'SHELL_ART',
    'dra-phone-shell',
    'dra-phone-bezel',
    'has-shell',
    'shell:',
    'dra-pv-battnum',
    '#f472b6',
  ]) {
    assert.ok(!client.includes(forbidden), `不应残留 ${forbidden}`)
  }
  // 黑玻璃圈由 screen 的 box-shadow 画在 padding 内，不是压内容的 overlay。
  assert.ok(client.includes('box-shadow:0 0 0 var(--glass-ring) #06070a'))
  assert.ok(client.includes('.dra-phone-frame.os-ios .dra-phone-screen{--glass-ring:5px}'))
  assert.ok(client.includes('.dra-phone-frame.os-android .dra-phone-screen{--glass-ring:4px}'))
  assert.ok(client.includes('.dra-phone-frame.os-harmony .dra-phone-screen{--glass-ring:5px}'))
  // 挖孔/灵动岛与玻璃都在 PhonePreview 的 screen 之内，按 screen 坐标定位。
  const phoneStart = client.indexOf('function PhonePreview(')
  const jsxScreen = client.indexOf("className: 'dra-phone-screen'", phoneStart)
  const cutoutPos = client.indexOf("className: 'dra-phone-cutout'", jsxScreen)
  const glassPos = client.indexOf("className: 'dra-phone-glass'", cutoutPos)
  assert.ok(jsxScreen > 0 && cutoutPos > jsxScreen && glassPos > cutoutPos, 'cutout/glass 必须在 screen 内')
  assert.ok(client.includes('...device.keys.map((key, index) =>'))
  assert.ok(client.includes("className: cx('dra-phone-key', key.side === 'left' ? 'is-left' : 'is-right')"))
  assert.ok(client.includes('style: { borderRadius: innerRadius }'))
  assert.ok(!client.includes('.dra-phone-cutout.notch'))
  assert.ok(!client.includes('.dra-pv-status.notch'))
})
test('玻璃只留顶部淡高光，iOS 状态栏顺序为信号条→Wi‑Fi→电池，手势条单处定义', () => {
  const g = client.indexOf('.dra-phone-glass{')
  const glassRule = client.slice(g, client.indexOf('}', g))
  assert.ok(!glassRule.includes('115deg'), '不再铺斜向反光')
  assert.ok(glassRule.includes('linear-gradient(180deg'), '只保留顶部淡高光')
  assert.ok(glassRule.includes('pointer-events:none'))
  // iOS 先画信号条，再画 Wi‑Fi，再画电池；其他系统 5G→信号条→电池。
  const barStart = client.indexOf("className: 'dra-pv-signal'")
  const batteryAt = client.indexOf("cx('dra-pv-battery'", barStart)
  const signalBlock = client.slice(barStart, batteryAt + 80)
  const wifiAt = signalBlock.indexOf("name: 'wifi'")
  const networkAt = signalBlock.indexOf("'dra-pv-network'")
  assert.ok(wifiAt > 0)
  assert.ok(signalBlock.indexOf("'dra-pv-bars'") < wifiAt, 'iOS 信号条应排在 Wi‑Fi 前')
  assert.ok(signalBlock.includes("cx('dra-pv-battery', `os-${device.os}`)"))
  assert.ok(!signalBlock.includes('dra-pv-battnum'))
  assert.ok(networkAt < 0 || signalBlock.indexOf('5G') > wifiAt, '5G 只给非 iOS')
  const iosHomebarCount = (client.match(/\.dra-phone-frame\.os-ios \.dra-pv-homebar\{/gu) || []).length
  assert.equal(iosHomebarCount, 1, '手势条不应被后置旧规则覆盖')
})

test('生图素材与生图壳测试/文档引用已从工作区清理', () => {
  for (const name of ['shell-iphone.webp', 'shell-xiaomi.webp', 'shell-mate.webp']) {
    assert.equal(existsSync(new URL(`assets/${name}`, root)), false, `${name} 应已移除`)
    assert.ok(!read('package.json').includes(name), `${name} 不应在发布清单`)
  }
  assert.equal(existsSync(new URL('tests/shell-art.test.mjs', root)), false)
  assert.ok(!read('README.md').includes('生图机壳'))
  assert.ok(!read('docs/GUIDE.md').includes('生图机壳'))
  assert.ok(!read('docs/ARCHITECTURE.md').includes('SHELL_ART'))
  assert.ok(!read('assets/ATTRIBUTION.md').includes('shell-iphone.webp'))
})
