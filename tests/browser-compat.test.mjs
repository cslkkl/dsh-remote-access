/**
 * 旧手机内核（如部分华为 ArkWeb）的 DSH 文件 / PDF 预览兼容回归。
 *
 * 在全新的 Node VM 上下文加载完整 lib/client/index.js：删掉 PDF 预览用到的新标准
 * API、模拟 dsh-resource: 的 hostname 为空，然后验证补齐语义、Worker 源码前置、
 * 原生实现不被覆盖与重复加载幂等。不连接真实 DSH、VPS 或浏览器。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const clientSource = readFileSync(new URL('lib/client/index.js', root), 'utf8')

const API_EXPRESSIONS = [
  'Map.prototype.getOrInsert',
  'Map.prototype.getOrInsertComputed',
  'WeakMap.prototype.getOrInsert',
  'WeakMap.prototype.getOrInsertComputed',
  'Math.sumPrecise',
  'RegExp.escape',
  'Promise.try',
  'Promise.withResolvers',
  'Array.prototype.toReversed',
  'AbortSignal.any',
  'Uint8Array.fromBase64',
  'Uint8Array.fromHex',
  'Uint8Array.prototype.toBase64',
  'Uint8Array.prototype.toHex',
  'Uint8Array.prototype.setFromBase64',
  'Uint8Array.prototype.setFromHex',
]

function createEnv({ legacyUrl = true, modernApis = false } = {}) {
  const state = {
    blobs: {},
    workerCalls: [],
    xhrCalls: [],
    revoked: [],
    failReads: [],
    timers: [],
    cleared: [],
    registrations: [],
    nextId: 1000,
  }
  const sandbox = {
    console,
    __state: state,
    __HostURL: URL,
    __HostAC: AbortController,
    __HostAS: AbortSignal,
  }
  const ctx = vm.createContext(sandbox)
  vm.runInContext(
    [
      'globalThis.window = globalThis;',
      'globalThis.self = globalThis;',
      'globalThis.__ModuleLoader__ = { load: function (reg) { __state.registrations.push({ id: reg.id, hasFactory: typeof reg.factory === "function" }); globalThis.__registration = reg; } };',
      'globalThis.setTimeout = function (fn, ms) { __state.timers.push({ fn: fn, ms: ms }); return __state.timers.length; };',
      'globalThis.clearTimeout = function (id) { __state.cleared.push(id); };',
      'function Blob(parts, options) { this.parts = parts || []; this.type = (options && options.type) || ""; }',
      'function Worker(url, options) { this.url = url; this.options = options; __state.workerCalls.push({ url: url, options: options ? { type: options.type, name: options.name } : options }); }',
      'function XMLHttpRequest() { this.status = 0; this.responseText = ""; }',
      'XMLHttpRequest.prototype.open = function (method, url, async) { this._url = url; this._async = async; __state.xhrCalls.push({ method: method, url: url, async: async }); };',
      'XMLHttpRequest.prototype.send = function () { var entry = __state.blobs[this._url]; if (!entry || __state.failReads.indexOf(this._url) !== -1) { this.status = 500; this.responseText = ""; return; } this.status = 200; this.responseText = entry.join(""); };',
      'function URL(input, base) { this._u = new __HostURL(input, base); }',
      'Object.defineProperties(URL.prototype, {',
      '  href: { get: function () { return this._u.href; }, enumerable: true, configurable: true },',
      '  protocol: { get: function () { return this._u.protocol; }, enumerable: true, configurable: true },',
      '  hostname: { get: function () { var h = this._u.hostname; return ' +
        (legacyUrl ? 'this._u.protocol === "dsh-resource:" ? "" : h;' : 'h;') +
        ' }, set: function (v) { this._u.hostname = v; }, enumerable: true, configurable: true },',
      '  host: { get: function () { return this._u.host; }, enumerable: true, configurable: true },',
      '  pathname: { get: function () { return this._u.pathname; }, enumerable: true, configurable: true },',
      '  search: { get: function () { return this._u.search; }, enumerable: true, configurable: true },',
      '  hash: { get: function () { return this._u.hash; }, enumerable: true, configurable: true },',
      '  toString: { value: function () { return this._u.href; }, writable: true, configurable: true }',
      '});',
      'Object.defineProperties(URL, {',
      '  createObjectURL: { value: function (blob) { var url = "blob:fake/" + (++__state.nextId); __state.blobs[url] = (blob.parts || []).slice(); return url; }, writable: true, configurable: true },',
      '  revokeObjectURL: { value: function (url) { __state.revoked.push(url); }, writable: true, configurable: true }',
      '});',
      'window.URL = URL; window.Blob = Blob; window.Worker = Worker; window.XMLHttpRequest = XMLHttpRequest;',
      'window.AbortController = __HostAC;',
      'function FakeAbortSignal() {}',
      'FakeAbortSignal.prototype = __HostAS.prototype;',
      'window.AbortSignal = FakeAbortSignal;',
    ].join('\n'),
    ctx,
  )
  if (modernApis) {
    vm.runInContext(
      `(function () {
        var s = function sentinel() {};
        globalThis.__sentinel = s;
        Map.prototype.getOrInsert = s; Map.prototype.getOrInsertComputed = s;
        WeakMap.prototype.getOrInsert = s; WeakMap.prototype.getOrInsertComputed = s;
        Math.sumPrecise = s; RegExp.escape = s; Promise.try = s; Promise.withResolvers = s;
        Array.prototype.toReversed = s; AbortSignal.any = s;
        Uint8Array.fromBase64 = s; Uint8Array.fromHex = s;
        Uint8Array.prototype.toBase64 = s; Uint8Array.prototype.toHex = s;
        Uint8Array.prototype.setFromBase64 = s; Uint8Array.prototype.setFromHex = s;
      })();`,
      ctx,
    )
  } else {
    vm.runInContext(
      'delete RegExp.escape; delete Promise.try; delete Promise.withResolvers; delete Array.prototype.toReversed;',
      ctx,
    )
  }
  return { ctx, state }
}

function loadClient(ctx) {
  vm.runInContext(clientSource, ctx, { filename: 'lib/client/index.js' })
}

const run = (ctx, code) => vm.runInContext(code, ctx)

test('兼容层位于 Client 最顶部，紧跟模块注册之后；不是生图或现有 UI 逻辑', () => {
  const compatAt = clientSource.indexOf('__dshRemoteStationCompat__')
  const headerAt = clientSource.indexOf('旧手机内核')
  const registerAt = clientSource.indexOf('window.__ModuleLoader__.load({')
  assert.ok(headerAt > 0, '缺少兼容层顶部说明')
  assert.ok(compatAt > headerAt)
  assert.ok(registerAt > compatAt, '兼容 IIFE 必须在 __ModuleLoader__.load 之前执行')
  assert.equal(
    clientSource.indexOf('window.__ModuleLoader__.load({', registerAt + 1),
    -1,
    '只应有一次模块注册',
  )
  assert.ok(clientSource.includes("url.indexOf('blob:') === 0"))
  assert.ok(clientSource.includes("options.type === 'module'"))
  assert.ok(clientSource.includes('installDshLegacyApis.toString()'))
  assert.ok(clientSource.includes('if (apiCount > 0) installDshModuleWorkerCompat(g)'))
})

test('旧内核：在模块注册前补齐 16 个缺失 API，并把补丁保留在已加载的 guard 中', () => {
  const { ctx, state } = createEnv()
  assert.equal(run(ctx, 'typeof Map.prototype.getOrInsertComputed'), 'undefined')
  assert.equal(run(ctx, 'typeof RegExp.escape'), 'undefined')
  assert.equal(run(ctx, "new URL('dsh-resource://file/session/a.md').hostname"), '')
  loadClient(ctx)
  for (const expr of API_EXPRESSIONS) {
    assert.equal(run(ctx, `typeof ${expr}`), 'function', expr)
  }
  assert.equal(run(ctx, 'window.__dshRemoteStationCompat__.installed'), 16)
  assert.equal(state.registrations.length, 1)
  assert.equal(state.registrations[0].id, 'dsh-remote-station')
  assert.equal(state.registrations[0].hasFactory, true)
  // 模块注册仍由原来的 loader 完成，兼容层不改 factory / apply。
  assert.equal(run(ctx, 'typeof __registration.factory'), 'function')
  assert.equal(run(ctx, 'typeof __registration.inject'), 'undefined')
})

test('Map/WeakMap upsert、Promise.try/withResolvers、toReversed 与 AbortSignal.any 语义', async () => {
  const { ctx } = createEnv()
  loadClient(ctx)

  assert.equal(
    run(
      ctx,
      `(function () {
        var m = new Map(); var calls = 0;
        var a = m.getOrInsert('x', 1); var b = m.getOrInsert('x', 2);
        var c = m.getOrInsertComputed('y', function (k) { calls++; return k + '!'; });
        var d = m.getOrInsertComputed('y', function () { calls += 10; return 'bad'; });
        var threw = false; try { m.getOrInsertComputed('z', 42); } catch (e) { threw = e instanceof TypeError; }
        var cbErr = false; try { m.getOrInsertComputed('z', function () { throw new Error('boom'); }); } catch (e) { cbErr = true; }
        return [a, b, c, d, calls, threw, cbErr, m.has('z')].join(',');
      })()`,
    ),
    '1,1,y!,y!,1,true,true,false',
  )
  assert.equal(
    run(
      ctx,
      `(function () {
        var k = {}; var wm = new WeakMap();
        var v = wm.getOrInsertComputed(k, function (key) { return key === k ? 'ok' : 'bad'; });
        return wm.getOrInsert(k, 'other') === 'ok' && v === 'ok';
      })()`,
    ),
    true,
  )

  const promiseResult = await run(
    ctx,
    `(async function () {
      var sync = false;
      var a = await Promise.try(function (x, y) { sync = true; return x + y; }, 2, 3);
      var caught = null;
      try { await Promise.try(function () { throw new Error('try-fail'); }); } catch (e) { caught = e.message; }
      var badReturnedPromise = false;
      var badType = false;
      try {
        var badPromise = Promise.try(123);
        badReturnedPromise = badPromise && typeof badPromise.then === 'function';
        await badPromise;
      } catch (e) { badType = e instanceof TypeError; }
      var w = Promise.withResolvers();
      w.resolve('resolved');
      var b = await w.promise;
      return JSON.stringify([a, caught, badReturnedPromise, badType, b, sync]);
    })()`,
  )
  assert.equal(promiseResult, JSON.stringify([5, 'try-fail', true, true, 'resolved', true]))

  assert.equal(
    run(
      ctx,
      `(function () {
        var a = [1,2,3]; var b = a.toReversed();
        return b.join(',') + '|' + a.join(',') + '|' + (b !== a);
      })()`,
    ),
    '3,2,1|1,2,3|true',
  )

  const abort = JSON.parse(
    await run(
      ctx,
      `(async function () {
        var c1 = new AbortController(); var c2 = new AbortController();
        var any = AbortSignal.any([c1.signal, c2.signal]);
        var first = any.aborted;
        c2.abort('why');
        await Promise.resolve();
        var c3 = new AbortController(); c3.abort('already');
        var pre = AbortSignal.any([c3.signal]);
        var empty = AbortSignal.any([]);
        var bad = false; try { AbortSignal.any([{}]); } catch (e) { bad = e instanceof TypeError; }
        var duckBad = false;
        try {
          AbortSignal.any([{ aborted: false, reason: undefined, addEventListener: function () {}, removeEventListener: function () {} }]);
        } catch (e) { duckBad = e instanceof TypeError; }
        return JSON.stringify({ first: first, aborted: any.aborted, reason: any.reason, pre: pre.aborted, preReason: pre.reason, emptyAborted: empty.aborted, bad: bad, duckBad: duckBad });
      })()`,
    ),
  )
  assert.equal(abort.first, false)
  assert.equal(abort.aborted, true)
  assert.equal(abort.reason, 'why')
  assert.equal(abort.pre, true)
  assert.equal(abort.preReason, 'already')
  assert.equal(abort.emptyAborted, false)
  assert.equal(abort.bad, true)
  assert.equal(abort.duckBad, true)
})

test('Math.sumPrecise 溢出抵消、NaN/Infinity 与 ±0 对齐 Chromium 语义', () => {
  const { ctx } = createEnv()
  loadClient(ctx)
  assert.equal(run(ctx, 'Math.sumPrecise([0.1, 0.2])'), 0.30000000000000004)
  assert.equal(run(ctx, 'Math.sumPrecise([1e20, 1, -1e20])'), 1)
  assert.equal(run(ctx, 'Math.sumPrecise([1, 1e100, 1, -1e100])'), 2)
  assert.equal(run(ctx, 'Math.sumPrecise([1e308, 1e308, -1e308])'), 1e308)
  assert.equal(run(ctx, 'Math.sumPrecise([1e308, 1e308, -1e308, 1])'), 1e308)
  assert.equal(run(ctx, 'Math.sumPrecise([1e308, 1e308, 1e308, -1e308, -1e308])'), 1e308)
  assert.equal(
    run(ctx, 'Math.sumPrecise([Number.MAX_VALUE, Number.MAX_VALUE, -Number.MAX_VALUE])'),
    Number.MAX_VALUE,
  )
  assert.equal(run(ctx, 'Math.sumPrecise([1e308, -1e308, 1e-308])'), 1e-308)
  assert.equal(run(ctx, 'Math.sumPrecise([1e308, 1e308])'), Infinity)
  assert.ok(Number.isNaN(run(ctx, 'Math.sumPrecise([NaN, 1])')))
  assert.ok(Number.isNaN(run(ctx, 'Math.sumPrecise([Infinity, -Infinity])')))
  assert.equal(run(ctx, 'Math.sumPrecise([Infinity, 1])'), Infinity)
  assert.ok(Object.is(run(ctx, 'Math.sumPrecise([])'), -0))
  assert.ok(Object.is(run(ctx, 'Math.sumPrecise([-0])'), -0))
  assert.ok(Object.is(run(ctx, 'Math.sumPrecise([-0, -0])'), -0))
  assert.ok(Object.is(run(ctx, 'Math.sumPrecise([0])'), 0))
  assert.ok(Object.is(run(ctx, 'Math.sumPrecise([-0, 0])'), 0))
  assert.ok(Object.is(run(ctx, 'Math.sumPrecise([1, -1])'), 0))
  assert.equal(
    run(
      ctx,
      `(function () {
        var threw = false;
        try { Math.sumPrecise(['1']); } catch (e) { threw = e instanceof TypeError; }
        var iter = {}; iter[Symbol.iterator] = function () { return { i: 0, next: function () { return this.i < 2 ? { value: [1, 2][this.i++], done: false } : { done: true }; } }; };
        return threw + ':' + Math.sumPrecise(iter);
      })()`,
    ),
    'true:3',
  )
})

test('RegExp.escape 与 Node 原生逐字符差分（含孤立代理项与 Unicode 空白）', () => {
  const { ctx } = createEnv()
  loadClient(ctx)
  const samples = []
  for (let cp = 0; cp < 128; cp += 1) samples.push(String.fromCharCode(cp))
  for (let cp = 32; cp < 127; cp += 1) samples.push('a' + String.fromCharCode(cp) + 'b')
  for (const s of [
    'ab',
    'abc',
    'A1',
    '1a',
    'a_',
    '_a',
    'a-',
    'foo_bar',
    'foo-bar',
    'a b',
    'a\tb',
    'a\nb',
    'a\u2028b',
    'a\u2029b',
    '😀',
    '😀a',
    'a😀',
    'é',
    '中',
    ' a',
    '  a',
    'a ',
    'The Quick Brown Fox',
    'foo.bar',
    'a/b',
    '[a-z]+?',
    '^$.*+?()[]{}|\\',
    '\u00a0',
    '\u2003',
    '\ufeff',
    '\ud800',
    '\udc00',
    'a\ud800b',
    '\ud800\ud800',
    '\udc00\ud800',
    '\ud83d\ude00',
    '\u202f',
    '\u205f',
    '\u1680',
    '\u3000',
    '\u200b',
    '',
  ]) {
    samples.push(s)
  }
  if (typeof RegExp.escape === 'function') {
    for (const s of samples) {
      const vmOut = run(ctx, 'RegExp.escape(' + JSON.stringify(s) + ')')
      assert.equal(vmOut, RegExp.escape(s), 'RegExp.escape mismatch for ' + JSON.stringify(s))
    }
  } else {
    // 兜底：Node 版本缺少原生实现时仍校验关键向量。
    assert.equal(run(ctx, "RegExp.escape('The Quick Brown Fox')"), '\\x54he\\x20Quick\\x20Brown\\x20Fox')
    assert.equal(run(ctx, "RegExp.escape('a/b')"), '\\x61\\/b')
    assert.equal(run(ctx, "RegExp.escape('\\ud800')"), '\\ud800')
  }
  assert.equal(
    run(
      ctx,
      `(function () {
        var threw = false;
        try { RegExp.escape(1); } catch (e) { threw = e instanceof TypeError; }
        return threw;
      })()`,
    ),
    true,
  )
})

test('dsh-resource hostname 仅在为空时回填；https / 自定义 / 无主机的 URL 保持原样', () => {
  const { ctx } = createEnv()
  loadClient(ctx)
  const result = JSON.parse(
    run(
      ctx,
      `(function () {
        var r = new URL('dsh-resource://FILE/session/a%20b.md?x=1#f');
        var h = new URL('https://Example.com:8443/a?b=1#c');
        var c = new URL('custom://host:123/a');
        var m = new URL('mailto:user@example.com');
        var p = new URL('dsh-resource://user@Agent.Example:99/p');
        return JSON.stringify({ host: r.hostname, href: r.href, path: r.pathname, httpsHost: h.hostname, customHost: c.hostname, mailtoHost: m.hostname, userinfoHost: p.hostname, proto: r.protocol });
      })()`,
    ),
  )
  assert.equal(result.host, 'file')
  assert.equal(result.path, '/session/a%20b.md')
  assert.equal(result.href, 'dsh-resource://FILE/session/a%20b.md?x=1#f')
  assert.equal(result.httpsHost, 'example.com')
  assert.equal(result.customHost, 'host')
  assert.equal(result.mailtoHost, '')
  assert.equal(result.userinfoHost, 'agent.example')
  assert.equal(result.proto, 'dsh-resource:')
})

test('Uint8Array base64/hex 编解码：静态、原型、options 与 set 写入语义', () => {
  const { ctx } = createEnv()
  loadClient(ctx)
  const codecs = JSON.parse(
    run(
      ctx,
      `(function () {
        var out = {};
        out.b64 = Array.from(Uint8Array.fromBase64('AQU=')).join(',');
        out.b64nopad = Array.from(Uint8Array.fromBase64('AQU')).join(',');
        out.b64url = Array.from(Uint8Array.fromBase64('-_8=', { alphabet: 'base64url' })).join(',');
        out.b64ws = Array.from(Uint8Array.fromBase64(' A Q U = ')).join(',');
        out.hex = Array.from(Uint8Array.fromHex('00ff10')).join(',');
        out.toB64 = new Uint8Array([1,2,3]).toBase64();
        out.toB64url = new Uint8Array([251,255]).toBase64({ alphabet: 'base64url' });
        out.toB64omit = new Uint8Array([1]).toBase64({ omitPadding: true });
        out.toHex = new Uint8Array([0,255,16]).toHex();
        out.roundtrip = Uint8Array.fromBase64(new Uint8Array([0,1,2,250,255]).toBase64()).join(',');
        var bad = [];
        for (var s of ['A', '!!!!', 'AQ=', 'AQ===', 'AQIDBA', 'AQ==ID']) {
          try { Uint8Array.fromBase64(s, { lastChunkHandling: 'strict' }); bad.push('ok:' + s); }
          catch (e) { if (!(e instanceof SyntaxError)) bad.push('wrong:' + s); }
        }
        for (var h of ['0', 'gg', '00 ff', '00\\nff']) {
          try { Uint8Array.fromHex(h); bad.push('hexok:' + h); }
          catch (e) { if (!(e instanceof SyntaxError)) bad.push('hexwrong:' + h); }
        }
        out.bad = bad.join('|');
        var target = new Uint8Array(8);
        var res = target.setFromBase64('AQID');
        out.set = res.written + ':' + res.read + ':' + Array.from(target.slice(0, 3)).join(',');
        var target2 = new Uint8Array(4);
        var res2 = target2.setFromHex('00ff');
        out.setHex = res2.written + ':' + Array.from(target2.slice(0, 2)).join(',');
        return JSON.stringify(out);
      })()`,
    ),
  )
  assert.equal(codecs.b64, '1,5')
  assert.equal(codecs.b64nopad, '1,5')
  assert.equal(codecs.b64url, '251,255')
  assert.equal(codecs.b64ws, '1,5')
  assert.equal(codecs.hex, '0,255,16')
  assert.equal(codecs.toB64, 'AQID')
  assert.equal(codecs.toB64url, '-_8=')
  assert.equal(codecs.toB64omit, 'AQ')
  assert.equal(codecs.toHex, '00ff10')
  assert.equal(codecs.roundtrip, '0,1,2,250,255')
  assert.equal(codecs.bad, '')
  assert.equal(codecs.set, '3:4:1,2,3')

  // 与 Chromium 156 原生输出对齐的边界向量：stop-before-partial、VT 非空白、
  // hex 不忽略空白、set* 只写入能放下且已校验的块。
  const edge = JSON.parse(
    run(
      ctx,
      `(function () {
        function from(s, o) { try { return Array.from(Uint8Array.fromBase64(s, o)).join(','); } catch (e) { return 'ERR'; } }
        function fromHex(s) { try { return Array.from(Uint8Array.fromHex(s)).join(','); } catch (e) { return 'ERR'; } }
        function setB64(size, s, mode) {
          var target = new Uint8Array(size).fill(9);
          try { var r = target.setFromBase64(s, { lastChunkHandling: mode }); return r.read + ':' + r.written + ':' + Array.from(target).join(','); } catch (e) { return 'ERR'; }
        }
        function setHex(size, s) {
          var target = new Uint8Array(size).fill(9);
          try { var r = target.setFromHex(s); return r.read + ':' + r.written + ':' + Array.from(target).join(','); } catch (e) { return 'ERR'; }
        }
        return JSON.stringify({
          stop: ['AQ=', 'AQIDBA=', 'A', 'AQI==', 'AQ==ID', 'A=', 'AQID', 'AQ'].map(function (s) { return from(s, { lastChunkHandling: 'stop-before-partial' }); }),
          loose: ['A', 'AQ=', 'AQIDBA=', 'AQ==ID', 'A===', 'AQIDBA', 'AQIDBA==', ' AQ', 'AQ\\t', 'AQ\\f', 'AQ\\r'].map(function (s) { return from(s, undefined); }),
          strict: ['AQ', 'AQ==', 'AQIDBA', 'AQIDBA=='].map(function (s) { return from(s, { lastChunkHandling: 'strict' }); }),
          ws: ['AQ\\t', 'AQ\\f', 'AQ\\r', 'AQ\\u000b', 'AQ\\u00a0', 'AQ\\u0000'].map(function (s) { return from(s, undefined); }),
          hex: ['00 ff', '00\\nff', ' 00ff ', '0'].map(fromHex),
          setB64: [
            setB64(1, 'AQIDBA==', 'loose'),
            setB64(4, ' A Q I D B A = = ', 'loose'),
            setB64(3, ' A Q I D B A = = ', 'loose'),
            setB64(2, 'AQU=', 'loose'),
            setB64(0, 'AQID!', 'loose'),
            setB64(1, 'AQI!', 'loose'),
            setB64(4, 'AQIDBA', 'loose'),
            setB64(4, 'AQIDBA', 'stop-before-partial'),
            setB64(8, 'AQ=', 'stop-before-partial'),
            setB64(8, 'AQ=', 'loose'),
            setB64(8, 'AQ==', 'strict'),
          ],
          setHex: [
            setHex(0, '0g'),
            setHex(0, '0'),
            setHex(1, '00ff'),
            setHex(1, '00gg'),
            setHex(2, '00gg'),
            setHex(4, '00 ff'),
            setHex(2, '00ff'),
          ],
        });
      })()`,
    ),
  )
  assert.deepEqual(edge.stop, ['', '1,2,3', '', 'ERR', 'ERR', 'ERR', '1,2,3', ''])
  assert.deepEqual(edge.loose, ['ERR', 'ERR', 'ERR', 'ERR', 'ERR', '1,2,3,4', '1,2,3,4', '1', '1', '1', '1'])
  assert.deepEqual(edge.strict, ['ERR', '1', 'ERR', '1,2,3,4'])
  assert.deepEqual(edge.ws, ['1', '1', '1', 'ERR', 'ERR', 'ERR'])
  assert.deepEqual(edge.hex, ['ERR', 'ERR', 'ERR', 'ERR'])
  assert.deepEqual(edge.setB64, [
    '0:0:9',
    '17:4:1,2,3,4',
    '8:3:1,2,3',
    '4:2:1,5',
    '0:0:',
    'ERR',
    '6:4:1,2,3,4',
    '4:3:1,2,3,9',
    '0:0:9,9,9,9,9,9,9,9',
    'ERR',
    '4:1:1,9,9,9,9,9,9,9',
  ])
  assert.deepEqual(edge.setHex, ['0:0:', 'ERR', '2:1:0', '2:1:0', 'ERR', 'ERR', '4:2:0,255'])
})

test('blob module Worker 前置同一份可序列化兼容代码；读取失败回退；classic/同源不动；重复加载幂等', () => {
  const { ctx, state } = createEnv()
  loadClient(ctx)
  state.blobs['blob:fake/module-origin'] = ['globalThis.__workerRan = true;\n']
  state.blobs['blob:fake/classic-origin'] = ['var x = 1;\n']
  state.blobs['blob:fake/fail-origin'] = ['globalThis.__workerRan = false;\n']
  state.blobs['blob:fake/empty-origin'] = ['']
  state.failReads.push('blob:fake/fail-origin')

  const workerWrapped = run(ctx, 'Worker')
  const moduleWorker = run(
    ctx,
    `(function(){ return new Worker('blob:fake/module-origin', { type: 'module', name: 'dsh-pdf' }); })()`,
  )
  const call = state.workerCalls.at(-1)
  assert.equal(call.options.type, 'module')
  assert.equal(call.options.name, 'dsh-pdf')
  assert.notEqual(call.url, 'blob:fake/module-origin')
  assert.ok(call.url.startsWith('blob:fake/'))
  assert.equal(moduleWorker.url, call.url)
  const xhrCall = state.xhrCalls.at(-1)
  assert.equal(xhrCall.method, 'GET')
  assert.equal(xhrCall.url, 'blob:fake/module-origin')
  assert.equal(xhrCall.async, false)
  const wrappedSource = state.blobs[call.url].join('')
  assert.ok(wrappedSource.includes('function installDshLegacyApis('))
  assert.ok(wrappedSource.endsWith('globalThis.__workerRan = true;\n'))

  // 同一份源码应在“Worker 自己的旧内核”里独立跑通：没有 window，只有 self，且缺少新 API。
  const workerCtx = vm.createContext({ console, AbortController, __HostAbortSignal: AbortSignal })
  vm.runInContext(
    `globalThis.self = globalThis;
    function FakeAbortSignal() {}
    FakeAbortSignal.prototype = __HostAbortSignal.prototype;
    globalThis.AbortSignal = FakeAbortSignal;
    delete globalThis.__HostAbortSignal;
    delete RegExp.escape; delete Promise.try; delete Promise.withResolvers; delete Array.prototype.toReversed;`,
    workerCtx,
  )
  assert.equal(vm.runInContext('typeof Map.prototype.getOrInsertComputed', workerCtx), 'undefined')
  vm.runInContext(wrappedSource, workerCtx, { filename: 'blob:prepended-worker.js' })
  assert.equal(workerCtx.__workerRan, true)
  for (const expr of API_EXPRESSIONS) {
    assert.equal(vm.runInContext(`typeof ${expr}`, workerCtx), 'function', 'worker ' + expr)
  }
  assert.equal(vm.runInContext('typeof __dshRemoteStationCompat__', workerCtx), 'undefined')
  assert.equal(state.timers.length, 1)
  assert.equal(state.timers[0].ms, 60000)
  state.timers[0].fn()
  assert.deepEqual(state.revoked, [call.url])

  const xhrBefore = state.xhrCalls.length
  // classic 与同源 module Worker 不包装、不读取源码。
  const classic = run(
    ctx,
    `(function(){ return new Worker('blob:fake/classic-origin', { type: 'classic' }); })()`,
  )
  assert.equal(classic.url, 'blob:fake/classic-origin')
  assert.equal(state.xhrCalls.length, xhrBefore)
  const sameOrigin = run(
    ctx,
    `(function(){ return new Worker('/assets/pdf.worker.js', { type: 'module' }); })()`,
  )
  assert.equal(sameOrigin.url, '/assets/pdf.worker.js')
  assert.equal(state.xhrCalls.length, xhrBefore)
  // URL 对象与非 module 选项也不进包装路径。
  const urlObject = run(
    ctx,
    `(function(){ return new Worker(new URL('blob:fake/module-origin'), { type: 'module' }); })()`,
  )
  assert.notEqual(urlObject.url, call.url)
  assert.equal(state.xhrCalls.length, xhrBefore)

  // 读取失败 / 空源码回退原 Worker，且不创建定时器。
  const timersBefore = state.timers.length
  const failWorker = run(
    ctx,
    `(function(){ return new Worker('blob:fake/fail-origin', { type: 'module' }); })()`,
  )
  assert.equal(failWorker.url, 'blob:fake/fail-origin')
  const emptyWorker = run(
    ctx,
    `(function(){ return new Worker('blob:fake/empty-origin', { type: 'module' }); })()`,
  )
  assert.equal(emptyWorker.url, 'blob:fake/empty-origin')
  assert.equal(state.timers.length, timersBefore)

  // 重复加载同一 Client：loader 会再次收到注册；兼容层不再补、Worker 不再套娃。
  const apiRef = run(ctx, 'Map.prototype.getOrInsertComputed')
  const urlGetter = run(ctx, "Object.getOwnPropertyDescriptor(URL.prototype, 'hostname').get")
  loadClient(ctx)
  assert.equal(state.registrations.length, 2)
  assert.equal(run(ctx, 'Map.prototype.getOrInsertComputed'), apiRef)
  assert.equal(run(ctx, "Object.getOwnPropertyDescriptor(URL.prototype, 'hostname').get"), urlGetter)
  assert.equal(run(ctx, 'Worker'), workerWrapped)
  assert.equal(state.timers.length, timersBefore)
  assert.equal(state.xhrCalls.length, xhrBefore + 2)
})

test('现代内核：16 个原生 sentinel 全部保持原样，Worker 与 URL getter 不改动、无 Worker 读取', () => {
  const { ctx, state } = createEnv({ legacyUrl: false, modernApis: true })
  const workerBefore = run(ctx, 'Worker')
  const urlGetterBefore = run(ctx, "Object.getOwnPropertyDescriptor(URL.prototype, 'hostname').get")
  loadClient(ctx)
  for (const expr of API_EXPRESSIONS) {
    assert.equal(run(ctx, `${expr} === window.__sentinel`), true, expr)
  }
  assert.equal(run(ctx, 'window.__dshRemoteStationCompat__.installed'), 0)
  assert.equal(run(ctx, 'Worker'), workerBefore)
  assert.equal(run(ctx, "Object.getOwnPropertyDescriptor(URL.prototype, 'hostname').get"), urlGetterBefore)
  assert.equal(run(ctx, "new URL('dsh-resource://file/x').hostname"), 'file')
  assert.equal(state.workerCalls.length, 0)
  assert.equal(state.xhrCalls.length, 0)
  assert.equal(state.timers.length, 0)
  assert.equal(state.registrations.length, 1)
  assert.equal(state.registrations[0].id, 'dsh-remote-station')
})

test('API 都原生存在但 dsh-resource hostname 为空：只修 URL，不安装 Worker 包装', () => {
  const { ctx, state } = createEnv({ legacyUrl: true, modernApis: true })
  const workerBefore = run(ctx, 'Worker')
  loadClient(ctx)
  assert.equal(run(ctx, `new URL('dsh-resource://FILE/x').hostname`), 'file')
  assert.equal(run(ctx, 'window.__dshRemoteStationCompat__.installed'), 0)
  assert.equal(run(ctx, 'Worker'), workerBefore)
  assert.equal(state.workerCalls.length, 0)
  assert.equal(state.xhrCalls.length, 0)
  assert.equal(state.timers.length, 0)
})
