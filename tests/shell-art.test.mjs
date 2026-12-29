import test from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)

function read(rel) {
  return readFileSync(new URL(rel, root))
}

test('三款生图真机机壳是带 alpha 的透明 WebP，且逐字节内嵌进客户端', () => {
  const client = read('lib/client/index.js').toString('utf8')
  const cases = [
    ['shell-iphone.webp', 1210],
    ['shell-xiaomi.webp', 1219],
    ['shell-mate.webp', 1260],
  ]
  for (const [name, height] of cases) {
    const bytes = read(`assets/${name}`)
    assert.equal(bytes.subarray(0, 4).toString('ascii'), 'RIFF')
    assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WEBP')
    assert.equal(bytes.subarray(12, 16).toString('ascii'), 'VP8X')
    assert.ok(bytes.readUInt8(20) & 0x10, `${name} 必须带 alpha 透明通道`)
    assert.equal(bytes.readUIntLE(24, 3) + 1, 600, `${name} 机壳宽 600`)
    assert.equal(bytes.readUIntLE(27, 3) + 1, height, `${name} 机壳高`)
    assert.ok(client.includes(bytes.toString('base64')), `${name} 的字节必须内嵌客户端`)
    assert.ok(client.includes(`'data:image/webp;base64,${bytes.toString('base64')}'`))
  }
})

test('三机机壳采用生图叠层并保留真实逻辑视口', () => {
  const client = read('lib/client/index.js').toString('utf8')
  assert.ok(client.includes('const SHELL_ART = {'))
  assert.ok(client.includes('.dra-phone-shell{position:absolute;inset:0;'))
  assert.ok(client.includes('.dra-phone-frame.has-shell{background:none;'))
  assert.ok(
    client.includes(
      '.dra-phone-bezel{position:absolute;z-index:3;pointer-events:none;border:3px solid #05070b;',
    ),
  )
  assert.ok(client.includes("className: 'dra-phone-bezel'"))
  // 生图内屏几何：外框/视口仍按设备逻辑尺寸，屏幕偏移来自机壳量取。
  assert.ok(
    client.includes("shell: { image: 'iphone', outerW: 468, outerH: 975, screenLeft: 14, screenTop: 11 }"),
  )
  assert.ok(
    client.includes("shell: { image: 'xiaomi', outerW: 456, outerH: 966, screenLeft: 8, screenTop: 9 }"),
  )
  assert.ok(
    client.includes("shell: { image: 'mate', outerW: 454, outerH: 963, screenLeft: 5, screenTop: 9 }"),
  )
  // 现有真实逻辑视口不被机壳改掉（iPhone iframe 仍 440×956）。
  assert.ok(client.includes('w: 440,\n        h: 956,'))
  assert.ok(client.includes('w: 436,\n        h: 947,'))
  assert.ok(client.includes('w: 438,\n        h: 945,'))
  assert.ok(client.includes("className: 'dra-phone-shell'"))
  assert.ok(client.includes('src: shellImage'))
})

test('三款机壳素材进入发布包清单', () => {
  const pkg = JSON.parse(read('package.json').toString('utf8'))
  for (const name of ['shell-iphone.webp', 'shell-xiaomi.webp', 'shell-mate.webp']) {
    assert.ok(pkg.files.includes(`assets/${name}`), `${name} 应在 files 清单`)
  }
})
