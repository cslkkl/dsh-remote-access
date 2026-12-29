/*
 * 旧手机内核（如部分华为 ArkWeb）上的 DSH 文件 / PDF 预览兼容层。
 * 必须在 window.__ModuleLoader__.load 之前执行：pdf.js 在 blob module Worker 中渲染，
 * 主线程补丁进不到 Worker，所以同一份 installDshLegacyApis 会被序列化后前置到 Worker 源码。
 * 只补缺失的标准 API，现代浏览器不覆盖任何原生实现；dsh-resource 只修空 hostname；
 * Worker 读取失败或异常时回退原 URL，classic / 同源 Worker 不碰。
 * 覆盖范围：DSH 整页能打开、仅工作区文本 / PDF 预览失败的旧内核；整页白屏不在本层范围。
 */
;(function () {
  'use strict'
  var g = typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : null
  if (!g || typeof g.URL !== 'function' || typeof g.Map !== 'function') return
  if (g.__dshRemoteStationCompat__) return

  /**
   * Installs only the ES2025 helpers used by DSH's preview UI / pdf.js worker.
   * Must stay self-contained & ES5-parseable: its source is prepended to PDF module Workers on old kernels.
   */
  function installDshLegacyApis(target) {
    var installed = 0
    var win = target
    function define(obj, name, value) {
      try {
        Object.defineProperty(obj, name, { value: value, writable: true, configurable: true })
        return true
      } catch (error) {
        return false
      }
    }
    function typeError(message) {
      return new TypeError(message)
    }
    function syntaxError(message) {
      return new SyntaxError(message)
    }
    if (!win) return 0

    // Map / WeakMap: getOrInsert / getOrInsertComputed (upsert)
    function addUpsert(Ctor, label) {
      if (typeof Ctor !== 'function' || !Ctor.prototype) return
      var proto = Ctor.prototype
      if (typeof proto.getOrInsert !== 'function') {
        if (
          define(proto, 'getOrInsert', function getOrInsert(key, value) {
            if (this.has(key)) return this.get(key)
            this.set(key, value)
            return value
          })
        ) {
          installed += 1
        }
      }
      if (typeof proto.getOrInsertComputed !== 'function') {
        if (
          define(proto, 'getOrInsertComputed', function getOrInsertComputed(key, callbackfn) {
            if (typeof callbackfn !== 'function') {
              throw typeError(label + '.prototype.getOrInsertComputed: callbackfn is not a function')
            }
            if (this.has(key)) return this.get(key)
            var value = callbackfn(key)
            this.set(key, value)
            return value
          })
        ) {
          installed += 1
        }
      }
    }
    addUpsert(win.Map, 'Map')
    addUpsert(win.WeakMap, 'WeakMap')

    // Promise.try / Promise.withResolvers
    if (typeof win.Promise === 'function') {
      if (typeof win.Promise.try !== 'function') {
        if (
          define(win.Promise, 'try', function (callbackfn) {
            var C = this
            var args = Array.prototype.slice.call(arguments, 1)
            return new C(function (resolve, reject) {
              if (typeof callbackfn !== 'function') {
                reject(typeError('Promise.try: callbackfn is not a function'))
                return
              }
              try {
                resolve(callbackfn.apply(undefined, args))
              } catch (error) {
                reject(error)
              }
            })
          })
        ) {
          installed += 1
        }
      }
      if (typeof win.Promise.withResolvers !== 'function') {
        if (
          define(win.Promise, 'withResolvers', function () {
            var C = this
            if (typeof C !== 'function') throw typeError('Promise.withResolvers called on a non-constructor')
            var resolve
            var reject
            var promise = new C(function (res, rej) {
              resolve = res
              reject = rej
            })
            return { promise: promise, resolve: resolve, reject: reject }
          })
        ) {
          installed += 1
        }
      }
    }

    // Array.prototype.toReversed
    if (typeof win.Array === 'function' && typeof win.Array.prototype.toReversed !== 'function') {
      if (
        define(win.Array.prototype, 'toReversed', function toReversed() {
          if (this === null || this === undefined) {
            throw typeError('Array.prototype.toReversed called on null or undefined')
          }
          var source = Object(this)
          var len = Number(source.length) || 0
          if (len < 0) len = 0
          len = Math.floor(len)
          if (len > 9007199254740991) len = 9007199254740991
          var out = new Array(len)
          for (var i = 0; i < len; i += 1) {
            var from = len - i - 1
            if (from in source) out[i] = source[from]
          }
          return out
        })
      ) {
        installed += 1
      }
    }

    // Math.sumPrecise — compensated (Neumaier) sum; handles NaN / infinite values and
    // rescales finite inputs on overflow so large terms that cancel still sum correctly.
    if (typeof win.Math === 'object' && typeof win.Math.sumPrecise !== 'function') {
      if (
        define(win.Math, 'sumPrecise', function sumPrecise(items) {
          var iteratorSymbol = typeof win.Symbol === 'function' ? win.Symbol.iterator : undefined
          if (
            iteratorSymbol === undefined ||
            items === null ||
            items === undefined ||
            typeof items[iteratorSymbol] !== 'function'
          ) {
            throw typeError('Math.sumPrecise: items is not iterable')
          }
          var iterator = items[iteratorSymbol]()
          if (!iterator || typeof iterator.next !== 'function') {
            throw typeError('Math.sumPrecise: items is not iterable')
          }
          var finite = []
          var maxAbs = 0
          var hasPositiveZero = false
          var hasNonZero = false
          var sawNaN = false
          var sawPosInf = false
          var sawNegInf = false
          function accurateSum(values, factor) {
            var total = 0
            var compensation = 0
            for (var index = 0; index < values.length; index += 1) {
              var value = values[index] * factor
              var next = total + value
              if (next === Infinity || next === -Infinity) {
                total = next
                compensation = 0
                continue
              }
              if (Math.abs(total) >= Math.abs(value)) compensation += total - next + value
              else compensation += value - next + total
              total = next
            }
            return total + compensation
          }
          while (true) {
            var step = iterator.next()
            if (!step || typeof step !== 'object') throw typeError('Math.sumPrecise: invalid iterator result')
            if (step.done) break
            var value = step.value
            if (typeof value !== 'number') throw typeError('Math.sumPrecise: item is not a number')
            if (value !== value) {
              sawNaN = true
              continue
            }
            if (value === Infinity) {
              sawPosInf = true
              continue
            }
            if (value === -Infinity) {
              sawNegInf = true
              continue
            }
            finite.push(value)
            if (value === 0) {
              if (1 / value > 0) hasPositiveZero = true
            } else {
              hasNonZero = true
              var magnitude = value < 0 ? -value : value
              if (magnitude > maxAbs) maxAbs = magnitude
            }
          }
          if (sawNaN || (sawPosInf && sawNegInf)) return NaN
          if (sawPosInf) return Infinity
          if (sawNegInf) return -Infinity
          if (finite.length === 0) return -0
          var total = accurateSum(finite, 1)
          if (!isFinite(total) && maxAbs > 1) {
            // All inputs were finite, so overflow may cancel; retry scaled by a power
            // of two. Exponent 1024 gives a finite factor (~5.56e-309) for max doubles.
            var exponent = Math.ceil(Math.log(maxAbs) / Math.LN2)
            if (exponent > 1024) exponent = 1024
            var factor = Math.pow(2, -exponent)
            if (factor > 0 && isFinite(factor)) total = accurateSum(finite, factor) / factor
          }
          if (total === 0) return !hasPositiveZero && !hasNonZero ? -0 : 0
          return total
        })
      ) {
        installed += 1
      }
    }

    // RegExp.escape (TC39 stage 4; Node 24 as oracle)
    if (typeof win.RegExp === 'function' && typeof win.RegExp.escape !== 'function') {
      if (
        define(win.RegExp, 'escape', function escape(value) {
          if (typeof value !== 'string') throw typeError('RegExp.escape: argument is not a string')
          function hex2(cp) {
            return ('0' + cp.toString(16).toLowerCase()).slice(-2)
          }
          function hex4(cp) {
            return ('000' + cp.toString(16).toLowerCase()).slice(-4)
          }
          function isAsciiAlnum(cp) {
            return (cp >= 48 && cp <= 57) || (cp >= 65 && cp <= 90) || (cp >= 97 && cp <= 122)
          }
          function isSyntax(cp) {
            return '^$\\.*+?()[]{}|/'.indexOf(String.fromCharCode(cp)) !== -1
          }
          function isUnicodeWhitespace(cp) {
            if (
              cp === 0xa0 ||
              cp === 0x1680 ||
              cp === 0x202f ||
              cp === 0x205f ||
              cp === 0x3000 ||
              cp === 0xfeff
            ) {
              return true
            }
            return (cp >= 0x2000 && cp <= 0x200a) || cp === 0x2028 || cp === 0x2029
          }
          var out = ''
          var first = true
          for (var i = 0; i < value.length; i += 1) {
            var code = value.charCodeAt(i)
            var size = 1
            if (code >= 0xd800 && code <= 0xdbff && i + 1 < value.length) {
              var low = value.charCodeAt(i + 1)
              if (low >= 0xdc00 && low <= 0xdfff) size = 2
            }
            var cp = code
            if (size === 2) {
              cp = (code - 0xd800) * 0x400 + (value.charCodeAt(i + 1) - 0xdc00) + 0x10000
            }
            var ch = value.substr(i, size)
            if (size === 1 && code >= 0xd800 && code <= 0xdfff) {
              out += '\\u' + hex4(code)
            } else if (isAsciiAlnum(cp)) {
              out += first ? '\\x' + hex2(cp) : ch
            } else if (cp === 0x09) {
              out += '\\t'
            } else if (cp === 0x0a) {
              out += '\\n'
            } else if (cp === 0x0b) {
              out += '\\v'
            } else if (cp === 0x0c) {
              out += '\\f'
            } else if (cp === 0x0d) {
              out += '\\r'
            } else if (cp === 0x20) {
              out += '\\x20'
            } else if (isSyntax(cp)) {
              out += '\\' + ch
            } else if (cp >= 0x21 && cp <= 0x7e) {
              out += cp === 0x5f ? ch : '\\x' + hex2(cp)
            } else if (isUnicodeWhitespace(cp)) {
              out += cp <= 0xff ? '\\x' + hex2(cp) : '\\u' + hex4(cp)
            } else {
              out += ch
            }
            first = false
            i += size - 1
          }
          return out
        })
      ) {
        installed += 1
      }
    }

    // AbortSignal.any
    if (
      typeof win.AbortSignal === 'function' &&
      typeof win.AbortController === 'function' &&
      typeof win.AbortSignal.any !== 'function'
    ) {
      if (
        define(win.AbortSignal, 'any', function any(signals) {
          var iteratorSymbol = typeof win.Symbol === 'function' ? win.Symbol.iterator : undefined
          if (
            iteratorSymbol === undefined ||
            signals === null ||
            signals === undefined ||
            typeof signals[iteratorSymbol] !== 'function'
          ) {
            throw typeError('AbortSignal.any: signals is not iterable')
          }
          var iterator = signals[iteratorSymbol]()
          var list = []
          while (true) {
            var step = iterator.next()
            if (!step || typeof step !== 'object') throw typeError('AbortSignal.any: invalid iterator result')
            if (step.done) break
            var item = step.value
            if (
              item === null ||
              typeof item !== 'object' ||
              !(
                item instanceof win.AbortSignal ||
                Object.prototype.toString.call(item) === '[object AbortSignal]'
              ) ||
              typeof item.aborted !== 'boolean' ||
              typeof item.addEventListener !== 'function' ||
              typeof item.removeEventListener !== 'function'
            ) {
              throw typeError('AbortSignal.any: signal is not an AbortSignal')
            }
            list.push(item)
          }
          var controller = new win.AbortController()
          var listenerEntries = []
          function cleanup() {
            for (var j = 0; j < listenerEntries.length; j += 1) {
              try {
                listenerEntries[j][0].removeEventListener('abort', listenerEntries[j][1])
              } catch (error) {
                /* ignore */
              }
            }
            listenerEntries.length = 0
          }
          for (var k = 0; k < list.length; k += 1) {
            if (list[k].aborted) {
              controller.abort(list[k].reason)
              return controller.signal
            }
          }
          for (var n = 0; n < list.length; n += 1) {
            ;(function (signal) {
              var onAbort = function () {
                cleanup()
                controller.abort(signal.reason)
              }
              signal.addEventListener('abort', onAbort)
              listenerEntries.push([signal, onAbort])
            })(list[n])
          }
          if (list.length === 0) {
            // nothing to listen to; signal never aborts
          }
          return controller.signal
        })
      ) {
        installed += 1
      }
    }

    // Uint8Array base64/hex codecs
    if (typeof win.Uint8Array === 'function') {
      var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
      var B64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
      function codecOptions(options, method) {
        var alphabet = 'base64'
        var omitPadding = false
        var lastChunkHandling = 'loose'
        if (options !== undefined && options !== null) {
          if (typeof options !== 'object') throw typeError(method + ': options must be an object')
          if (options.alphabet !== undefined) alphabet = options.alphabet
          if (options.omitPadding !== undefined) omitPadding = !!options.omitPadding
          if (options.lastChunkHandling !== undefined) lastChunkHandling = options.lastChunkHandling
        }
        if (alphabet !== 'base64' && alphabet !== 'base64url') {
          throw typeError(method + ': invalid alphabet')
        }
        if (
          lastChunkHandling !== 'loose' &&
          lastChunkHandling !== 'strict' &&
          lastChunkHandling !== 'stop-before-partial'
        ) {
          throw typeError(method + ': invalid lastChunkHandling')
        }
        return { alphabet: alphabet, omitPadding: omitPadding, lastChunkHandling: lastChunkHandling }
      }
      function isBase64Whitespace(ch) {
        return ch === '\t' || ch === '\n' || ch === '\f' || ch === '\r' || ch === ' '
      }
      function base64ChunkBytes(chars) {
        var out = []
        var c0 = chars[0]
        var c1 = chars[1]
        var c2 = chars[2]
        var c3 = chars[3]
        out.push((c0 << 2) | (c1 >> 4))
        if (chars.length >= 3) out.push(((c1 & 15) << 4) | (c2 >> 2))
        if (chars.length >= 4) out.push(((c2 & 3) << 6) | c3)
        return out
      }
      function decodeBase64(text, options, method, maxBytes) {
        if (typeof text !== 'string') throw typeError(method + ': argument is not a string')
        var opt = codecOptions(options, method)
        var alphabet = opt.alphabet === 'base64url' ? B64URL : B64
        var limit = maxBytes === undefined ? Infinity : maxBytes
        if (limit <= 0) return { bytes: [], read: 0 }
        var bytes = []
        var i = 0
        var acceptedEnd = 0
        var length = text.length
        while (i < length) {
          while (i < length && isBase64Whitespace(text.charAt(i))) i += 1
          if (i >= length) break
          var chars = []
          var padding = 0
          var seenPadding = false
          var tokens = 0
          while (i < length && tokens < 4) {
            var ch = text.charAt(i)
            if (isBase64Whitespace(ch)) {
              i += 1
              continue
            }
            if (ch === '=') {
              seenPadding = true
              padding += 1
              if (padding > 2) throw syntaxError(method + ': invalid padding')
              tokens += 1
              i += 1
              continue
            }
            if (seenPadding) throw syntaxError(method + ': invalid padding')
            var index = alphabet.indexOf(ch)
            if (index < 0) throw syntaxError(method + ': invalid base64 character')
            chars.push(index)
            tokens += 1
            i += 1
          }
          var tokenCount = chars.length + padding
          if (tokenCount === 0) break
          if (padding > 0 && chars.length < 2) throw syntaxError(method + ': invalid padding')
          if (tokenCount === 4) {
            var chunk = base64ChunkBytes(chars)
            if (chunk.length > limit - bytes.length) return { bytes: bytes, read: acceptedEnd }
            for (var c = 0; c < chunk.length; c += 1) bytes.push(chunk[c])
            acceptedEnd = i
            if (padding > 0) {
              // A padded chunk is final: only ASCII whitespace may follow it.
              while (i < length) {
                if (!isBase64Whitespace(text.charAt(i))) throw syntaxError(method + ': invalid padding')
                i += 1
              }
              break
            }
            continue
          }
          // A partial trailing chunk (the loop only leaves it unfinished at end of input).
          if (padding > 0) {
            if (opt.lastChunkHandling === 'stop-before-partial') return { bytes: bytes, read: acceptedEnd }
            throw syntaxError(method + ': invalid padding')
          }
          if (chars.length === 1) {
            if (opt.lastChunkHandling === 'stop-before-partial') return { bytes: bytes, read: acceptedEnd }
            throw syntaxError(method + ': invalid base64 length')
          }
          if (opt.lastChunkHandling === 'stop-before-partial') return { bytes: bytes, read: acceptedEnd }
          if (opt.lastChunkHandling === 'strict') throw syntaxError(method + ': missing padding')
          var partial = base64ChunkBytes(chars)
          if (partial.length > limit - bytes.length) return { bytes: bytes, read: acceptedEnd }
          for (var p = 0; p < partial.length; p += 1) bytes.push(partial[p])
          acceptedEnd = i
        }
        return { bytes: bytes, read: length }
      }
      function encodeBase64(bytes, options, method) {
        var opt = codecOptions(options, method)
        var alphabet = opt.alphabet === 'base64url' ? B64URL : B64
        var out = ''
        var len = bytes.length
        for (var i = 0; i < len; i += 3) {
          var b0 = bytes[i]
          var b1 = i + 1 < len ? bytes[i + 1] : 0
          var b2 = i + 2 < len ? bytes[i + 2] : 0
          out += alphabet.charAt(b0 >> 2)
          out += alphabet.charAt(((b0 & 3) << 4) | (b1 >> 4))
          if (i + 1 < len) {
            out += alphabet.charAt(((b1 & 15) << 2) | (b2 >> 6))
          } else {
            if (!opt.omitPadding) out += '=='
            break
          }
          if (i + 2 < len) {
            out += alphabet.charAt(b2 & 63)
          } else {
            if (!opt.omitPadding) out += '='
            break
          }
        }
        return out
      }
      function decodeHex(text, method, maxBytes) {
        if (typeof text !== 'string') throw typeError(method + ': argument is not a string')
        if (text.length % 2 !== 0) throw syntaxError(method + ': invalid hex length')
        var limit = maxBytes === undefined ? Infinity : maxBytes
        if (limit <= 0) return { bytes: [], read: 0 }
        var bytes = []
        var offset = 0
        while (offset < text.length) {
          if (bytes.length >= limit) return { bytes: bytes, read: offset }
          var pair = text.substr(offset, 2)
          if (!/^[0-9a-fA-F]{2}$/.test(pair)) throw syntaxError(method + ': invalid hex character')
          bytes.push(parseInt(pair, 16))
          offset += 2
        }
        return { bytes: bytes, read: text.length }
      }
      function encodeHex(bytes) {
        var out = ''
        for (var i = 0; i < bytes.length; i += 1) {
          var hex = bytes[i].toString(16)
          out += hex.length === 1 ? '0' + hex : hex
        }
        return out
      }
      function asBytes(value) {
        if (!(value instanceof win.Uint8Array)) throw typeError('receiver is not a Uint8Array')
        return value
      }
      if (typeof win.Uint8Array.fromBase64 !== 'function') {
        if (
          define(win.Uint8Array, 'fromBase64', function fromBase64(text, options) {
            var decoded = decodeBase64(text, options, 'Uint8Array.fromBase64')
            var out = new win.Uint8Array(decoded.bytes.length)
            for (var i = 0; i < decoded.bytes.length; i += 1) out[i] = decoded.bytes[i]
            return out
          })
        ) {
          installed += 1
        }
      }
      if (typeof win.Uint8Array.fromHex !== 'function') {
        if (
          define(win.Uint8Array, 'fromHex', function fromHex(text) {
            var decoded = decodeHex(text, 'Uint8Array.fromHex')
            var out = new win.Uint8Array(decoded.bytes.length)
            for (var i = 0; i < decoded.bytes.length; i += 1) out[i] = decoded.bytes[i]
            return out
          })
        ) {
          installed += 1
        }
      }
      if (typeof win.Uint8Array.prototype.toBase64 !== 'function') {
        if (
          define(win.Uint8Array.prototype, 'toBase64', function toBase64(options) {
            return encodeBase64(asBytes(this), options, 'Uint8Array.prototype.toBase64')
          })
        ) {
          installed += 1
        }
      }
      if (typeof win.Uint8Array.prototype.toHex !== 'function') {
        if (
          define(win.Uint8Array.prototype, 'toHex', function toHex() {
            return encodeHex(asBytes(this))
          })
        ) {
          installed += 1
        }
      }
      if (typeof win.Uint8Array.prototype.setFromBase64 !== 'function') {
        if (
          define(win.Uint8Array.prototype, 'setFromBase64', function setFromBase64(text, options) {
            var target = asBytes(this)
            var decoded = decodeBase64(text, options, 'Uint8Array.prototype.setFromBase64', target.length)
            for (var i = 0; i < decoded.bytes.length; i += 1) target[i] = decoded.bytes[i]
            return { read: decoded.read, written: decoded.bytes.length }
          })
        ) {
          installed += 1
        }
      }
      if (typeof win.Uint8Array.prototype.setFromHex !== 'function') {
        if (
          define(win.Uint8Array.prototype, 'setFromHex', function setFromHex(text) {
            var target = asBytes(this)
            var decoded = decodeHex(text, 'Uint8Array.prototype.setFromHex', target.length)
            for (var i = 0; i < decoded.bytes.length; i += 1) target[i] = decoded.bytes[i]
            return { read: decoded.read, written: decoded.bytes.length }
          })
        ) {
          installed += 1
        }
      }
    }

    return installed
  }

  function installDshResourceHostCompat(win) {
    try {
      var probe = new win.URL('dsh-resource://file/probe')
      if (probe.hostname !== '') return false
      var proto = win.URL.prototype
      var desc = Object.getOwnPropertyDescriptor(proto, 'hostname')
      if (!desc || typeof desc.get !== 'function') return false
      var nativeGet = desc.get
      var nativeSet = desc.set
      var patchedGet = function hostname() {
        var value = nativeGet.call(this)
        if (value !== '') return value
        var protocol
        var href
        try {
          protocol = this.protocol
          href = this.href
        } catch (error) {
          return value
        }
        if (String(protocol).toLowerCase() !== 'dsh-resource:') return value
        var match = /^dsh-resource:\/\/([^\/?#]*)/i.exec(String(href))
        if (!match) return value
        var authority = match[1]
        var at = authority.lastIndexOf('@')
        if (at !== -1) authority = authority.slice(at + 1)
        if (authority.charAt(0) === '[') {
          var close = authority.indexOf(']')
          return close !== -1 ? authority.slice(0, close + 1).toLowerCase() : authority.toLowerCase()
        }
        var colon = authority.lastIndexOf(':')
        if (colon !== -1) authority = authority.slice(0, colon)
        return authority.toLowerCase()
      }
      Object.defineProperty(proto, 'hostname', {
        get: patchedGet,
        set: nativeSet,
        enumerable: desc.enumerable,
        configurable: true,
      })
      return true
    } catch (error) {
      return false
    }
  }

  function installDshModuleWorkerCompat(win) {
    try {
      var NativeWorker = win.Worker
      if (typeof NativeWorker !== 'function') return false
      if (
        typeof win.XMLHttpRequest !== 'function' ||
        typeof win.Blob !== 'function' ||
        typeof win.URL.createObjectURL !== 'function'
      ) {
        return false
      }
      var polyfillSource = '\n;(' + installDshLegacyApis.toString() + ')(self);\n'
      function WrappedWorker(url, options) {
        try {
          if (typeof url === 'string' && url.indexOf('blob:') === 0 && options && options.type === 'module') {
            var xhr = new win.XMLHttpRequest()
            xhr.open('GET', url, false)
            xhr.send()
            var status = xhr.status
            if (status === 0 || (status >= 200 && status < 300)) {
              var source = xhr.responseText
              if (typeof source === 'string' && source !== '') {
                var blob = new win.Blob([polyfillSource, source], { type: 'text/javascript' })
                var wrappedUrl = win.URL.createObjectURL(blob)
                var created = new NativeWorker(wrappedUrl, options)
                try {
                  if (typeof win.setTimeout === 'function' && typeof win.URL.revokeObjectURL === 'function') {
                    win.setTimeout(function () {
                      try {
                        win.URL.revokeObjectURL(wrappedUrl)
                      } catch (error) {
                        /* ignore */
                      }
                    }, 60000)
                  }
                } catch (timerError) {
                  /* the wrapped worker is already usable; skip cleanup on timer failure */
                }
                return created
              }
            }
          }
        } catch (error) {
          /* CSP / sync read failures fall back to the original worker */
        }
        return new NativeWorker(url, options)
      }
      WrappedWorker.prototype = NativeWorker.prototype
      win.Worker = WrappedWorker
      return true
    } catch (error) {
      return false
    }
  }

  var apiCount = installDshLegacyApis(g)
  installDshResourceHostCompat(g)
  if (apiCount > 0) installDshModuleWorkerCompat(g)
  try {
    Object.defineProperty(g, '__dshRemoteStationCompat__', {
      value: { installed: apiCount },
      configurable: true,
    })
  } catch (error) {
    try {
      g.__dshRemoteStationCompat__ = { installed: apiCount }
    } catch (ignored) {
      /* ignore */
    }
  }
})()

window.__ModuleLoader__.load({
  id: 'dsh-remote-station',
  factory(require) {
    const React = require('react')
    const { useCallback, useEffect, useMemo, useRef, useState } = React
    const h = React.createElement

    const NS = 'dsh-remote-access'
    const API_BASE = 'dsh-remote-access/'
    const KEY = 'dsh-remote-access'
    const EMPTY_FORM = {
      vpsHost: '',
      sshUser: 'root',
      sshPort: '22',
      sshKeyPath: '',
      domain: '',
      passwordUser: 'dsh',
      password: '',
    }

    const ZH = {
      entry: '远程访问',
      kicker: 'DSH 专属面板',
      title: '远程访问',
      subtitle: '把这台电脑上的 DSH 带到手机浏览器。填好服务器信息，剩下的交给面板。',
      refresh: '刷新状态',
      loading: '正在读取状态',
      loadErrorTitle: '面板暂时读不到状态',
      loadErrorHint: '请确认 DSH 正在运行，然后重试。',
      retry: '重试',
      'status.connected': '手机入口已连接',
      'status.reconnecting': '隧道重连中',
      'status.stopped': '隧道已停止',
      'status.autostartOff': '自启动已关闭',
      'status.idle': '尚未开通',
      'guide.title': '三步用起来',
      'guide.step1.title': '准备服务器',
      'guide.step1.desc': 'Debian / Ubuntu；root 公钥免密 SSH；安全组放行 22，以及 80 / 443。',
      'guide.step2.title': '填写并开通',
      'guide.step2.desc': '填入服务器地址与登录方式，点一次「开通手机访问」。',
      'guide.step3.title': '手机打开',
      'guide.step3.desc': '用面板显示的入口、用户名和密码登录，即可继续使用 DSH。',
      'form.title': '连接自己的服务器',
      'form.configuredTag': '已有配置 · 修改后可重新开通',
      'form.vpsLabel': '服务器地址',
      'form.vpsPlaceholder': 'VPS 公网 IP 或主机名',
      'form.vpsHint': '这台 DSH 会主动连接过去',
      'form.sshUserLabel': 'SSH 用户',
      'form.sshPortLabel': 'SSH 端口',
      'form.keyLabel': 'SSH 私钥路径',
      'form.keyPlaceholder': '留空使用默认密钥 ~/.ssh/id_ed25519',
      'form.keyHint': '私钥只在本机使用，不会上传',
      'form.domainLabel': '访问域名（可选）',
      'form.domainPlaceholder': '例如 dsh.example.com',
      'form.domainHint': '填了自动用 HTTPS；留空用 IP + HTTP',
      'form.userLabel': '手机登录用户名',
      'form.passwordLabel': '手机登录密码',
      'form.passwordPlaceholderNew': '留空自动生成 16 位随机密码',
      'form.passwordPlaceholderExisting': '留空继续使用已有密码',
      'form.passwordHint': '至少 8 位；明文不会保存',
      'form.showPassword': '显示密码',
      'form.hidePassword': '隐藏密码',
      'form.submit': '开通手机访问',
      'form.resubmit': '更新并重新开通',
      'form.busy': '正在配置…',
      'form.securityNote': '只在面板打开期间提交到本机；密码经 SSH stdin 交给服务器 Caddy 生成哈希。',
      'detect.title': '自动检测配置',
      'detect.rerun': '重新检测',
      'detect.compactChecking': '正在检查本机与服务器…',
      'detect.localReady': '本机环境已就绪，SSH 与密钥会自动填入',
      'onboard.requirements': '准备 Debian / Ubuntu VPS、root 免密 SSH，并放行 22 与 80 端口',
      'edit.open': '修改服务器配置',
      'edit.close': '收起服务器配置',
      'advanced.runtime': '自动运行与守护',
      'advanced.details': '技术详情',
      'detect.checking': '检测中…',
      'detect.ssh': '本机 SSH',
      'detect.sshReady': 'OpenSSH 已就绪',
      'detect.sshMissing': '未找到 ssh 客户端',
      'detect.sshMissingHint': '先安装 OpenSSH 客户端，再重新检测',
      'detect.key': '本机密钥',
      'detect.keyFound': '已找到本机密钥',
      'detect.keyMissing': '未找到常用密钥',
      'detect.keyMissingHint': '先生成 SSH 密钥并加入服务器 root 的 authorized_keys',
      'detect.keyCustomMissing': '填写的私钥路径不存在',
      'detect.login': 'SSH 免密登录',
      'detect.loginPending': '填写服务器地址后自动检测',
      'detect.loginOk': '免密 SSH 通过',
      'detect.nonRoot': '已连接，但用户不是 root',
      'detect.nonRootHint': '安装 Caddy 需要 root 权限，请在服务器开放 root 公钥登录',
      'detect.tcpFail': 'SSH 端口不可达',
      'detect.tcpFailHint': '检查服务器地址、SSH 端口与安全组 22 端口',
      'detect.authFail': '免密认证未通过',
      'detect.authFailHint': '确认这台电脑的 .pub 已加入服务器 root 的 authorized_keys，且私钥路径正确',
      'detect.timeout': 'SSH 检测超时',
      'detect.sshFail': 'SSH 检测失败',
      'detect.os': '服务器系统',
      'detect.osUnknown': '等待 SSH 连接',
      'detect.rootReady': 'root 权限已确认',
      'detect.waiting': '待连接',
      'detect.caddy': '服务器 Caddy',
      'detect.caddyReady': '已安装',
      'detect.caddyMissing': '首次开通时安装',
      'detect.tunnel': '隧道端口',
      'detect.tunnelListening': '正在监听',
      'detect.tunnelIdle': '尚未监听',
      'detect.trust': '计划入口的宿主信任',
      'detect.trustOk': '入口已信任',
      'detect.trustAuto': '开通时自动加入',
      'detect.trustManual': '需手工配置',
      'detect.trustPending': '填写入口后检测',
      'detect.dsh': '本机 DSH',
      'detect.dshReady': '服务已就绪',
      'detect.localPortMismatch': '实际端口与插件 localPort 不一致，隧道会指向错误端口',
      'validate.vps': '先填服务器公网 IP 或主机名',
      'validate.sshUser': '填写 SSH 用户',
      'validate.sshPort': 'SSH 端口需在 1–65535 之间',
      'validate.password': '密码至少 8 位',
      'validate.passwordUser': '用户名只能用字母、数字、点、下划线、短横线，长度 1–32',
      'progress.setup': '正在开通手机访问…',
      'progress.setupHint': '首次会在服务器安装 Caddy，通常需要一两分钟，请保持页面打开。',
      'progress.status': '正在检测隧道与服务器端口…',
      'progress.stop': '正在断开隧道…',
      'progress.rotate': '正在更换密码并重签凭据…',
      'progress.trust': '正在更新宿主信任列表…',
      'progress.autostart': '正在保存自启动设置…',
      'notice.setupGenerated.title': '已开通，请保存自动生成的密码',
      'notice.setupUpdated.title': '手机访问已更新',
      'notice.setupFailed.title': '开通没有完成',
      'notice.rotateOk.title': '密码已更换',
      'notice.rotateFailed.title': '更换密码没有完成',
      'notice.stopStopped.title': '隧道已断开',
      'notice.stopNone.title': '当前没有运行中的隧道',
      'notice.trustOk.title': '手机入口已加入 DSH 信任列表',
      'notice.trustFailed.title': '自动加入信任列表失败',
      'notice.requestFailed.title': '操作没有完成',
      'notice.trustAutoFailed': '开通成功，但需要把入口手动加入 connection.trustedHosts 才能访问。',
      'notice.loadFailed': '读取面板状态失败，请重试。',
      'notice.unknown': '发生未知错误，请重试。',
      'notice.rotateRequired': '请先填写至少 8 位的新密码。',
      'notice.autoStartOn.title': '已开启：随本机 DSH 启动自动连接',
      'notice.autoStartOff.title': '已关闭：下次启动 DSH 不再自动连接',
      'notice.autoStartFailed.title': '更新自启动开关失败',
      'notice.setupPartial.title':
        '服务器已配置，但隧道未就绪。密码已生成，请立即保存；可点「检测连接」或稍候自动重连。',
      'result.entryLabel': '手机入口',
      'result.userLabel': '登录用户名',
      'result.passwordLabel': '自动生成的登录密码',
      'result.passwordOnce': '只显示这一次，请立即保存到密码管理器。',
      'result.copy': '复制',
      'result.copied': '已复制',
      'result.close': '关闭提示',
      'result.open': '打开入口',
      'result.autoTrusted': '已自动加入 DSH 信任列表，手机可以直接访问。',
      'result.manualTrust': '还需把手机入口加入宿主 connection.trustedHosts。',
      'result.rotateDone': '新密码已生效，旧密码与旧登录设备已失效。',
      'current.title': '当前连接',
      'current.notConfigured': '还没有配置。填好上面的服务器信息，点一次「开通手机访问」。',
      'current.tunnel': '隧道进程',
      'current.tunnelAlive': '运行中',
      'current.tunnelDown': '未运行',
      'current.tunnelStopped': '已手动停止',
      'current.tunnelPaused': '自启动已关闭',
      'current.port': '服务器回环端口',
      'current.portListening': '正在监听',
      'current.portAbsent': '未检测到',
      'current.portUnknown': '待检测',
      'current.portChecking': '检测中',
      'current.trust': '宿主信任入口',
      'current.trusted': '已信任',
      'current.untrusted': '待加入',
      'current.trustUnknown': '需手动配置',
      'current.entry': '手机入口',
      'current.entryLegacy': '旧版密钥入口不在面板显示；请用 agent 工具重新开通密码模式。',
      'current.user': '登录用户名',
      'current.transport': '访问方式',
      'current.transportHttps': 'HTTPS · 已加密',
      'current.transportHttp': 'HTTP · 仅可信网络',
      'current.httpWarning':
        '当前使用 HTTP 明文传输，只适合可信网络。长期公网使用请点下方「修改服务器配置」，填写域名启用 HTTPS。',
      'current.lastSetup': '最近开通',
      'current.lastRotate': '最近换密',
      'current.never': '暂无记录',
      'current.notes': '检测备注',
      'autostart.label': '随 DSH 启动自动连接',
      'autostart.descOn': '已开启：下次打开本机 DSH 会自动拉起隧道',
      'autostart.descOff': '已关闭：下次打开 DSH 不会自动连接；当前隧道保持不变，可手动断开',
      'autostart.aria': '切换是否随 DSH 启动自动连接',
      'autorestart.label': 'DSH 退出后自动重启',
      'autorestart.descOn': '守护进程正在监视本次 DSH；意外退出后会在后台重新拉起 dsh web',
      'autorestart.descOff': '已关闭：DSH 退出后保持关闭，不会自动重启',
      'autorestart.inactive': '自动重启已开启，但守护进程当前未运行；可关闭后再打开开关重试',
      'autorestart.aria': '切换 DSH 意外退出后是否自动重启',
      'autorestart.restarts': '已自动重启 {n} 次',
      'autorestart.lastExit': '最近退出码 {code}',
      'notice.autoRestartOn.title': '已开启：DSH 意外退出后会自动重启',
      'notice.autoRestartOff.title': '已关闭：DSH 退出后不再自动重启',
      'notice.autoRestartFailed.title': '开启自动重启失败',
      'progress.autorestart': '正在配置 DSH 守护进程…',
      'audit.title': '已登录设备审计',
      'audit.subtitle':
        '手机入口成功登录的设备。同一 IP 同浏览器/系统合并；累计请求包含页面、资源与 API，不是登录次数。',
      'audit.refresh': '检测登录设备',
      'audit.refreshing': '正在读取服务器登录日志…',
      'audit.ready': '登录审计已启用',
      'audit.notReady': '登录审计未就绪',
      'audit.empty': '还没有检测到通过手机入口登录的设备。',
      'audit.deviceCount': '共 {n} 台',
      'audit.onlineCount': '{n} 台在线',
      'audit.unknownCount': '{n} 台新设备待确认',
      'audit.newBadge': '新设备',
      'audit.trustedBadge': '可信设备',
      'audit.online': '在线',
      'audit.offline': '离线',
      'audit.trust': '标为可信',
      'audit.untrust': '取消可信',
      'audit.lastSeen': '最近活动',
      'audit.firstSeen': '首次发现',
      'audit.requests': '累计请求',
      'audit.ip': '来源 IP',
      'audit.unknownWarning': '发现 {n} 台未确认设备。若其中有你不认识的设备，请立即更换密码并下线全部设备。',
      'audit.unknownInline': '{n} 台新设备待确认；若不是你本人，请更换密码并下线全部设备。',
      'audit.note':
        '可信标记只保存在本机，用于区分新设备提醒。「累计请求」统计页面、插件资源、API 等所有成功请求，不是登录次数；要立即踢掉全部已登录设备，请更换密码并轮换会话凭据。',
      'audit.deployHint':
        '服务器还没有登录审计日志。部署只更新 Caddy 片段并平滑重载，不更换密码，也不会断开现有登录。',
      'audit.deploy': '部署登录检测',
      'audit.deploying': '正在部署登录检测…',
      'audit.deployed': '登录检测已部署，Caddy 已平滑重载。',
      'audit.deployFailed': '部署登录检测失败',
      'audit.loadFailed': '读取登录设备失败',
      'audit.newDeviceNotice': '发现新的未确认设备：{label} · {ip}',
      'audit.trustedNotice': '已标为可信设备',
      'audit.untrustedNotice': '已取消该设备的可信标记',
      'audit.revoke': '更换密码并下线全部设备',
      'audit.failedTitle': '失败登录尝试',
      'audit.failBlocked': '{n} 次错误尝试已被密码拦截',
      'audit.failSources': '{n} 个来源',
      'audit.moreFailures': '其余 {n} 个来源保留在自动清理记录中',
      'audit.about': '名单与统计说明',
      'audit.failedSummary': '{n} 次失败尝试',
      'audit.suspiciousSummary': '{n} 个来源高频失败',
      'audit.burst': '高频失败',
      'audit.failedAttempts': '{n} 次尝试',
      'audit.failuresNote':
        '公网扫描器常会尝试猜密码，Caddy 已返回 401 拒绝；这里只记录，不保存输入的密码，也不自动限速或封禁。',
      'audit.suspiciousWarning':
        '检测到 {n} 个来源各失败至少 {threshold} 次，可能有人在猜密码。请确认密码强度并考虑更换密码。',
      'audit.forget': '忘记记录',
      'audit.forgetActiveHint': '在线设备下次请求日志时会重新出现；忘记只删除本机记录，不会让设备下线。',
      'audit.forgotten': '已从本机审计名单移除记录',
      'audit.forgetFailed': '移除审计记录失败',
      'audit.retention': '自动清理：设备记录保留 90 天、最多 200 台；失败来源保留 7 天、最多 100 个。',
      'audit.failuresEmpty': '尚未观察到 401 失败登录尝试。',
      'progress.auditTrust': '正在保存设备可信标记…',
      'progress.auditDeploy': '正在部署登录检测…',
      'action.check': '检测连接',
      'action.checking': '检测中…',
      'action.stop': '断开隧道',
      'action.stopping': '断开中…',
      'action.stopConfirm': '断开后手机将立即失去访问，之后可重新开通恢复。',
      'action.rotate': '更换密码',
      'action.hideRotate': '收起',
      'action.trust': '加入信任列表',
      'action.open': '打开入口',
      'rotate.title': '更换登录密码',
      'rotate.desc': '必须设置与旧密码不同的新密码。提交后旧密码、旧 cookie 与已登录设备全部失效。',
      'rotate.newPassword': '新密码（至少 8 位）',
      'rotate.newPasswordPlaceholder': '输入新的手机登录密码',
      'rotate.userLabel': '新用户名（可选）',
      'rotate.userPlaceholder': '留空保持当前用户名',
      'rotate.submit': '更换密码并下线旧设备',
      'rotate.submitting': '正在更换…',
      'rotate.cancel': '取消',
      'phone.title': '模拟真机',
      'phone.live': '真实页面 · 可交互',
      'phone.caption': '连接后显示本机真实 DSH；未开通时登录表单为模拟预览。点地址栏查看连接详情。',
      'phone.liveActualTitle': '本机真实 DSH 页面',
      'phone.liveLoading': '正在加载真实 DSH 页面…',
      'phone.loginTitle': '需要登录',
      'phone.loginSubtitle': '此入口受密码保护',
      'phone.username': '用户名',
      'phone.password': '密码',
      'phone.autoPassword': '自动生成',
      'phone.waiting': '等待开通',
      'phone.httpNote': 'HTTP 明文 · 仅建议可信网络',
      'phone.httpsNote': 'HTTPS · 证书由 Caddy 管理',
      'phone.busyTitle': '正在建立安全通道',
      'phone.busyDesc': '安装 Caddy、写入门禁、建立反向隧道',
      'phone.busyStep1': '安装或检查 Caddy',
      'phone.busyStep2': '生成密码哈希与会话',
      'phone.busyStep3': '启动反向 SSH 隧道',
      'phone.offlineTitle': '手机入口暂时离线',
      'phone.offlineDesc': '在电脑上启动 dsh web，隧道会自动重连。',
      'phone.pendingUpdate': '配置有修改，开通后生效',
      'phone.connectedPill': '已通过你的服务器连接',
      'phone.headline': '在手机上，继续用 DSH。',
      'phone.subhead': '会话、工作区和工具都在你的电脑上运行。',
      'phone.suggestion1': '继续会话',
      'phone.suggestion2': '新建对话',
      'phone.composer': '给 DSH 发消息…',
      'phone.authAria': '手机登录预览',
      'phone.connectedAria': '手机上的 DSH 已连接',
      'phone.offlineAria': '手机入口离线',
      'phone.busyAria': '正在开通手机访问',
      'phone.simulated': '交互演示',
      'phone.enableAndLogin': '开通并登录',
      'phone.applyUpdate': '更新并登录',
      'phone.fillServerFirst': '填写服务器后开通',
      'phone.usernameAria': '虚拟手机用户名',
      'phone.passwordAria': '虚拟手机密码',
      'phone.sendAria': '发送演示消息',
      'phone.connectionDetails': '连接详情',
      'phone.close': '关闭',
      'phone.back': '返回',
      'phone.newTitle': '新对话',
      'phone.sampleTitle': '示例会话',
      'phone.sampleUser': '帮我看看这台电脑上的 DSH。',
      'phone.sampleReply': '这是虚拟手机的示例会话。继续输入，可以体验交互演示。',
      'phone.demoReply':
        '交互演示：这条消息只显示在虚拟手机里，没有发送到真实 DSH。点「连接详情 → 打开真实入口」可进入真实会话。',
      'phone.demoNotice': '交互演示 · 消息不会离开这个面板',
      'phone.newEmptyTitle': '有什么可以帮你？',
      'phone.newEmptyDesc': '输入一句话，点击发送体验交互。',
      'phone.composerAria': '虚拟手机消息输入框',
      'phone.openReal': '打开真实入口',
      'phone.reconnect': '重新检测连接',
      'phone.sheetEntry': '手机入口',
      'phone.sheetUser': '登录用户',
      'phone.sheetTransport': '访问方式',
      'phone.sheetDemoNote': '连接后屏幕加载本机真实 DSH；在其中的操作会影响本机会话。',
    }

    const EN = {
      entry: 'Remote Access',
      kicker: 'DSH CONTROL PANEL',
      title: 'Remote Access',
      subtitle:
        'Bring the DSH running on this computer to your phone. Enter your server once; the panel handles the rest.',
      refresh: 'Refresh',
      loading: 'Loading status',
      loadErrorTitle: 'Panel status is unavailable',
      loadErrorHint: 'Make sure DSH is running, then try again.',
      retry: 'Retry',
      'status.connected': 'Phone entry connected',
      'status.reconnecting': 'Tunnel reconnecting',
      'status.stopped': 'Tunnel stopped',
      'status.autostartOff': 'Autostart off',
      'status.idle': 'Not enabled yet',
      'guide.title': 'Three steps',
      'guide.step1.title': 'Prepare a server',
      'guide.step1.desc': 'Debian or Ubuntu; root key-only SSH; open ports 22, 80 and 443.',
      'guide.step2.title': 'Fill in and enable',
      'guide.step2.desc': 'Enter the VPS and login details, then click Enable phone access once.',
      'guide.step3.title': 'Open on your phone',
      'guide.step3.desc': 'Sign in with the URL and credentials shown here and continue using DSH.',
      'form.title': 'Connect your own server',
      'form.configuredTag': 'Configured · edit and reapply',
      'form.vpsLabel': 'Server address',
      'form.vpsPlaceholder': 'VPS public IP or hostname',
      'form.vpsHint': 'This DSH connects outbound to it',
      'form.sshUserLabel': 'SSH user',
      'form.sshPortLabel': 'SSH port',
      'form.keyLabel': 'SSH private key path',
      'form.keyPlaceholder': 'Leave empty for ~/.ssh/id_ed25519',
      'form.keyHint': 'Used only on this machine; never uploaded',
      'form.domainLabel': 'Domain (optional)',
      'form.domainPlaceholder': 'e.g. dsh.example.com',
      'form.domainHint': 'Adds HTTPS automatically; empty uses IP + HTTP',
      'form.userLabel': 'Phone username',
      'form.passwordLabel': 'Phone password',
      'form.passwordPlaceholderNew': 'Leave empty to generate a 16-character password',
      'form.passwordPlaceholderExisting': 'Leave empty to keep the current password',
      'form.passwordHint': 'At least 8 characters; never stored in plaintext',
      'form.showPassword': 'Show password',
      'form.hidePassword': 'Hide password',
      'form.submit': 'Enable phone access',
      'form.resubmit': 'Update and reapply',
      'form.busy': 'Configuring…',
      'form.securityNote':
        'Submitted locally only while this panel is open. The password goes through SSH stdin to Caddy to generate its hash.',
      'detect.title': 'Auto-detect configuration',
      'detect.rerun': 'Check again',
      'detect.compactChecking': 'Checking this computer and server…',
      'detect.localReady': 'This computer is ready; SSH and key details are filled automatically',
      'onboard.requirements': 'Prepare a Debian / Ubuntu VPS with root key-only SSH and ports 22 and 80 open',
      'edit.open': 'Edit server configuration',
      'edit.close': 'Hide server configuration',
      'advanced.runtime': 'Autostart & watchdog',
      'advanced.details': 'Technical details',
      'detect.checking': 'Checking…',
      'detect.ssh': 'Local SSH',
      'detect.sshReady': 'OpenSSH is ready',
      'detect.sshMissing': 'ssh client not found',
      'detect.sshMissingHint': 'Install the OpenSSH client, then check again',
      'detect.key': 'Local key',
      'detect.keyFound': 'Local key found',
      'detect.keyMissing': 'No common key found',
      'detect.keyMissingHint': 'Generate an SSH key and add it to root authorized_keys first',
      'detect.keyCustomMissing': 'The entered private key path does not exist',
      'detect.login': 'Key-only SSH',
      'detect.loginPending': 'Enter a server to check automatically',
      'detect.loginOk': 'Passwordless SSH passed',
      'detect.nonRoot': 'Connected, but the user is not root',
      'detect.nonRootHint': 'Installing Caddy requires root; enable root key login on the server',
      'detect.tcpFail': 'SSH port is unreachable',
      'detect.tcpFailHint': 'Check the server address, SSH port and port 22 in the firewall',
      'detect.authFail': 'Key authentication failed',
      'detect.authFailHint':
        'Make sure this computer’s .pub is in root authorized_keys and the key path is correct',
      'detect.timeout': 'SSH check timed out',
      'detect.sshFail': 'SSH check failed',
      'detect.os': 'Server OS',
      'detect.osUnknown': 'Waiting for SSH',
      'detect.rootReady': 'root access confirmed',
      'detect.waiting': 'Waiting',
      'detect.caddy': 'Server Caddy',
      'detect.caddyReady': 'Installed',
      'detect.caddyMissing': 'Install on first setup',
      'detect.tunnel': 'Tunnel port',
      'detect.tunnelListening': 'Listening',
      'detect.tunnelIdle': 'Not listening yet',
      'detect.trust': 'Planned host trust',
      'detect.trustOk': 'Entry is trusted',
      'detect.trustAuto': 'Added automatically on setup',
      'detect.trustManual': 'Configure manually',
      'detect.trustPending': 'Enter an endpoint to check',
      'detect.dsh': 'Local DSH',
      'detect.dshReady': 'Service ready',
      'detect.localPortMismatch':
        'Actual port differs from plugin localPort; the tunnel would target the wrong port',
      'validate.vps': 'Enter the server public IP or hostname first',
      'validate.sshUser': 'Enter an SSH user',
      'validate.sshPort': 'SSH port must be between 1 and 65535',
      'validate.password': 'Password must be at least 8 characters',
      'validate.passwordUser': 'Username allows letters, digits, dot, underscore and hyphen, 1–32 characters',
      'progress.setup': 'Enabling phone access…',
      'progress.setupHint':
        'The first run installs Caddy on your server and may take a minute. Keep this page open.',
      'progress.status': 'Checking the tunnel and server port…',
      'progress.stop': 'Stopping the tunnel…',
      'progress.rotate': 'Rotating password and credentials…',
      'progress.trust': 'Updating DSH trusted hosts…',
      'progress.autostart': 'Saving autostart preference…',
      'notice.setupGenerated.title': 'Phone access is ready — save the generated password',
      'notice.setupUpdated.title': 'Phone access updated',
      'notice.setupFailed.title': 'Setup did not finish',
      'notice.rotateOk.title': 'Password changed',
      'notice.rotateFailed.title': 'Password change did not finish',
      'notice.stopStopped.title': 'Tunnel stopped',
      'notice.stopNone.title': 'No running tunnel to stop',
      'notice.trustOk.title': 'Phone entry added to DSH trusted hosts',
      'notice.trustFailed.title': 'Could not update trusted hosts',
      'notice.requestFailed.title': 'Request failed',
      'notice.trustAutoFailed':
        'Setup succeeded, but the entry must be added to connection.trustedHosts manually before it can be used.',
      'notice.loadFailed': 'Could not read panel state. Try again.',
      'notice.unknown': 'Something went wrong. Try again.',
      'notice.rotateRequired': 'Enter a new password of at least 8 characters first.',
      'notice.autoStartOn.title': 'Autostart enabled for the next DSH launch',
      'notice.autoStartOff.title': 'Autostart disabled for the next DSH launch',
      'notice.autoStartFailed.title': 'Could not update autostart',
      'notice.setupPartial.title':
        'Server configured but the tunnel is not ready yet. Save this password now; use Check connection or wait for auto-reconnect.',
      'result.entryLabel': 'Phone URL',
      'result.userLabel': 'Username',
      'result.passwordLabel': 'Generated password',
      'result.passwordOnce': 'Shown once. Save it to your password manager now.',
      'result.copy': 'Copy',
      'result.copied': 'Copied',
      'result.close': 'Dismiss',
      'result.open': 'Open URL',
      'result.autoTrusted': 'Added to DSH trusted hosts — your phone can connect now.',
      'result.manualTrust': 'Add the phone entry to connection.trustedHosts on the host.',
      'result.rotateDone': 'The new password is active; old credentials and signed-in devices are revoked.',
      'current.title': 'Current connection',
      'current.notConfigured':
        'Not configured yet. Fill in the server details above and click Enable phone access once.',
      'current.tunnel': 'Tunnel process',
      'current.tunnelAlive': 'Running',
      'current.tunnelDown': 'Not running',
      'current.tunnelStopped': 'Stopped manually',
      'current.tunnelPaused': 'Autostart off',
      'current.port': 'Server loopback port',
      'current.portListening': 'Listening',
      'current.portAbsent': 'Not detected',
      'current.portUnknown': 'Not checked',
      'current.portChecking': 'Checking',
      'current.trust': 'Host trust',
      'current.trusted': 'Trusted',
      'current.untrusted': 'Not added',
      'current.trustUnknown': 'Configure manually',
      'current.entry': 'Phone URL',
      'current.entryLegacy':
        'The legacy key URL is hidden here. Re-run setup in password mode with the agent tool.',
      'current.user': 'Login user',
      'current.transport': 'Transport',
      'current.transportHttps': 'HTTPS · encrypted',
      'current.transportHttp': 'HTTP · trusted networks only',
      'current.httpWarning':
        'This entry uses plain HTTP and suits trusted networks only. For long-term internet use, edit the server configuration below and add a domain to enable HTTPS.',
      'current.lastSetup': 'Last enabled',
      'current.lastRotate': 'Last rotated',
      'current.never': 'None yet',
      'current.notes': 'Check notes',
      'autostart.label': 'Auto-connect when DSH starts',
      'autostart.descOn': 'On: the next DSH launch brings the tunnel up automatically',
      'autostart.descOff':
        'Off: the next DSH launch stays disconnected; the current tunnel is unchanged and can be stopped manually',
      'autostart.aria': 'Toggle auto-connect on DSH start',
      'autorestart.label': 'Restart DSH after it exits',
      'autorestart.descOn':
        'A watchdog is monitoring this DSH; after an unexpected exit it relaunches dsh web in the background',
      'autorestart.descOff': 'Off: when DSH exits it stays closed and is not restarted automatically',
      'autorestart.inactive':
        'Autostart is on, but the watchdog is not running; turn the switch off and on to retry',
      'autorestart.aria': 'Toggle automatic restart after an unexpected DSH exit',
      'autorestart.restarts': 'Automatically restarted {n} times',
      'autorestart.lastExit': 'Last exit code {code}',
      'notice.autoRestartOn.title': 'Enabled: DSH restarts automatically after an unexpected exit',
      'notice.autoRestartOff.title': 'Disabled: DSH stays closed after exit',
      'notice.autoRestartFailed.title': 'Could not enable automatic restart',
      'progress.autorestart': 'Configuring the DSH watchdog…',
      'audit.title': 'Signed-in devices',
      'audit.subtitle':
        'Devices signed in through the phone entry. Same-IP browser/OS families merge; total requests includes pages, assets and APIs — not sign-ins.',
      'audit.refresh': 'Scan signed-in devices',
      'audit.refreshing': 'Reading server access logs…',
      'audit.ready': 'Login audit active',
      'audit.notReady': 'Login audit not ready',
      'audit.empty': 'No device has signed in through the phone entry yet.',
      'audit.deviceCount': '{n} devices',
      'audit.onlineCount': '{n} online',
      'audit.unknownCount': '{n} new devices to confirm',
      'audit.newBadge': 'New device',
      'audit.trustedBadge': 'Trusted',
      'audit.online': 'Online',
      'audit.offline': 'Offline',
      'audit.trust': 'Mark as trusted',
      'audit.untrust': 'Remove trust',
      'audit.lastSeen': 'Last active',
      'audit.firstSeen': 'First seen',
      'audit.requests': 'Total requests',
      'audit.ip': 'Source IP',
      'audit.unknownWarning':
        '{n} unconfirmed devices found. If any device is unfamiliar, change the password immediately to sign out every device.',
      'audit.unknownInline':
        '{n} new device(s) to confirm. If they are not yours, change the password and sign out every device.',
      'audit.note':
        'Trusted marks are stored only on this computer for new-device alerts. Total requests counts every successful page, asset and API request, not sign-ins. To force every signed-in device offline, rotate the password and session credential.',
      'audit.deployHint':
        'The server has no login audit log yet. Deploying only updates the Caddy snippet with a graceful reload; it keeps the password and current sign-ins.',
      'audit.deploy': 'Deploy login audit',
      'audit.deploying': 'Deploying login audit…',
      'audit.deployed': 'Login audit deployed and Caddy reloaded gracefully.',
      'audit.deployFailed': 'Could not deploy login audit',
      'audit.loadFailed': 'Could not read signed-in devices',
      'audit.newDeviceNotice': 'New unconfirmed device: {label} · {ip}',
      'audit.trustedNotice': 'Marked as a trusted device',
      'audit.untrustedNotice': 'Trusted mark removed',
      'audit.revoke': 'Change password and sign out every device',
      'audit.failedTitle': 'Failed sign-in attempts',
      'audit.failBlocked': '{n} wrong attempts already blocked by the password',
      'audit.failSources': '{n} sources',
      'audit.moreFailures': '{n} more sources remain in the auto-cleaned record',
      'audit.about': 'About this list and its counts',
      'audit.failedSummary': '{n} failed attempts',
      'audit.suspiciousSummary': '{n} high-frequency sources',
      'audit.burst': 'High-frequency failures',
      'audit.failedAttempts': '{n} attempts',
      'audit.failuresNote':
        'Public scanners often guess passwords; Caddy rejects them with 401. This only records attempts, never entered passwords, without automatic rate limiting or banning.',
      'audit.suspiciousWarning':
        '{n} sources each failed at least {threshold} times; someone may be guessing passwords. Verify password strength and consider rotating it.',
      'audit.forget': 'Forget record',
      'audit.forgetActiveHint':
        'An online device will reappear on its next logged request; forgetting only removes the local record and does not sign the device out.',
      'audit.forgotten': 'Removed the record from this computer’s audit list',
      'audit.forgetFailed': 'Could not remove audit record',
      'audit.retention':
        'Automatic cleanup: device records kept 90 days (max 200); failure sources kept 7 days (max 100).',
      'audit.failuresEmpty': 'No 401 failed sign-in attempts observed yet.',
      'progress.auditTrust': 'Saving device trust…',
      'progress.auditDeploy': 'Deploying login audit…',
      'action.check': 'Check connection',
      'action.checking': 'Checking…',
      'action.stop': 'Stop tunnel',
      'action.stopping': 'Stopping…',
      'action.stopConfirm': 'Phone access ends immediately. Reapply later to restore it.',
      'action.rotate': 'Change password',
      'action.hideRotate': 'Collapse',
      'action.trust': 'Add to trusted hosts',
      'action.open': 'Open URL',
      'rotate.title': 'Change login password',
      'rotate.desc':
        'Choose a new password different from the old one. Old credentials, cookies and signed-in devices are revoked on submit.',
      'rotate.newPassword': 'New password (8+ characters)',
      'rotate.newPasswordPlaceholder': 'Enter a new phone password',
      'rotate.userLabel': 'New username (optional)',
      'rotate.userPlaceholder': 'Leave empty to keep the current username',
      'rotate.submit': 'Change password and sign out devices',
      'rotate.submitting': 'Rotating…',
      'rotate.cancel': 'Cancel',
      'phone.title': 'Device lab',
      'phone.live': 'Real page · Interactive',
      'phone.caption':
        'Connected shows the real local DSH; before setup the sign-in form is a preview. Click the address bar for connection details.',
      'phone.liveActualTitle': 'Real local DSH page',
      'phone.liveLoading': 'Loading the real DSH page…',
      'phone.loginTitle': 'Sign in required',
      'phone.loginSubtitle': 'This entry is protected by a password',
      'phone.username': 'Username',
      'phone.password': 'Password',
      'phone.autoPassword': 'Auto-generated',
      'phone.waiting': 'Not enabled yet',
      'phone.httpNote': 'Plain HTTP · trusted networks only',
      'phone.httpsNote': 'HTTPS · Caddy-managed certificate',
      'phone.busyTitle': 'Building a secure path',
      'phone.busyDesc': 'Installing Caddy, configuring the gate, opening the tunnel',
      'phone.busyStep1': 'Install or check Caddy',
      'phone.busyStep2': 'Hash password and create session',
      'phone.busyStep3': 'Start the reverse SSH tunnel',
      'phone.offlineTitle': 'Phone entry is offline',
      'phone.offlineDesc': 'Start dsh web on this computer; the tunnel reconnects automatically.',
      'phone.pendingUpdate': 'Changes take effect after applying',
      'phone.connectedPill': 'Connected through your server',
      'phone.headline': 'Your DSH, now in your pocket.',
      'phone.subhead': 'Sessions, workspaces and tools keep running on your computer.',
      'phone.suggestion1': 'Continue session',
      'phone.suggestion2': 'New session',
      'phone.composer': 'Message DSH…',
      'phone.authAria': 'phone sign-in preview',
      'phone.connectedAria': 'DSH connected on phone',
      'phone.offlineAria': 'phone entry offline',
      'phone.busyAria': 'enabling phone access',
      'phone.simulated': 'Interactive demo',
      'phone.enableAndLogin': 'Enable and sign in',
      'phone.applyUpdate': 'Update and sign in',
      'phone.fillServerFirst': 'Enter a server first',
      'phone.usernameAria': 'Virtual phone username',
      'phone.passwordAria': 'Virtual phone password',
      'phone.sendAria': 'Send demo message',
      'phone.connectionDetails': 'Connection details',
      'phone.close': 'Close',
      'phone.back': 'Back',
      'phone.newTitle': 'New session',
      'phone.sampleTitle': 'Sample session',
      'phone.sampleUser': 'Help me look at DSH on this computer.',
      'phone.sampleReply':
        'This is the virtual phone sample conversation. Keep typing to try the interactive demo.',
      'phone.demoReply':
        'Interactive demo: this message stays in the virtual phone and is not sent to real DSH. Open Connection details → Open real entry for a real session.',
      'phone.demoNotice': 'Interactive demo · messages never leave this panel',
      'phone.newEmptyTitle': 'What can I help with?',
      'phone.newEmptyDesc': 'Type a message and tap send to try the interaction.',
      'phone.composerAria': 'Virtual phone message input',
      'phone.openReal': 'Open real entry',
      'phone.reconnect': 'Recheck connection',
      'phone.sheetEntry': 'Phone URL',
      'phone.sheetUser': 'Login user',
      'phone.sheetTransport': 'Transport',
      'phone.sheetDemoNote':
        'When connected, this screen loads the real local DSH; actions inside affect the local session.',
    }

    const COPY = { zh: ZH, en: EN }
    // 三款纯 CSS 真机样本。rim 为金属/玻璃总边（逻辑 px），屏幕内容仍按设备逻辑视口 w×h 渲染；
    // inner 圆角由 outer−rim 推导，保证外 R、玻璃 R 与屏幕 R 同心。keys 为外凸侧键位置（frame 坐标）。
    const DEVICES = [
      {
        id: 'iphone18promax',
        label: 'iPhone 18 Pro Max',
        tabLabel: 'iPhone 18 Pro Max',
        os: 'ios',
        osName: 'iOS 27',
        display: '6.9″ OLED · 2868 × 1320',
        w: 440,
        h: 956,
        scale: 0.52,
        rim: 11,
        outer: 68,
        cutout: 'island',
        cutoutW: 96,
        cutoutH: 28,
        cutoutTop: 9,
        cutoutR: 14,
        keys: [
          { side: 'left', top: 124, height: 24 },
          { side: 'left', top: 156, height: 38 },
          { side: 'left', top: 200, height: 38 },
          { side: 'right', top: 170, height: 64 },
          { side: 'right', top: 274, height: 26 },
        ],
      },
      {
        id: 'xiaomi18promax',
        label: '小米 18 Pro Max',
        tabLabel: '小米 18 Pro Max',
        os: 'android',
        osName: 'Android 17 · 澎湃OS 4',
        display: '6.9″ LTPO · 2624 × 1208',
        w: 436,
        h: 947,
        scale: 0.52,
        rim: 9,
        outer: 48,
        cutout: 'punch',
        cutoutW: 12,
        cutoutH: 12,
        cutoutTop: 10,
        keys: [
          { side: 'left', top: 150, height: 64 },
          { side: 'right', top: 236, height: 42 },
          { side: 'right', top: 292, height: 24 },
        ],
      },
      {
        id: 'mate90promax',
        label: '华为 Mate 90 Pro Max',
        tabLabel: 'Mate 90 Pro Max',
        os: 'harmony',
        osName: 'HarmonyOS 7.0',
        display: '6.9″ 双层 OLED · 2848 × 1320',
        w: 438,
        h: 945,
        scale: 0.52,
        rim: 10,
        outer: 54,
        cutout: 'punch',
        cutoutW: 13,
        cutoutH: 13,
        cutoutTop: 10,
        keys: [
          { side: 'left', top: 156, height: 68 },
          { side: 'right', top: 240, height: 44 },
        ],
      },
    ]
    // 三机共用同一 stage 尺寸（取最大外框并留 2px 侧键余量），切换时预览卡不跳动。
    const PHONE_STAGE_W = Math.ceil(Math.max(...DEVICES.map((d) => (d.w + d.rim * 2) * d.scale))) + 4
    const PHONE_STAGE_H = Math.ceil(Math.max(...DEVICES.map((d) => (d.h + d.rim * 2) * d.scale))) + 4

    const ICONS = {
      remote: ['M3 5h12v8H3z', 'M7 19h5M9.5 13v6', 'M20 7h1.5v10H20z', 'M20 7v10'],
      refresh: ['M20 11a8 8 0 10-2.3 6.3', 'M20 4v7h-7'],
      copy: ['M9 9h10v10H9z', 'M5 15V5h10'],
      check: ['M5 12l4 4L19 6'],
      close: ['M6 6l12 12M18 6L6 18'],
      lock: ['M6 10h12v10H6z', 'M8 10V7a4 4 0 018 0v3'],
      eye: [
        'M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z',
        'M12 9.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z',
      ],
      eyeOff: [
        'M3 3l18 18',
        'M10.6 6.2A11 11 0 0112 6c6.4 0 10 6 10 6a17 17 0 01-3 3.7M6.2 7.4A17 17 0 002 12s3.6 6.5 10 6.5a11 11 0 004-.7',
      ],
      play: ['M8 5l11 7-11 7z'],
      stop: ['M7 7h10v10H7z'],
      key: ['M14.5 8a4.5 4.5 0 10-3.8 4.4L4 19v2h3v-2h2v-2h2l1-1a4.5 4.5 0 012.5-8z'],
      server: ['M4 4h16v6H4zM4 14h16v6H4z', 'M8 7h.01M8 17h.01'],
      shield: ['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', 'M8.5 12l2.3 2.3 4.7-4.8'],
      offline: ['M9 7V3M15 7V3M7 7h10v4a5 5 0 01-5 5 5 5 0 01-5-5z', 'M4 4l16 16'],
      alert: ['M12 4l9 16H3z', 'M12 10v4', 'M12 17h.01'],
      info: ['M12 3a9 9 0 100 18 9 9 0 000-18z', 'M12 11v5', 'M12 8h.01'],
      checkCircle: ['M12 3a9 9 0 100 18 9 9 0 000-18z', 'M8 12l2.7 2.7L16 9'],
      external: ['M7 17L17 7', 'M8 7h9v9'],
      chevron: ['M7 10l5 5 5-5'],
      send: ['M5 12l14-7-4 14-4-5-6-2z'],
      spark: ['M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z'],
      phone: ['M7 2.5h10a2 2 0 012 2v15a2 2 0 01-2 2H7a2 2 0 01-2-2v-15a2 2 0 012-2z', 'M10 18h4'],
      menu: ['M4 7h16M4 12h16M4 17h16'],
      arrow: ['M5 12h14M13 6l6 6-6 6'],
      back: ['M15 5l-7 7 7 7'],
      wifi: ['M3 9a14 14 0 0118 0', 'M6.5 12.5a9 9 0 0111 0', 'M10 16a3.5 3.5 0 014 0', 'M12 19h.01'],
    }

    const STYLE = `
.dra-page{height:100%;min-height:0;overflow:auto;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);box-sizing:border-box}
.dra-page *{box-sizing:border-box}
.dra-shell{max-width:1360px;margin:0 auto;padding:clamp(24px,3.6vw,46px) clamp(18px,3.2vw,40px) 64px}
.dra-head{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;margin-bottom:24px}
.dra-head-main{display:flex;align-items:flex-start;gap:15px;min-width:0}
.dra-mark{width:48px;height:48px;border-radius:14px;flex:none;display:grid;place-items:center;color:#fff;background:linear-gradient(145deg,#2563eb,#0ea5e9);box-shadow:0 10px 26px color-mix(in srgb,var(--dsw-alias-brand-primary) 24%,transparent)}
.dra-mark svg{display:block}
.dra-kicker{font-size:11px;line-height:1;letter-spacing:.12em;font-weight:500;color:var(--dsw-alias-brand-primary);margin:3px 0 7px}
.dra-title{font-size:clamp(25px,2.4vw,31px);line-height:1.15;font-weight:500;letter-spacing:-.02em;margin:0}
.dra-subtitle{font-size:13px;line-height:1.65;color:var(--dsw-alias-label-secondary);margin:7px 0 0;max-width:670px}
.dra-head-side{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:8px;flex:none;padding-top:5px}
.dra-pill{display:inline-flex;align-items:center;gap:7px;height:30px;padding:0 12px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);font-size:12px;font-weight:500;white-space:nowrap}
.dra-dot{width:7px;height:7px;border-radius:50%;flex:none;background:var(--dsw-alias-state-idle-primary)}
.dra-pill.is-ok .dra-dot{background:var(--dsw-alias-state-success-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-state-success-primary) 16%,transparent)}
.dra-pill.is-warn .dra-dot{background:var(--dsw-alias-state-warn-primary)}
.dra-pill.is-error .dra-dot{background:var(--dsw-alias-state-error-primary)}
.dra-icon-btn{width:32px;height:32px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);display:grid;place-items:center;cursor:pointer;padding:0;transition:border-color .15s,color .15s,background .15s}
.dra-icon-btn:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}
.dra-icon-btn:disabled{opacity:.55;cursor:default}
.dra-startup-toggle{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 6px 0 10px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;font-weight:500;line-height:1;white-space:nowrap;cursor:pointer;transition:border-color .15s,color .15s,background .15s}
.dra-startup-toggle>svg{flex:none}
.dra-startup-toggle:hover{border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary)}
.dra-startup-toggle:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dra-startup-toggle:disabled{opacity:.55;cursor:default}
.dra-startup-toggle.is-on{color:var(--dsw-alias-label-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 30%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 7%,var(--dsw-alias-bg-layer-1))}
.dra-startup-toggle.is-on>svg{color:var(--dsw-alias-state-success-primary)}
.dra-startup-knob{position:relative;width:28px;height:16px;border-radius:999px;background:var(--dsw-alias-border-l2);flex:none;transition:background .15s}
.dra-startup-knob i{position:absolute;top:2px;left:2px;width:12px;height:12px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(15,35,80,.2);transition:transform .15s}
.dra-startup-toggle.is-on .dra-startup-knob{background:var(--dsw-alias-state-success-primary)}
.dra-startup-toggle.is-on .dra-startup-knob i{transform:translateX(12px)}
.dra-icon-btn svg{display:block}
.dra-spin{animation:draSpin .9s linear infinite}
.dra-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(292px,354px);gap:26px;align-items:start}
.dra-main{display:flex;flex-direction:column;gap:16px;min-width:0}
.dra-card{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:16px}
.dra-guide{display:grid;grid-template-columns:auto minmax(0,1fr);gap:18px;align-items:center;padding:15px 18px}
.dra-guide-label{display:flex;align-items:center;gap:8px;padding-right:18px;border-right:1px solid var(--dsw-alias-border-l1);font-size:12px;font-weight:500;color:var(--dsw-alias-label-primary);white-space:nowrap;align-self:stretch}
.dra-guide-label svg{color:var(--dsw-alias-brand-primary)}
.dra-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.dra-step{display:flex;gap:9px;min-width:0;align-items:flex-start}
.dra-step-num{width:22px;height:22px;border-radius:8px;flex:none;display:grid;place-items:center;font-size:11px;font-weight:500;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,var(--dsw-alias-bg-layer-2))}
.dra-step-title{font-size:12.5px;line-height:1.35;font-weight:500;margin:2px 0 3px}
.dra-step-desc{font-size:11.5px;line-height:1.55;color:var(--dsw-alias-label-secondary)}
.dra-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:16px}
.dra-card-title{font-size:16px;line-height:1.35;font-weight:500;margin:0}
.dra-card-sub{font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary);margin:4px 0 0}
.dra-tag{display:inline-flex;align-items:center;gap:5px;padding:4px 8px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 11%,transparent);color:var(--dsw-alias-state-success-primary);font-size:11px;font-weight:500;white-space:nowrap}
.dra-form-card{padding:clamp(18px,2.1vw,24px)}
.dra-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 14px}
.dra-field{display:flex;flex-direction:column;min-width:0}
.dra-field.span2{grid-column:1/-1}
.dra-label{font-size:12px;font-weight:500;color:var(--dsw-alias-label-primary);margin-bottom:6px;display:flex;align-items:center;gap:5px}
.dra-optional{font-weight:400;color:var(--dsw-alias-label-secondary);font-size:11px}
.dra-input{width:100%;height:38px;border-radius:10px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;padding:0 11px;outline:none;transition:border-color .15s,box-shadow .15s}
.dra-input::placeholder{color:var(--dsw-alias-label-secondary);opacity:.78}
.dra-input:hover{border-color:var(--dsw-alias-label-secondary)}
.dra-input:focus{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-brand-primary) 16%,transparent)}
.dra-input-wrap{position:relative}
.dra-input-wrap .dra-input{padding-right:42px}
.dra-eye{position:absolute;right:4px;top:4px;width:30px;height:30px;border:0;background:transparent;color:var(--dsw-alias-label-secondary);display:grid;place-items:center;border-radius:8px;cursor:pointer;padding:0}
.dra-eye:hover{color:var(--dsw-alias-label-primary)}
.dra-hint{font-size:11px;line-height:1.5;color:var(--dsw-alias-label-secondary);margin-top:5px}
.dra-form-foot{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:19px;padding-top:17px;border-top:1px solid var(--dsw-alias-border-l1)}
.dra-security-note{display:flex;align-items:flex-start;gap:7px;font-size:11px;line-height:1.55;color:var(--dsw-alias-label-secondary);max-width:440px}
.dra-security-note svg{flex:none;margin-top:1px;color:var(--dsw-alias-state-success-primary)}
.dra-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:38px;padding:0 15px;border-radius:10px;border:1px solid transparent;font:inherit;font-size:13px;font-weight:500;cursor:pointer;white-space:nowrap;transition:background .15s,border-color .15s,opacity .15s,transform .1s}
.dra-btn:active{transform:translateY(1px)}
.dra-btn:focus-visible,.dra-eye:focus-visible,.dra-icon-btn:focus-visible,.dra-device:focus-visible,.dra-link-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dra-btn:disabled{opacity:.58;cursor:default;transform:none}
.dra-btn svg{display:block}
.dra-btn-primary{background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}
.dra-btn-primary:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-brand-primary) 86%,var(--dsw-alias-label-primary))}
.dra-btn-secondary{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary)}
.dra-btn-secondary:hover:not(:disabled){border-color:var(--dsw-alias-label-secondary)}
.dra-btn-danger{background:transparent;border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 38%,var(--dsw-alias-border-l1));color:var(--dsw-alias-state-error-primary)}
.dra-btn-danger:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 9%,transparent)}
.dra-btn-sm{height:32px;padding:0 11px;font-size:12px;border-radius:9px}
.dra-notice{display:flex;align-items:flex-start;gap:10px;padding:12px 14px;border-radius:13px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);font-size:12.5px;line-height:1.55}
.dra-notice.is-success{border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 35%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 7%,var(--dsw-alias-bg-layer-1))}
.dra-notice.is-error{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 38%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 7%,var(--dsw-alias-bg-layer-1))}
.dra-notice.is-warn{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 38%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 7%,var(--dsw-alias-bg-layer-1))}
.dra-notice-icon{flex:none;margin-top:1px;color:var(--dsw-alias-brand-primary)}
.dra-notice.is-success .dra-notice-icon{color:var(--dsw-alias-state-success-primary)}
.dra-notice.is-error .dra-notice-icon{color:var(--dsw-alias-state-error-primary)}
.dra-notice.is-warn .dra-notice-icon{color:var(--dsw-alias-state-warn-primary)}
.dra-notice-body{flex:1;min-width:0}
.dra-notice-title{font-weight:500}
.dra-notice-text{color:var(--dsw-alias-label-secondary)}
.dra-notice-close{border:0;background:transparent;color:var(--dsw-alias-label-secondary);padding:3px;margin:-3px -3px 0 0;border-radius:6px;cursor:pointer;display:grid;place-items:center}
.dra-notice-close:hover{color:var(--dsw-alias-label-primary)}
.dra-result{padding:16px 18px;border-radius:16px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-success-primary) 38%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 7%,var(--dsw-alias-bg-layer-1));display:flex;flex-direction:column;gap:11px}
.dra-result-head{display:flex;align-items:flex-start;gap:10px}
.dra-result-icon{color:var(--dsw-alias-state-success-primary);flex:none;margin-top:1px}
.dra-result-title{font-size:13.5px;font-weight:500;line-height:1.45;flex:1}
.dra-result-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.dra-result-cell{padding:10px 12px;border-radius:11px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);min-width:0}
.dra-result-cell.span2{grid-column:1/-1}
.dra-result-key{font-size:11px;color:var(--dsw-alias-label-secondary);margin-bottom:4px}
.dra-result-val{font-size:13px;font-weight:500;display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}
.dra-result-val code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12.5px;overflow-wrap:anywhere;min-width:0}
.dra-secret{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:15px!important;letter-spacing:.045em;color:var(--dsw-alias-state-success-primary)}
.dra-link-btn{display:inline-flex;align-items:center;gap:4px;border:0;background:transparent;color:var(--dsw-alias-brand-primary);font:inherit;font-size:11.5px;font-weight:500;padding:4px 6px;border-radius:7px;cursor:pointer;text-decoration:none;white-space:nowrap}
.dra-link-btn:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent)}
.dra-result-note{display:flex;align-items:center;gap:6px;font-size:11.5px;color:var(--dsw-alias-label-secondary);line-height:1.55}
.dra-result-note svg{flex:none;color:var(--dsw-alias-state-success-primary)}
.dra-current{padding:clamp(18px,2.1vw,24px)}
.dra-autostart{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:11px 12px;border-radius:12px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);margin-bottom:14px}
.dra-autostart-copy{min-width:0}
.dra-autostart-title{font-size:12.5px;font-weight:500;line-height:1.4}
.dra-autostart-desc{font-size:11px;line-height:1.55;color:var(--dsw-alias-label-secondary);margin-top:2px}
.dra-switch{width:40px;height:24px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);position:relative;cursor:pointer;padding:0;flex:none;transition:background .18s,border-color .18s;touch-action:manipulation}
.dra-switch-thumb{position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:var(--dsw-alias-label-secondary);transition:transform .18s,background .18s}
.dra-switch.is-on{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary)}
.dra-switch.is-on.is-degraded{background:var(--dsw-alias-state-warn-primary);border-color:var(--dsw-alias-state-warn-primary)}
.dra-switch.is-on .dra-switch-thumb{transform:translateX(16px);background:var(--dsw-alias-bg-base)}
.dra-switch:disabled{opacity:.55;cursor:default}
.dra-switch:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dra-audit{padding:clamp(18px,2.1vw,24px)}
.dra-audit-head{margin-bottom:8px}
.dra-audit-head .dra-card-title{display:flex;align-items:center;gap:7px}
.dra-audit-head .dra-card-title svg{color:var(--dsw-alias-brand-primary)}
.dra-audit-state{display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);font-size:10.5px;line-height:1.3;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.dra-audit-state i{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-label-secondary)}
.dra-audit-state.is-ok{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 28%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,var(--dsw-alias-bg-layer-2))}
.dra-audit-state.is-ok i{background:var(--dsw-alias-state-success-primary)}
.dra-audit-state.is-warn{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 32%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 8%,var(--dsw-alias-bg-layer-2))}
.dra-audit-state.is-warn i{background:var(--dsw-alias-state-warn-primary)}
.dra-audit-sub{font-size:11.5px;line-height:1.65;color:var(--dsw-alias-label-secondary);margin:0 0 12px}
.dra-audit-hint{display:flex;align-items:flex-start;gap:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);border-radius:11px;padding:10px 12px;font-size:11.5px;line-height:1.6;color:var(--dsw-alias-label-secondary);margin-bottom:11px}
.dra-audit-hint.is-setup{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 30%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 7%,var(--dsw-alias-bg-layer-1))}
.dra-audit-hint svg{flex:none;margin-top:2px}
.dra-audit-stats{display:flex;flex-wrap:wrap;gap:7px;margin-bottom:11px}
.dra-audit-stats span{padding:4px 9px;border-radius:8px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);font-size:10.5px;line-height:1.3;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.dra-audit-stats .is-online{color:var(--dsw-alias-state-success-primary)}
.dra-audit-stats .is-new{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 28%,var(--dsw-alias-border-l1))}
.dra-audit-warning{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px 14px;padding:11px 12px;border-radius:12px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 32%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 7%,var(--dsw-alias-bg-layer-1));margin-bottom:12px}
.dra-audit-warning-copy{display:flex;align-items:flex-start;gap:8px;flex:1 1 260px;font-size:11.5px;line-height:1.6;color:var(--dsw-alias-state-error-primary)}
.dra-audit-warning-copy svg{flex:none;margin-top:2px}
.dra-audit-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px}
.dra-audit-spin{display:inline-block;width:12px;height:12px;border-radius:50%;border:1.5px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-brand-primary);animation:draSpin .8s linear infinite;flex:none}
.dra-audit-empty{display:flex;align-items:center;justify-content:center;gap:8px;padding:16px;border:1px dashed var(--dsw-alias-border-l2);border-radius:12px;font-size:11.5px;line-height:1.55;color:var(--dsw-alias-label-secondary);text-align:center}
.dra-audit-loading{margin-bottom:0}
.dra-audit-list{display:grid;gap:9px;margin-bottom:12px}
.dra-audit-device{padding:12px;border-radius:13px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);transition:border-color .15s,background .15s}
.dra-audit-device.is-new{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 34%,var(--dsw-alias-border-l2));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 4%,var(--dsw-alias-bg-layer-2))}
.dra-audit-device.is-online{border-left:3px solid var(--dsw-alias-state-success-primary)}
.dra-audit-device.is-new.is-online{border-left-color:var(--dsw-alias-state-warn-primary)}
.dra-audit-device-head{display:flex;align-items:flex-start;gap:10px}
.dra-audit-avatar{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;flex:none;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary)}
.dra-audit-who{flex:1;min-width:0}
.dra-audit-name{font-size:12.5px;font-weight:500;line-height:1.45;overflow-wrap:anywhere}
.dra-audit-badges{display:flex;flex-wrap:wrap;gap:5px;margin-top:4px}
.dra-audit-badge{display:inline-flex;align-items:center;gap:4px;padding:2px 6px;border-radius:6px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);font-size:9.5px;line-height:1.4;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.dra-audit-badge i{width:5px;height:5px;border-radius:50%;background:currentColor}
.dra-audit-badge svg{display:block}
.dra-audit-badge.is-on,.dra-audit-badge.is-trusted{color:var(--dsw-alias-state-success-primary)}
.dra-audit-badge.is-new{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 30%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 7%,var(--dsw-alias-bg-layer-1))}
.dra-audit-trust{flex:none;height:27px;padding:0 9px;font-size:10.5px}
.dra-audit-facts{display:grid;grid-template-columns:minmax(0,1.4fr) repeat(3,minmax(0,1fr));gap:8px 12px;margin-top:11px;padding-top:10px;border-top:1px solid var(--dsw-alias-border-l1)}
.dra-audit-facts>div{display:flex;flex-direction:column;gap:2px;min-width:0}
.dra-audit-facts span{font-size:9.5px;line-height:1.4;color:var(--dsw-alias-label-secondary)}
.dra-audit-facts strong,.dra-audit-facts code{font-size:10.5px;line-height:1.45;font-weight:500;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.dra-audit-facts code,.dra-audit-path code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.dra-audit-path{margin-top:8px;padding:5px 7px;border-radius:7px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);font-size:9.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dra-audit-path code{font-size:9.5px}
.dra-audit-note{display:flex;align-items:flex-start;gap:6px;margin:0;font-size:10.5px;line-height:1.65;color:var(--dsw-alias-label-secondary)}
.dra-audit-note svg{flex:none;margin-top:2px}
.dra-audit-note span{min-width:0}
.dra-audit-stats .is-fail{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 28%,var(--dsw-alias-border-l1))}
.dra-audit-brute-warning{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 46%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,var(--dsw-alias-bg-layer-1))}
.dra-audit-row-actions{display:flex;align-items:center;gap:6px;flex:none;flex-wrap:wrap;justify-content:flex-end}
.dra-audit-failures{margin-top:12px;padding:12px;border-radius:13px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.dra-audit-failures-head{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--dsw-alias-label-primary);margin-bottom:8px}
.dra-audit-failures-head svg{color:var(--dsw-alias-state-warn-primary)}
.dra-audit-failcount{margin-left:auto;padding:2px 7px;border-radius:6px;background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-state-error-primary);font-size:10px;font-weight:500}
.dra-audit-failure-empty{font-size:11px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.dra-audit-failure-list{display:grid;gap:7px}
.dra-audit-failure{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 10px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2)}
.dra-audit-failure.is-suspicious{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 38%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 5%,var(--dsw-alias-bg-layer-2))}
.dra-audit-failure-main{min-width:0;flex:1}
.dra-audit-failure-title{display:flex;align-items:center;flex-wrap:wrap;gap:6px;font-size:11.5px;font-weight:500;color:var(--dsw-alias-label-primary)}
.dra-audit-failure-meta{display:flex;align-items:center;flex-wrap:wrap;gap:5px 10px;margin-top:4px;font-size:10px;color:var(--dsw-alias-label-secondary)}
.dra-audit-failure-meta code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10px;color:var(--dsw-alias-label-primary)}
.dra-audit-failnote,.dra-audit-retention{margin-top:7px!important;font-size:10px!important}
@media (max-width:560px){.dra-audit-facts{grid-template-columns:repeat(2,minmax(0,1fr))}.dra-audit-device-head{flex-wrap:wrap}.dra-audit-row-actions{margin-left:44px}}
.dra-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.dra-metric{padding:11px 12px;border-radius:12px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);min-width:0}
.dra-metric-key{font-size:11px;color:var(--dsw-alias-label-secondary);margin-bottom:6px}
.dra-metric-val{display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:500;line-height:1.35}
.dra-metric-dot{width:6px;height:6px;border-radius:50%;flex:none;background:var(--dsw-alias-state-idle-primary)}
.dra-metric-dot.ok{background:var(--dsw-alias-state-success-primary)}
.dra-metric-dot.warn{background:var(--dsw-alias-state-warn-primary)}
.dra-metric-dot.err{background:var(--dsw-alias-state-error-primary)}
.dra-metric-sub{font-size:11px;color:var(--dsw-alias-label-secondary);margin-top:4px;line-height:1.45;overflow-wrap:anywhere}
.dra-current-entry{margin-top:12px;padding:11px 12px;border-radius:12px;border:1px solid var(--dsw-alias-border-l1);display:flex;align-items:center;justify-content:space-between;gap:12px;background:var(--dsw-alias-bg-layer-2)}
.dra-current-entry-main{min-width:0}
.dra-current-url{display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:13px;font-weight:500;margin-top:3px}
.dra-current-url code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12.5px;overflow-wrap:anywhere}
.dra-meta-list{display:flex;flex-wrap:wrap;gap:8px 20px;margin-top:13px;padding-top:13px;border-top:1px solid var(--dsw-alias-border-l1);font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.dra-meta-item b{font-weight:500;color:var(--dsw-alias-label-primary);margin-left:4px}
.dra-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:15px}
.dra-notes{margin-top:12px;padding:10px 12px;border-radius:10px;background:var(--dsw-alias-bg-layer-2);font-size:11.5px;line-height:1.65;color:var(--dsw-alias-label-secondary)}
.dra-notes div+div{margin-top:3px}
.dra-rotate{margin-top:14px;padding:14px;border-radius:13px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2)}
.dra-rotate-desc{font-size:12px;line-height:1.65;color:var(--dsw-alias-label-secondary);margin:5px 0 12px}
.dra-rotate-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.dra-rotate-actions{display:flex;gap:8px;margin-top:12px}
.dra-empty{padding:6px 0 2px;font-size:12.5px;line-height:1.65;color:var(--dsw-alias-label-secondary)}
.dra-loading{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:var(--dsw-alias-label-secondary);font-size:13px}
.dra-big-spin{width:24px;height:24px;border-radius:50%;border:2px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-brand-primary);animation:draSpin .8s linear infinite}
.dra-load-error{max-width:420px;margin:60px auto;text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px}
.dra-load-error-icon{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 11%,transparent);color:var(--dsw-alias-state-error-primary)}
.dra-load-error-title{font-size:15px;font-weight:500}
.dra-load-error-text{font-size:12.5px;color:var(--dsw-alias-label-secondary);line-height:1.65;margin-bottom:6px}
.dra-preview{position:sticky;top:24px;padding:18px 18px 16px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:18px;min-width:0}
.dra-preview-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
.dra-preview-title{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:500}
.dra-preview-title svg{color:var(--dsw-alias-brand-primary)}
.dra-live{display:inline-flex;align-items:center;gap:5px;font-size:10.5px;font-weight:500;color:var(--dsw-alias-state-success-primary);white-space:nowrap}
.dra-live .dra-dot{width:5px;height:5px;background:var(--dsw-alias-state-success-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-state-success-primary) 15%,transparent);animation:draBlink 2.4s ease-in-out infinite}
.dra-devices{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:15px}
.dra-device{height:30px;padding:0 7px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:10.5px;cursor:pointer;white-space:nowrap;transition:background .15s,border-color .15s,color .15s}
.dra-device:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}
.dra-device[aria-pressed="true"]{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 15%,var(--dsw-alias-bg-layer-2));border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,var(--dsw-alias-border-l2));color:var(--dsw-alias-label-primary);font-weight:600;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent)}
.dra-phone-stage{position:relative;margin:0 auto 10px}
.dra-phone-frame{position:absolute;top:0;left:0;transform-origin:top left;background:#1b1e22;box-shadow:0 12px 24px -6px rgba(8,12,22,.26),0 2px 5px rgba(8,12,22,.16),inset 0 0 0 1px rgba(255,255,255,.20),0 0 0 1px color-mix(in srgb,var(--dsw-alias-label-primary) 38%,transparent);box-sizing:border-box}
.dra-phone-key{position:absolute;z-index:1;width:3px;border-radius:2px;pointer-events:none;box-shadow:inset 0 1px 0 rgba(255,255,255,.32),inset 0 -1px 0 rgba(0,0,0,.35),0 1px 2px rgba(0,0,0,.28)}
.dra-phone-key.is-left{left:-2px}
.dra-phone-key.is-right{right:-2px}
.dra-phone-screen{--glass-ring:5px;width:100%;height:100%;overflow:hidden;position:relative;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);display:flex;flex-direction:column;box-shadow:0 0 0 var(--glass-ring) #06070a,0 0 0 calc(var(--glass-ring) + 1px) rgba(255,255,255,.06)}
.dra-phone-cutout{position:absolute;z-index:5;background:#04060a;pointer-events:none}
.dra-phone-cutout.island{box-shadow:inset 0 0 0 1px rgba(255,255,255,.055),0 1px 3px rgba(0,0,0,.6)}
.dra-phone-cutout.punch{box-shadow:inset 0 0 0 1.5px #1a2231,0 0 0 1px rgba(255,255,255,.08)}
/* 挖孔/灵动岛内的镜头：深蓝镜片 + 一丢丢高光；镜头与听筒都待在屏内安全区 */
.dra-phone-lens{position:absolute;top:50%;translate:0 -50%;width:9px;height:9px;border-radius:50%;background:radial-gradient(circle at 36% 30%,#2c3a56 0%,#0b1222 46%,#04060d 78%);box-shadow:inset 0 0 1.5px rgba(120,150,220,.42)}
.dra-phone-lens::after{content:"";position:absolute;top:1.5px;left:2px;width:2px;height:2px;border-radius:50%;background:rgba(160,190,235,.38)}
.dra-phone-cutout.island .dra-phone-lens{right:7px}
.dra-phone-cutout.punch .dra-phone-lens{inset:0;top:auto;translate:none;width:100%;height:100%;border-radius:50%}
.dra-phone-cutout.punch .dra-phone-lens::after{top:2.2px;left:2.8px;width:1.8px;height:1.8px}
/* 灵动岛左侧的听筒微缝 */
.dra-phone-speaker{position:absolute;top:50%;left:12px;translate:0 -50%;width:32px;height:3px;border-radius:2px;background:rgba(255,255,255,.045);box-shadow:inset 0 .5px 1px rgba(0,0,0,.8)}
/* 屏幕玻璃只保留顶部一条很淡的边缘高光，不铺斜向反光、不拦截点击 */
.dra-phone-glass{position:absolute;inset:0;z-index:7;pointer-events:none;border-radius:inherit;background:linear-gradient(180deg,rgba(255,255,255,.065) 0,rgba(255,255,255,.014) 5%,transparent 12%)}
.dra-pv-status{height:44px;flex:none;padding:0 22px;display:flex;align-items:center;justify-content:space-between;font-size:12px;font-weight:600;line-height:1;position:relative;z-index:4;color:var(--dsw-alias-label-primary)}
.dra-pv-signal{display:flex;align-items:center;gap:4px}
.dra-pv-bars{display:flex;align-items:flex-end;gap:1.6px;height:10px}
.dra-pv-bars i{display:block;width:2.6px;border-radius:1px;background:var(--dsw-alias-label-primary)}
.dra-pv-bars i:nth-child(1){height:4px}.dra-pv-bars i:nth-child(2){height:6px}.dra-pv-bars i:nth-child(3){height:8px}.dra-pv-bars i:nth-child(4){height:10px}
.dra-pv-battery{width:22px;height:11px;border:1.3px solid var(--dsw-alias-label-primary);border-radius:3.4px;position:relative;margin-left:2px;opacity:.92;color:var(--dsw-alias-label-primary)}
.dra-pv-battery::before{content:"";position:absolute;left:1.5px;top:1.5px;bottom:1.5px;width:14px;border-radius:1.4px;background:currentColor}
.dra-pv-battery::after{content:"";position:absolute;right:-3.5px;top:2.8px;width:2px;height:3.4px;border-radius:0 1px 1px 0;background:currentColor;opacity:.65}
.dra-pv-browser{flex:none;height:30px;margin:0 13px 7px;padding:0 11px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);display:flex;align-items:center;gap:6px;color:var(--dsw-alias-label-secondary);min-width:0}
.dra-pv-browser svg{flex:none}
.dra-pv-url{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px;letter-spacing:-.01em}
.dra-pv-view{position:relative;flex:1;min-height:0;display:flex;flex-direction:column}
.dra-pv-home{flex:1;min-height:0;display:flex;flex-direction:column;padding:5px 18px 10px;background:radial-gradient(circle at 86% 0%,color-mix(in srgb,var(--dsw-alias-brand-primary) 15%,transparent),transparent 52%),var(--dsw-alias-bg-base);overflow:hidden}
.dra-pv-appbar{height:40px;flex:none;display:flex;align-items:center;gap:9px}
.dra-pv-mini-mark{width:28px;height:28px;border-radius:9px;display:grid;place-items:center;color:#fff;background:linear-gradient(145deg,#2563eb,#0ea5e9);flex:none}
.dra-pv-appname{font-size:12.5px;font-weight:500;flex:1;letter-spacing:-.01em}
.dra-pv-online{display:inline-flex;align-items:center;gap:5px;font-size:10px;font-weight:500;color:var(--dsw-alias-state-success-primary)}
.dra-pv-online i{width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-state-success-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-state-success-primary) 14%,transparent)}
.dra-pv-hero{flex:1;display:flex;flex-direction:column;justify-content:center;padding:8px 1px 14px;min-height:0}
.dra-pv-connected{display:inline-flex;align-items:center;gap:6px;align-self:flex-start;padding:5px 9px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 11%,transparent);color:var(--dsw-alias-state-success-primary);font-size:10.5px;font-weight:500}
.dra-pv-connected svg{display:block}
.dra-pv-headline{font-size:25px;line-height:1.32;font-weight:500;letter-spacing:-.025em;margin:13px 0 8px}
.dra-pv-subhead{font-size:12.5px;line-height:1.65;color:var(--dsw-alias-label-secondary);margin:0;max-width:275px}
.dra-pv-suggestions{display:flex;gap:7px;margin-top:16px}
.dra-pv-chip{padding:7px 10px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);font-size:11px;font-weight:500;color:var(--dsw-alias-label-primary);display:flex;align-items:center;gap:5px}
.dra-pv-chip svg{color:var(--dsw-alias-brand-primary)}
.dra-pv-composer{flex:none;height:50px;border-radius:18px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);display:flex;align-items:center;justify-content:space-between;padding:0 7px 0 14px;box-shadow:0 6px 18px rgba(0,0,0,.08);margin-bottom:8px}
.dra-pv-composer span{font-size:12px;color:var(--dsw-alias-label-secondary)}
.dra-pv-send{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}
.dra-pv-homebar{width:92px;height:4px;border-radius:4px;background:var(--dsw-alias-label-primary);opacity:.24;margin:0 auto;flex:none}
.dra-pv-home.is-compact{padding-top:0;padding-bottom:8px}
.dra-pv-home.is-compact .dra-pv-hero{padding-top:2px;padding-bottom:10px}
.dra-pv-home.is-compact .dra-pv-headline{font-size:21px;margin-top:10px}
.dra-pv-home.is-compact .dra-pv-subhead{font-size:11.5px;line-height:1.55}
.dra-pv-home.is-compact .dra-pv-suggestions{margin-top:11px}
.dra-pv-home.is-compact .dra-pv-composer{height:45px;margin-bottom:7px}
.dra-pv-login-bg{position:absolute;inset:0;opacity:.24;filter:blur(.4px);pointer-events:none;overflow:hidden}
.dra-pv-auth{position:relative;z-index:1;margin:auto;width:calc(100% - 34px);padding:20px 18px 17px;border-radius:18px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-overlay);box-shadow:0 18px 42px rgba(0,0,0,.22);text-align:center}
.dra-pv-auth-icon{width:42px;height:42px;border-radius:13px;margin:0 auto 10px;display:grid;place-items:center;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,var(--dsw-alias-bg-layer-2))}
.dra-pv-auth-title{font-size:17px;font-weight:500;line-height:1.3;margin:0}
.dra-pv-auth-sub{font-size:11px;line-height:1.5;color:var(--dsw-alias-label-secondary);margin:4px 0 3px}
.dra-pv-auth-origin{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin:0 auto 4px;max-width:250px}
.dra-pv-auth-field{text-align:left;margin-top:10px}
.dra-pv-auth-label{font-size:10px;line-height:1.3;color:var(--dsw-alias-label-secondary);margin-bottom:4px}
.dra-pv-auth-value{height:35px;border-radius:9px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);display:flex;align-items:center;padding:0 10px;font-size:12px;color:var(--dsw-alias-label-primary);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.dra-pv-auth-value.is-placeholder{color:var(--dsw-alias-label-secondary);font-size:11px}
.dra-pv-auth-value.is-bullets{letter-spacing:.12em;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.dra-pv-auth-btn{height:38px;border-radius:10px;margin-top:14px;display:flex;align-items:center;justify-content:center;gap:6px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-size:12px;font-weight:500;opacity:.72}
.dra-pv-auth-note{margin-top:11px;display:flex;align-items:center;justify-content:center;gap:5px;font-size:10px;line-height:1.4;color:var(--dsw-alias-state-warn-primary)}
.dra-pv-auth-note.secure{color:var(--dsw-alias-state-success-primary)}
.dra-pv-pending{align-self:center;display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent);color:var(--dsw-alias-state-warn-primary);font-size:10px;font-weight:500;margin:8px auto 0}
.dra-pv-busy{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:22px 28px;text-align:center;background:radial-gradient(circle at 50% 32%,color-mix(in srgb,var(--dsw-alias-brand-primary) 16%,transparent),transparent 55%),var(--dsw-alias-bg-base)}
.dra-pv-busy .dra-mark{width:58px;height:58px;border-radius:18px;animation:draPulse 1.8s ease-in-out infinite}
.dra-pv-busy-title{font-size:16px;font-weight:500;margin:18px 0 6px}
.dra-pv-busy-desc{font-size:11.5px;line-height:1.65;color:var(--dsw-alias-label-secondary);margin:0}
.dra-pv-progress{width:100%;height:4px;border-radius:999px;background:var(--dsw-alias-bg-layer-2);overflow:hidden;margin-top:20px}
.dra-pv-progress span{display:block;width:42%;height:100%;border-radius:999px;background:linear-gradient(90deg,var(--dsw-alias-brand-primary),var(--dsw-alias-state-success-primary));animation:draSlide 1.4s ease-in-out infinite}
.dra-pv-busy-steps{width:100%;margin-top:16px;display:grid;gap:7px;text-align:left;font-size:11px;color:var(--dsw-alias-label-secondary)}
.dra-pv-busy-steps span{display:flex;align-items:center;gap:7px}
.dra-pv-busy-steps i{width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-brand-primary);flex:none}
.dra-pv-offline{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:22px 32px;text-align:center;background:radial-gradient(circle at 50% 35%,color-mix(in srgb,var(--dsw-alias-state-warn-primary) 11%,transparent),transparent 55%),var(--dsw-alias-bg-base)}
.dra-pv-offline-icon{width:52px;height:52px;border-radius:16px;display:grid;place-items:center;color:var(--dsw-alias-state-warn-primary);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,var(--dsw-alias-bg-layer-2))}
.dra-pv-offline-title{font-size:16px;font-weight:500;margin:16px 0 6px}
.dra-pv-offline-desc{font-size:11.5px;line-height:1.65;color:var(--dsw-alias-label-secondary);margin:0}
.dra-preview-meta{text-align:center}
.dra-preview-device{font-size:12px;font-weight:500}
.dra-preview-device span{font-weight:400;color:var(--dsw-alias-label-secondary);margin-left:5px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px}
.dra-preview-caption{font-size:11px;line-height:1.6;color:var(--dsw-alias-label-secondary);margin:5px auto 0;max-width:290px}
.dra-footnote{font-size:11px;line-height:1.65;color:var(--dsw-alias-label-secondary);padding:0 3px}
.dra-phone-screen button,.dra-phone-screen input{font-family:inherit;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.dra-pv-mini-mark{border:0;padding:0;cursor:pointer;flex:none}
.dra-pv-online{border:0;background:transparent;padding:3px 2px;cursor:pointer;font:inherit}
.dra-pv-connected{border:0;cursor:pointer;font:inherit;transition:background .15s,transform .1s}
.dra-pv-connected:hover{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 17%,transparent)}
.dra-pv-chip{cursor:pointer;font:inherit;color:var(--dsw-alias-label-primary);transition:border-color .15s,background .15s,transform .1s}
.dra-pv-chip:hover,.dra-pv-chip:active{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l2));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1))}
.dra-pv-chip:active,.dra-pv-auth-btn:active:not(:disabled),.dra-pv-send:active:not(:disabled),.dra-pv-connected:active,.dra-pv-sheet-open:active{transform:scale(.97)}
.dra-pv-composer-input{flex:1;min-width:0;height:100%;border:0;background:transparent;outline:none;font-size:12px;color:var(--dsw-alias-label-primary);padding:0 6px 0 0}
.dra-pv-composer-input::placeholder{color:var(--dsw-alias-label-secondary);opacity:1}
.dra-pv-send{border:0;padding:0;cursor:pointer;transition:transform .1s,opacity .15s}
.dra-pv-send:disabled{opacity:.55;cursor:default}
.dra-pv-send svg{display:block}
.dra-pv-auth-btn{border:0;cursor:pointer;font:inherit;width:100%;transition:opacity .15s,transform .1s,background .15s}
.dra-pv-auth-btn:hover:not(:disabled){opacity:1}
.dra-pv-auth-btn:disabled{opacity:.55;cursor:default}
.dra-pv-auth-btn svg,.dra-pv-online svg,.dra-pv-connected svg,.dra-pv-chip svg,.dra-pv-mini-mark svg{display:block}
.dra-pv-input{width:100%;outline:none;font:inherit;padding:0 10px;color:var(--dsw-alias-label-primary);transition:border-color .15s,box-shadow .15s}
.dra-pv-input::placeholder{color:var(--dsw-alias-label-secondary);font-size:10.5px;opacity:1}
.dra-pv-input:focus{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-brand-primary) 15%,transparent)}
.dra-phone-screen button:focus-visible,.dra-phone-screen input:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dra-pv-offline-action{height:34px;border-radius:10px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,var(--dsw-alias-border-l2));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 10%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-primary);font:inherit;font-size:11.5px;font-weight:500;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 14px;margin-top:16px;cursor:pointer;transition:transform .1s,background .15s}
.dra-pv-offline-action:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 16%,var(--dsw-alias-bg-layer-1))}
.dra-pv-offline-action:active:not(:disabled){transform:scale(.97)}
.dra-pv-offline-action:disabled{opacity:.55;cursor:default}
.dra-pv-offline-action svg{display:block}
.dra-pv-chat{flex:1;min-height:0;display:flex;flex-direction:column;padding:5px 14px 9px;background:radial-gradient(circle at 86% 0%,color-mix(in srgb,var(--dsw-alias-brand-primary) 11%,transparent),transparent 48%),var(--dsw-alias-bg-base);overflow:hidden}
.dra-pv-chat .dra-pv-appbar{padding:0 2px}
.dra-pv-back{width:30px;height:30px;border-radius:50%;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);display:grid;place-items:center;padding:0;cursor:pointer;flex:none}
.dra-pv-back:hover{border-color:var(--dsw-alias-border-l2)}
.dra-pv-thread{flex:1;min-height:0;overflow-y:auto;padding:10px 2px 12px;display:flex;flex-direction:column;gap:9px;scrollbar-width:thin}
.dra-pv-thread::-webkit-scrollbar{width:4px}
.dra-pv-thread::-webkit-scrollbar-thumb{background:var(--dsw-alias-border-l2);border-radius:4px}
.dra-pv-bubble{max-width:86%;padding:9px 11px;border-radius:15px;font-size:12px;line-height:1.55;white-space:pre-wrap;word-break:break-word}
.dra-pv-bubble.user{align-self:flex-end;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);border-bottom-right-radius:5px}
.dra-pv-bubble.assistant{align-self:flex-start;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-primary);border-bottom-left-radius:5px}
.dra-pv-chat-empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:12px 22px;min-height:0}
.dra-pv-chat-empty-icon{width:46px;height:46px;border-radius:15px;display:grid;place-items:center;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 11%,var(--dsw-alias-bg-layer-2));margin-bottom:13px}
.dra-pv-chat-empty-title{font-size:18px;line-height:1.35;font-weight:500;letter-spacing:-.02em;margin:0 0 7px}
.dra-pv-chat-empty-desc{font-size:11.5px;line-height:1.6;color:var(--dsw-alias-label-secondary);margin:0}
.dra-pv-demo-strip{display:flex;align-items:center;justify-content:center;gap:5px;font-size:9.5px;line-height:1.35;color:var(--dsw-alias-label-secondary);margin:0 2px 7px;text-align:center}
.dra-pv-demo-strip svg{flex:none;color:var(--dsw-alias-state-warn-primary)}
.dra-pv-sheet-backdrop{position:absolute;inset:0;z-index:20;border:0;padding:0;margin:0;background:rgba(0,0,0,.28);cursor:pointer;display:block}
.dra-pv-sheet{position:absolute;left:0;right:0;bottom:0;z-index:21;border-radius:22px 22px 0 0;border:1px solid var(--dsw-alias-border-l2);border-bottom:0;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);padding:15px 16px 18px;box-shadow:0 -14px 38px rgba(0,0,0,.24)}
.dra-pv-sheet-grip{width:34px;height:4px;border-radius:4px;background:var(--dsw-alias-border-l2);margin:0 auto 12px}
.dra-pv-sheet-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:11px}
.dra-pv-sheet-title{font-size:14px;font-weight:500}
.dra-pv-sheet-close{width:28px;height:28px;border-radius:50%;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);display:grid;place-items:center;padding:0;cursor:pointer}
.dra-pv-sheet-close:hover{color:var(--dsw-alias-label-primary)}
.dra-pv-sheet-row{padding:8px 0;border-top:1px solid var(--dsw-alias-border-l1);display:flex;justify-content:space-between;gap:12px;font-size:11px;line-height:1.45}
.dra-pv-sheet-row span:first-child{color:var(--dsw-alias-label-secondary);flex:none}
.dra-pv-sheet-row code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px;text-align:right;overflow-wrap:anywhere;min-width:0}
.dra-pv-sheet-note{font-size:10.5px;line-height:1.55;color:var(--dsw-alias-label-secondary);margin:8px 0 12px}
.dra-pv-sheet-open{height:38px;border-radius:10px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-size:12px;font-weight:500;text-decoration:none;display:flex;align-items:center;justify-content:center;gap:6px;transition:transform .1s,opacity .15s}
.dra-pv-sheet-open:hover{opacity:.9}
.dra-pv-sheet-open svg{display:block}
/* 三台 2026 旗舰样本：按各自 OS 的外观、状态栏与壁纸分别渲染。 */
.dra-preview-device{font-size:12.5px;font-weight:600;letter-spacing:-.01em}
.dra-preview-os{font-size:10.5px;line-height:1.5;color:var(--dsw-alias-label-secondary);margin-top:2px;font-variant-numeric:tabular-nums}
/* 三台 2026 旗舰样本：哑光金属框 + 屏幕外黑玻璃圈；材质、色彩与比例为公开规格参考下的示意。 */
.dra-phone-frame.os-ios .dra-phone-key{background:linear-gradient(180deg,#6a7079,#2c3037 45%,#12151a 86%,#4a5059)}
.dra-phone-frame.os-android .dra-phone-key{background:linear-gradient(180deg,#98b2cc,#446284 45%,#182b43 86%,#5f7a96)}
.dra-phone-frame.os-harmony .dra-phone-key{background:linear-gradient(180deg,#ad887b,#6a4b44 45%,#342321 86%,#87645a)}
.dra-phone-frame.os-ios{font-family:-apple-system,"SF Pro Text","Segoe UI",sans-serif;background:linear-gradient(122deg,rgba(255,255,255,.30) 0%,rgba(255,255,255,.06) 12%,rgba(0,0,0,.10) 46%,rgba(0,0,0,.26) 53%,rgba(255,255,255,.05) 82%,rgba(255,255,255,.18) 100%),linear-gradient(160deg,#666c75 0%,#383d44 17%,#171a1f 45%,#0a0c10 55%,#252a31 80%,#575e68 100%)}
.dra-phone-frame.os-android{font-family:"MiSans","Segoe UI",sans-serif;background:linear-gradient(124deg,rgba(255,255,255,.36) 0%,rgba(255,255,255,.05) 12%,rgba(0,0,0,.10) 46%,rgba(0,0,0,.24) 53%,rgba(255,255,255,.05) 82%,rgba(255,255,255,.2) 100%),linear-gradient(158deg,#8ca6c2 0%,#486687 18%,#1c304b 45%,#0b1728 56%,#294566 80%,#7d99b6 100%)}
.dra-phone-frame.os-harmony{font-family:"HarmonyOS Sans SC","Microsoft YaHei",sans-serif;background:linear-gradient(120deg,rgba(255,255,255,.28) 0%,rgba(255,255,255,.04) 12%,rgba(0,0,0,.14) 46%,rgba(0,0,0,.26) 53%,rgba(255,255,255,.05) 82%,rgba(255,255,255,.18) 100%),linear-gradient(156deg,#96766a 0%,#71524b 18%,#392727 45%,#1f1617 56%,#463030 80%,#85645b 100%)}
.dra-phone-frame.os-ios,.dra-phone-frame.os-android,.dra-phone-frame.os-harmony{box-shadow:0 12px 24px -6px rgba(8,12,22,.28),0 2px 5px rgba(8,12,22,.18),inset 0 0 0 1px rgba(255,255,255,.20),0 0 0 1px color-mix(in srgb,var(--dsw-alias-label-primary) 42%,transparent)}
/* 屏幕外这圈黑玻璃由 box-shadow 画在 padding 内，不覆盖 iframe；金属色只留在最外几像素。 */
.dra-phone-frame.os-ios .dra-phone-screen{--glass-ring:5px}
.dra-phone-frame.os-android .dra-phone-screen{--glass-ring:4px}
.dra-phone-frame.os-harmony .dra-phone-screen{--glass-ring:5px}
/* 极淡壁纸：只带 5–8% 饱和度，与 DSH 浅/深底融合，不压可读性。 */
.dra-phone-frame.os-ios .dra-phone-screen{background:radial-gradient(120% 70% at 16% -2%,color-mix(in srgb,#93c5fd 14%,transparent),transparent 55%),radial-gradient(100% 60% at 92% 12%,color-mix(in srgb,#c4b5fd 12%,transparent),transparent 52%),linear-gradient(170deg,color-mix(in srgb,var(--dsw-alias-bg-base) 92%,#9ec7f3 8%),var(--dsw-alias-bg-base) 52%,color-mix(in srgb,var(--dsw-alias-bg-base) 94%,#b8a7f0 6%))}
.dra-phone-frame.os-android .dra-phone-screen{background:radial-gradient(120% 72% at 12% 0%,color-mix(in srgb,#f7c08a 13%,transparent),transparent 56%),radial-gradient(95% 62% at 92% 14%,color-mix(in srgb,#7dd3fc 10%,transparent),transparent 52%),linear-gradient(170deg,color-mix(in srgb,var(--dsw-alias-bg-base) 93%,#f3c9a0 7%),var(--dsw-alias-bg-base) 50%,color-mix(in srgb,var(--dsw-alias-bg-base) 95%,#8fd3ee 5%))}
.dra-phone-frame.os-harmony .dra-phone-screen{background:radial-gradient(120% 70% at 84% -2%,color-mix(in srgb,#f0b8a8 13%,transparent),transparent 56%),radial-gradient(95% 60% at 10% 12%,color-mix(in srgb,#7ed8e5 9%,transparent),transparent 52%),linear-gradient(170deg,color-mix(in srgb,var(--dsw-alias-bg-base) 93%,#e9c1b2 7%),var(--dsw-alias-bg-base) 50%,color-mix(in srgb,var(--dsw-alias-bg-base) 95%,#8fd9e6 5%))}
.dra-phone-frame .dra-pv-home,.dra-phone-frame .dra-pv-chat,.dra-phone-frame .dra-pv-offline,.dra-phone-frame .dra-pv-busy{background:transparent}
/* 状态栏：iOS 时间 14px 半粗，信号条→Wi‑Fi→电池；Android/Harmony 5G→信号条→电池。 */
.dra-phone-frame.os-ios .dra-pv-status{padding:0 30px}
.dra-phone-frame.os-ios .dra-pv-time{font-size:14px;font-weight:600;letter-spacing:0}
.dra-phone-frame.os-android .dra-pv-status{padding:0 24px 0 22px}
.dra-phone-frame.os-harmony .dra-pv-status{padding:0 22px 0 24px}
.dra-pv-network{font-size:9px;font-weight:700;letter-spacing:-.03em;line-height:1}
.dra-pv-signal svg{display:block}
.dra-phone-frame.os-android .dra-pv-bars i{border-radius:2px 2px 1px 1px}
/* 手势条：单处定义，避免旧规则反向覆盖。 */
.dra-phone-frame.os-ios .dra-pv-homebar{width:126px;height:4px;opacity:.42}
.dra-phone-frame.os-android .dra-pv-homebar{width:86px;height:3px;opacity:.36}
.dra-phone-frame.os-harmony .dra-pv-homebar{width:106px;height:3px;opacity:.38}

.dra-pv-browser.os-ios{height:29px;margin:0 19px 8px;padding:0 12px;justify-content:center;border-radius:999px;border-color:color-mix(in srgb,#93c5fd 26%,var(--dsw-alias-border-l1));background:color-mix(in srgb,#93c5fd 9%,var(--dsw-alias-bg-layer-2));font-size:10px;letter-spacing:-.01em}
.dra-pv-browser.os-android{height:34px;margin:0 15px 8px;padding:0 14px;border-radius:13px;border-color:color-mix(in srgb,#fb923c 17%,var(--dsw-alias-border-l1));background:color-mix(in srgb,#fb923c 6%,var(--dsw-alias-bg-layer-2));font-size:11px}
.dra-pv-browser.os-harmony{height:32px;margin:0 15px 8px;padding:0 14px;border-radius:16px;border-color:color-mix(in srgb,#fb7185 18%,var(--dsw-alias-border-l1));background:color-mix(in srgb,#fb7185 6%,var(--dsw-alias-bg-layer-2));font-size:10.5px}
.dra-pv-browser.is-action{cursor:pointer;font-family:inherit;transition:border-color .15s,background .15s}
.dra-pv-browser.is-action:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l2))}
.dra-pv-browser.is-action:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dra-pv-live-wrap{position:relative;background:var(--dsw-alias-bg-base)}
.dra-pv-live-frame{display:block;width:100%;height:100%;flex:1 1 0;min-height:0;border:0;background:var(--dsw-alias-bg-base)}
.dra-pv-live-loading{position:absolute;inset:0;z-index:2;display:flex;align-items:center;justify-content:center;gap:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-secondary);font-size:12px;pointer-events:none}
.dra-pv-login-bg{opacity:1;filter:none;background:radial-gradient(circle at 18% 12%,color-mix(in srgb,var(--dsw-alias-brand-primary) 18%,transparent),transparent 46%),radial-gradient(circle at 84% 78%,color-mix(in srgb,#a78bfa 13%,transparent),transparent 48%)}
.dra-pv-globalbar{position:absolute;left:0;right:0;bottom:9px;z-index:6;display:flex;justify-content:center;pointer-events:none}
.dra-pv-globalbar .dra-pv-homebar{margin:0}
.dra-detect{margin:0 0 18px;padding:12px 13px 13px;border:1px solid var(--dsw-alias-border-l1);border-radius:13px;background:var(--dsw-alias-bg-layer-2)}
.dra-detect-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
.dra-detect-title{display:flex;align-items:center;gap:7px;font-size:12.5px;font-weight:500}
.dra-detect-title svg{color:var(--dsw-alias-brand-primary)}
.dra-detect-state{display:inline-flex;align-items:center;gap:6px;font-size:11px;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.dra-detect-spin{width:12px;height:12px;border-radius:50%;border:2px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-brand-primary);animation:draSpin .8s linear infinite}
.dra-detect-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.dra-detect-item{padding:8px 10px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);min-width:0}
.dra-detect-key{font-size:10.5px;color:var(--dsw-alias-label-secondary);margin-bottom:4px}
.dra-detect-val{display:flex;align-items:center;gap:5px;font-size:11.5px;font-weight:500;line-height:1.4;min-width:0}
.dra-detect-val span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dra-detect-sub{font-size:10px;line-height:1.4;color:var(--dsw-alias-label-secondary);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dra-detect-hint{display:flex;align-items:flex-start;gap:6px;margin-top:9px;font-size:11px;line-height:1.55;color:var(--dsw-alias-state-warn-primary)}
.dra-detect-hint svg{flex:none;margin-top:1px}
.dra-advanced[hidden]{display:none!important}
.dra-disclosure-row{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:10px;padding-top:10px;border-top:1px solid var(--dsw-alias-border-l1)}
.dra-disclosure-btn{display:inline-flex;align-items:center;gap:5px;border:0;background:transparent;padding:3px 0;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;font-weight:400;cursor:pointer;transition:color .15s}
.dra-disclosure-btn:hover{color:var(--dsw-alias-label-primary)}
.dra-disclosure-btn:focus-visible,.dra-edit-toggle:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dra-disclosure-btn svg:last-child,.dra-edit-toggle svg:last-child{transition:transform .15s}
.dra-disclosure-btn.is-open svg:last-child,.dra-edit-toggle.is-open svg:last-child{transform:rotate(180deg)}
.dra-requirements{display:flex;align-items:flex-start;gap:8px;margin:0 2px 12px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.65}
.dra-requirements svg{flex:none;margin-top:2px;color:var(--dsw-alias-brand-primary)}
.dra-edit-disclosure{margin-top:12px}
.dra-edit-toggle{width:100%;justify-content:center;gap:7px}
.dra-edit-disclosure .dra-form-card{margin-top:12px}
.dra-detect-compact .dra-detect-head{margin-bottom:0}
.dra-detect-compact .dra-detect-hint{margin-top:0;align-items:center;color:var(--dsw-alias-label-secondary)}
.dra-detect-summary{display:flex;align-items:center;gap:7px;margin-top:7px;color:var(--dsw-alias-label-secondary);font-size:11.5px;line-height:1.55}
.dra-detect-summary svg{flex:none}
.dra-detect-summary.is-ready{color:var(--dsw-alias-state-success-primary)}
.dra-audit-review{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:9px 14px;padding:10px 12px;border-radius:12px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 26%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 6%,var(--dsw-alias-bg-layer-1));margin-bottom:12px}
.dra-audit-review .dra-audit-warning-copy{align-items:center;color:var(--dsw-alias-label-primary);font-size:11.5px}
.dra-audit-review .dra-audit-warning-copy svg{color:var(--dsw-alias-state-warn-primary);margin-top:0}
.dra-http-warning{margin:10px 0 0;padding:9px 12px}
.dra-http-warning .dra-audit-warning-copy{color:var(--dsw-alias-label-secondary);font-size:11px}
.dra-http-warning .dra-audit-warning-copy svg{align-self:flex-start;margin-top:2px}
.dra-audit-device{padding:10px 12px}
.dra-audit-device.is-new{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l1)}
.dra-audit-device.is-new.is-online{border-left-color:var(--dsw-alias-state-success-primary)}
.dra-audit-device-head{align-items:center}
.dra-audit-avatar{width:32px;height:32px;border-radius:9px}
.dra-audit-name-row{display:flex;align-items:center;flex-wrap:wrap;gap:5px 7px}
.dra-audit-summary{display:flex;align-items:center;flex-wrap:wrap;gap:3px 14px;margin:7px 0 0 42px;color:var(--dsw-alias-label-secondary);font-size:10.5px;line-height:1.5;font-variant-numeric:tabular-nums}
.dra-audit-summary code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px;color:var(--dsw-alias-label-primary)}
.dra-audit-list{gap:8px;margin-bottom:10px}
.dra-audit-failures{margin-top:10px;padding:0;overflow:hidden;background:var(--dsw-alias-bg-layer-2)}
.dra-audit-failures>summary{display:flex;align-items:center;flex-wrap:wrap;gap:5px 8px;padding:10px 12px;cursor:pointer;list-style:none;font-size:11.5px;line-height:1.5;color:var(--dsw-alias-label-secondary)}
.dra-audit-failures>summary::-webkit-details-marker{display:none}
.dra-audit-failures>summary:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px;border-radius:12px}
.dra-audit-failures>summary>svg:first-child{color:var(--dsw-alias-state-success-primary);flex:none}
.dra-audit-fail-summary strong{font-weight:500;color:var(--dsw-alias-label-primary)}
.dra-audit-fail-blocked{color:var(--dsw-alias-label-secondary)}
.dra-audit-fail-sources{padding:1px 6px;border-radius:5px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);font-size:10px}
.dra-audit-fail-chevron{display:inline-flex;margin-left:auto;transition:transform .15s}
.dra-audit-failures[open] .dra-audit-fail-chevron{transform:rotate(180deg)}
.dra-audit-failures[open]>summary{border-bottom:1px solid var(--dsw-alias-border-l1)}
.dra-audit-failures .dra-audit-failnote{padding:8px 12px 2px;margin:0!important}
.dra-audit-failures .dra-audit-failure-list{padding:7px 12px 4px;gap:5px}
.dra-audit-failure{padding:7px 9px;gap:8px}
.dra-audit-failure-main{display:flex;flex-direction:column;gap:1px}
.dra-audit-failure-title{font-size:11px;line-height:1.45}
.dra-audit-failure-meta{margin-top:1px;font-size:10px;line-height:1.4}
.dra-audit-more-failures{padding:5px 12px 8px;color:var(--dsw-alias-label-secondary);font-size:10.5px;line-height:1.5}
.dra-audit-about{margin-top:8px;padding:0 2px}
.dra-audit-about>summary{padding:4px 0;cursor:pointer;font-size:11px;line-height:1.5;color:var(--dsw-alias-label-secondary)}
.dra-audit-about>summary:hover{color:var(--dsw-alias-label-primary)}
.dra-audit-about .dra-audit-note{margin-top:6px!important}
@keyframes draSpin{to{transform:rotate(360deg)}}
@keyframes draPulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(.94);opacity:.82}}
@keyframes draSlide{0%{transform:translateX(-110%)}100%{transform:translateX(260%)}}
@keyframes draBlink{0%,100%{opacity:1}50%{opacity:.45}}
@media (max-width:1080px){.dra-layout{grid-template-columns:minmax(0,1fr) 310px;gap:20px}.dra-preview{padding-left:14px;padding-right:14px}.dra-guide{grid-template-columns:1fr;gap:12px}.dra-guide-label{border-right:0;padding-right:0;align-self:auto;padding-bottom:10px;border-bottom:1px solid var(--dsw-alias-border-l1)}}
@media (max-width:860px){.dra-layout{grid-template-columns:minmax(0,1fr)}.dra-preview{position:static;order:2}.dra-main{order:1}.dra-head{flex-direction:column;gap:14px}.dra-head-side{padding-top:0}.dra-steps{grid-template-columns:1fr;gap:11px}.dra-guide{grid-template-columns:1fr}.dra-form-foot{flex-direction:column;align-items:stretch}.dra-security-note{max-width:none}.dra-form-foot .dra-btn{align-self:flex-start}.dra-metrics{grid-template-columns:1fr}.dra-result-grid{grid-template-columns:1fr}.dra-rotate-grid{grid-template-columns:1fr}}
@media (max-width:560px){.dra-detect-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.dra-shell{padding:18px 14px 48px}.dra-title{font-size:24px}.dra-fields{grid-template-columns:1fr}.dra-field.span2{grid-column:auto}.dra-head-main{gap:12px}.dra-mark{width:42px;height:42px;border-radius:12px}.dra-current-entry{flex-direction:column;align-items:flex-start}.dra-guide{padding:14px}.dra-form-card,.dra-current{padding:16px}.dra-card-head{flex-direction:column}.dra-btn{width:100%}.dra-actions .dra-btn{width:auto;flex:1 1 auto}.dra-icon-btn{width:32px}.dra-preview{padding:16px 10px}.dra-devices{gap:5px}.dra-device{padding:0 8px;font-size:10.5px}}
@media (prefers-reduced-motion:reduce){.dra-spin,.dra-live .dra-dot,.dra-pv-busy .dra-mark,.dra-pv-progress span{animation:none}}
`

    function cx(...parts) {
      return parts.filter(Boolean).join(' ')
    }

    function Icon({ name, size = 16 }) {
      const paths = ICONS[name] || ICONS.info
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.7,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': true,
        },
        ...paths.map((d, index) => h('path', { key: index, d })),
      )
    }

    function formatTime(value) {
      if (!value) return ''
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return value
      return date.toLocaleString(undefined, {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    }

    async function copyToClipboard(text) {
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(text)
          return true
        } catch {
          // 非安全上下文可能禁用 Clipboard API，走临时选区兜底。
        }
      }
      try {
        const area = document.createElement('textarea')
        area.value = text
        area.setAttribute('readonly', '')
        area.style.position = 'fixed'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        const ok = document.execCommand('copy')
        area.remove()
        return ok
      } catch {
        return false
      }
    }

    async function requestJson(path, init) {
      const res = await fetch(`${API_BASE}${path}`, {
        credentials: 'same-origin',
        ...init,
        headers: { ...(init?.body ? { 'content-type': 'application/json' } : {}), ...(init?.headers || {}) },
      })
      const text = await res.text()
      let body = null
      try {
        body = text ? JSON.parse(text) : null
      } catch {
        body = null
      }
      if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`)
      return body
    }

    function hydrateForm(source) {
      return {
        vpsHost: source?.vpsHost || '',
        sshUser: source?.sshUser || 'root',
        sshPort: String(source?.sshPort || 22),
        sshKeyPath: source?.sshKeyPath || '',
        domain: source?.domain || '',
        passwordUser: source?.passwordUser || 'dsh',
        password: '',
      }
    }

    function PanelIcon({ size = 16 }) {
      return h(Icon, { name: 'remote', size })
    }

    function StatusPill({ t, state }) {
      let tone = 'is-idle'
      let label = t('status.idle')
      if (state?.configured) {
        if (state.tunnelAlive) {
          tone = 'is-ok'
          label = t('status.connected')
        } else if (state.autoStart === false) {
          tone = 'is-warn'
          label = t('status.autostartOff')
        } else if (state.autoReconnect) {
          tone = 'is-warn'
          label = t('status.reconnecting')
        } else {
          tone = 'is-warn'
          label = t('status.stopped')
        }
      }
      return h(
        'span',
        { className: `dra-pill ${tone}`, role: 'status' },
        h('i', { className: 'dra-dot' }),
        label,
      )
    }

    function Notice({ notice, t, onDismiss }) {
      if (!notice) return null
      const tone = notice.kind || 'info'
      const icon =
        tone === 'error' ? 'alert' : tone === 'warn' ? 'alert' : tone === 'success' ? 'checkCircle' : 'info'
      return h(
        'div',
        { className: `dra-notice is-${tone}`, role: tone === 'error' ? 'alert' : 'status' },
        h('span', { className: 'dra-notice-icon' }, h(Icon, { name: icon, size: 17 })),
        h(
          'div',
          { className: 'dra-notice-body' },
          notice.title ? h('div', { className: 'dra-notice-title' }, notice.title) : null,
          notice.message ? h('div', { className: 'dra-notice-text' }, notice.message) : null,
        ),
        onDismiss
          ? h(
              'button',
              {
                type: 'button',
                className: 'dra-notice-close',
                'aria-label': t('result.close'),
                onClick: onDismiss,
              },
              h(Icon, { name: 'close', size: 15 }),
            )
          : null,
      )
    }

    function CopyButton({ label, onCopy, copied, t }) {
      return h(
        'button',
        {
          type: 'button',
          className: 'dra-link-btn',
          onClick: onCopy,
          'aria-label': `${t('result.copy')} ${label}`,
        },
        h(Icon, { name: copied ? 'check' : 'copy', size: 13 }),
        copied ? t('result.copied') : t('result.copy'),
      )
    }

    function ResultCard({ t, success, state, trust, copied, onCopy, onDismiss }) {
      if (!success) return null
      const result = success.result || {}
      const entry = state?.entryUrl || result.entryUrl || ''
      const user = state?.passwordUser || result.loginUser || ''
      const generated = success.generatedPassword || ''
      const trusted = trust?.trusted === true
      return h(
        'section',
        { className: 'dra-result', 'aria-live': 'polite' },
        h(
          'div',
          { className: 'dra-result-head' },
          h('span', { className: 'dra-result-icon' }, h(Icon, { name: 'checkCircle', size: 19 })),
          h(
            'div',
            { className: 'dra-result-title' },
            t(
              success.kind === 'rotate'
                ? 'notice.rotateOk.title'
                : generated
                  ? 'notice.setupGenerated.title'
                  : 'notice.setupUpdated.title',
            ),
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'dra-notice-close',
              'aria-label': t('result.close'),
              onClick: onDismiss,
            },
            h(Icon, { name: 'close', size: 16 }),
          ),
        ),
        h(
          'div',
          { className: 'dra-result-grid' },
          entry
            ? h(
                'div',
                { className: 'dra-result-cell span2' },
                h('div', { className: 'dra-result-key' }, t('result.entryLabel')),
                h(
                  'div',
                  { className: 'dra-result-val' },
                  h('code', null, entry),
                  h(
                    'span',
                    { style: { display: 'inline-flex', gap: '4px', flex: 'none' } },
                    h(CopyButton, {
                      label: entry,
                      onCopy: () => onCopy('entry', entry),
                      copied: copied === 'entry',
                      t,
                    }),
                    h(
                      'a',
                      { className: 'dra-link-btn', href: entry, target: '_blank', rel: 'noreferrer' },
                      t('result.open'),
                      h(Icon, { name: 'external', size: 12 }),
                    ),
                  ),
                ),
              )
            : null,
          user
            ? h(
                'div',
                { className: `dra-result-cell${generated ? '' : ' span2'}` },
                h('div', { className: 'dra-result-key' }, t('result.userLabel')),
                h('div', { className: 'dra-result-val' }, h('code', null, user)),
              )
            : null,
          generated
            ? h(
                'div',
                { className: 'dra-result-cell' },
                h('div', { className: 'dra-result-key' }, t('result.passwordLabel')),
                h(
                  'div',
                  { className: 'dra-result-val' },
                  h('code', { className: 'dra-secret' }, generated),
                  h(CopyButton, {
                    label: generated,
                    onCopy: () => onCopy('password', generated),
                    copied: copied === 'password',
                    t,
                  }),
                ),
              )
            : null,
        ),
        generated
          ? h(
              'div',
              { className: 'dra-result-note' },
              h(Icon, { name: 'key', size: 14 }),
              t('result.passwordOnce'),
            )
          : null,
        success.kind === 'rotate'
          ? h(
              'div',
              { className: 'dra-result-note' },
              h(Icon, { name: 'shield', size: 14 }),
              t('result.rotateDone'),
            )
          : null,
        success.kind !== 'rotate'
          ? h(
              'div',
              { className: 'dra-result-note' },
              h(Icon, { name: trusted ? 'shield' : 'alert', size: 14 }),
              trusted ? t('result.autoTrusted') : t('result.manualTrust'),
            )
          : null,
      )
    }

    function SessionsCard({ t, audit, loading, busy, onRefresh, onTrust, onForget, onDeploy, onOpenRotate }) {
      const a = audit || {}
      const devices = Array.isArray(a.devices) ? a.devices : []
      const failures = Array.isArray(a.failures) ? a.failures : []
      const working = Boolean(busy)
      const topFailures = [...failures]
        .sort(
          (left, right) =>
            Number(Boolean(right.suspicious)) - Number(Boolean(left.suspicious)) ||
            Date.parse(right.lastSeen || '') - Date.parse(left.lastSeen || ''),
        )
        .slice(0, 8)
      const formatTime = (value) => {
        const time = Date.parse(value || '')
        if (!Number.isFinite(time)) return '—'
        return new Intl.DateTimeFormat(undefined, {
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }).format(new Date(time))
      }
      const fill = (key, n) => t(key).replace('{n}', String(n))
      return h(
        'section',
        { className: 'dra-card dra-audit', 'aria-label': t('audit.title') },
        h(
          'div',
          { className: 'dra-card-head dra-audit-head' },
          h('h2', { className: 'dra-card-title' }, h(Icon, { name: 'shield', size: 16 }), t('audit.title')),
          h(
            'span',
            {
              className: cx(
                'dra-audit-state',
                a.ready ? (a.unknownCount > 0 ? 'is-warn' : 'is-ok') : 'is-idle',
              ),
            },
            h('i'),
            a.ready ? t('audit.ready') : t('audit.notReady'),
          ),
        ),
        h('p', { className: 'dra-audit-sub' }, t('audit.subtitle')),
        a.error
          ? h(
              'div',
              { className: cx('dra-audit-hint', a.needsSetup && 'is-setup') },
              h(Icon, { name: a.needsSetup ? 'info' : 'alert', size: 14 }),
              h('span', null, a.needsSetup ? t('audit.deployHint') : a.error),
            )
          : null,
        a.ready
          ? h(
              'div',
              { className: 'dra-audit-stats' },
              h('span', null, fill('audit.deviceCount', a.total || 0)),
              h('span', { className: 'is-online' }, fill('audit.onlineCount', a.onlineCount || 0)),
            )
          : null,
        a.ready && a.unknownCount > 0
          ? h(
              'div',
              { className: 'dra-audit-review', role: 'status' },
              h(
                'div',
                { className: 'dra-audit-warning-copy' },
                h(Icon, { name: 'alert', size: 14 }),
                h('span', null, fill('audit.unknownInline', a.unknownCount)),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dra-btn dra-btn-sm dra-btn-secondary',
                  onClick: onOpenRotate,
                  disabled: working,
                },
                h(Icon, { name: 'key', size: 13 }),
                t('audit.revoke'),
              ),
            )
          : null,
        h(
          'div',
          { className: 'dra-audit-actions' },
          h(
            'button',
            {
              type: 'button',
              className: 'dra-btn dra-btn-secondary dra-btn-sm',
              onClick: onRefresh,
              disabled: working || loading,
            },
            loading
              ? h('span', { className: 'dra-audit-spin', 'aria-hidden': true })
              : h(Icon, { name: 'refresh', size: 13 }),
            loading ? t('audit.refreshing') : t('audit.refresh'),
          ),
          a.needsSetup
            ? h(
                'button',
                {
                  type: 'button',
                  className: 'dra-btn dra-btn-primary dra-btn-sm',
                  onClick: onDeploy,
                  disabled: working || loading,
                },
                h(Icon, { name: 'server', size: 13 }),
                busy === 'deploy' ? t('audit.deploying') : t('audit.deploy'),
              )
            : null,
        ),
        loading && !audit
          ? h(
              'div',
              { className: 'dra-audit-empty dra-audit-loading' },
              h('span', { className: 'dra-audit-spin' }),
              t('audit.refreshing'),
            )
          : null,
        a.ready && devices.length === 0
          ? h('div', { className: 'dra-audit-empty' }, h(Icon, { name: 'phone', size: 18 }), t('audit.empty'))
          : null,
        devices.length > 0
          ? h(
              'div',
              { className: 'dra-audit-list' },
              ...devices.map((device) =>
                h(
                  'div',
                  {
                    key: device.id,
                    className: cx(
                      'dra-audit-device',
                      !device.trusted && 'is-new',
                      device.online && 'is-online',
                    ),
                  },
                  h(
                    'div',
                    { className: 'dra-audit-device-head' },
                    h('span', { className: 'dra-audit-avatar' }, h(Icon, { name: 'phone', size: 15 })),
                    h(
                      'div',
                      { className: 'dra-audit-who' },
                      h(
                        'div',
                        { className: 'dra-audit-name-row' },
                        h('span', { className: 'dra-audit-name' }, device.label),
                        h(
                          'span',
                          { className: cx('dra-audit-badge', device.online ? 'is-on' : 'is-off') },
                          h('i'),
                          t(device.online ? 'audit.online' : 'audit.offline'),
                        ),
                        h(
                          'span',
                          { className: cx('dra-audit-badge', device.trusted ? 'is-trusted' : 'is-new') },
                          device.trusted ? h(Icon, { name: 'checkCircle', size: 11 }) : null,
                          t(device.trusted ? 'audit.trustedBadge' : 'audit.newBadge'),
                        ),
                      ),
                    ),
                    h(
                      'div',
                      { className: 'dra-audit-row-actions' },
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'dra-btn dra-btn-sm dra-btn-secondary dra-audit-trust',
                          disabled: working,
                          onClick: () => onTrust(device.id, !device.trusted),
                        },
                        device.trusted ? t('audit.untrust') : t('audit.trust'),
                      ),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'dra-btn dra-btn-sm dra-btn-secondary dra-audit-forget',
                          disabled: working,
                          onClick: () => onForget(device.id, 'device'),
                        },
                        t('audit.forget'),
                      ),
                    ),
                  ),
                  h(
                    'div',
                    { className: 'dra-audit-summary' },
                    h('code', null, device.ip),
                    h('span', null, `${t('audit.lastSeen')} ${formatTime(device.lastSeen)}`),
                    h('span', null, `${t('audit.requests')} ${device.requests}`),
                  ),
                ),
              ),
            )
          : null,
        a.ready && (a.failedAttempts > 0 || failures.length > 0)
          ? h(
              'details',
              { className: 'dra-audit-failures' },
              h(
                'summary',
                { className: 'dra-audit-fail-summary' },
                h(Icon, { name: 'shield', size: 14 }),
                h('strong', null, t('audit.failedTitle')),
                a.failedAttempts > 0
                  ? h(
                      'span',
                      { className: 'dra-audit-fail-blocked' },
                      fill('audit.failBlocked', a.failedAttempts),
                    )
                  : null,
                failures.length > 0
                  ? h(
                      'span',
                      { className: 'dra-audit-fail-sources' },
                      fill('audit.failSources', failures.length),
                    )
                  : null,
                h('span', { className: 'dra-audit-fail-chevron' }, h(Icon, { name: 'chevron', size: 13 })),
              ),
              h('p', { className: 'dra-audit-failnote' }, t('audit.failuresNote')),
              failures.length > 0
                ? h(
                    'div',
                    { className: 'dra-audit-failure-list' },
                    ...topFailures.map((failure) =>
                      h(
                        'div',
                        { key: failure.id, className: 'dra-audit-failure' },
                        h(
                          'div',
                          { className: 'dra-audit-failure-main' },
                          h('span', { className: 'dra-audit-failure-title' }, failure.label),
                          h(
                            'span',
                            { className: 'dra-audit-failure-meta' },
                            h('code', null, failure.ip),
                            h('span', null, fill('audit.failedAttempts', failure.attempts)),
                            h('span', null, formatTime(failure.lastSeen)),
                          ),
                        ),
                        h(
                          'button',
                          {
                            type: 'button',
                            className: 'dra-btn dra-btn-sm dra-btn-secondary',
                            disabled: working,
                            onClick: () => onForget(failure.id, 'failure'),
                          },
                          t('audit.forget'),
                        ),
                      ),
                    ),
                  )
                : h('div', { className: 'dra-audit-failure-empty' }, t('audit.failuresEmpty')),
              failures.length > topFailures.length
                ? h(
                    'p',
                    { className: 'dra-audit-more-failures' },
                    fill('audit.moreFailures', failures.length - topFailures.length),
                  )
                : null,
            )
          : null,
        devices.length > 0 || failures.length > 0
          ? h(
              'details',
              { className: 'dra-audit-about' },
              h('summary', null, t('audit.about')),
              h(
                'p',
                { className: 'dra-audit-note' },
                h(Icon, { name: 'info', size: 13 }),
                h('span', null, t('audit.note')),
              ),
              h(
                'p',
                { className: 'dra-audit-note dra-audit-retention' },
                h(Icon, { name: 'info', size: 13 }),
                h('span', null, t('audit.retention')),
              ),
            )
          : null,
      )
    }
    function PhoneSignIn({
      t,
      displayUrl,
      scheme,
      form,
      setForm,
      dirty,
      busy,
      onRequestSetup,
      onFocusServer,
    }) {
      const hasHost = form.vpsHost.trim() !== ''
      const disabled = Boolean(busy)
      const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))
      const label = dirty
        ? t('phone.applyUpdate')
        : hasHost
          ? t('phone.enableAndLogin')
          : t('phone.fillServerFirst')
      const activate = () => {
        if (disabled) return
        if (dirty || hasHost) onRequestSetup()
        else onFocusServer()
      }
      return h(
        'div',
        { className: 'dra-pv-view' },
        h('div', { className: 'dra-pv-login-bg', 'aria-hidden': true }),
        h(
          'div',
          { className: 'dra-pv-auth' },
          h('div', { className: 'dra-pv-auth-icon' }, h(Icon, { name: 'lock', size: 20 })),
          h('div', { className: 'dra-pv-auth-title' }, t('phone.loginTitle')),
          h('div', { className: 'dra-pv-auth-sub' }, t('phone.loginSubtitle')),
          h('div', { className: 'dra-pv-auth-origin' }, displayUrl),
          dirty ? h('div', { className: 'dra-pv-pending' }, t('phone.pendingUpdate')) : null,
          h(
            'div',
            { className: 'dra-pv-auth-field' },
            h('label', { className: 'dra-pv-auth-label', htmlFor: 'dra-pv-user' }, t('phone.username')),
            h('input', {
              id: 'dra-pv-user',
              className: 'dra-pv-auth-value dra-pv-input',
              value: form.passwordUser,
              onChange: update('passwordUser'),
              'aria-label': t('phone.usernameAria'),
              autoComplete: 'username',
              spellCheck: false,
              disabled,
            }),
          ),
          h(
            'div',
            { className: 'dra-pv-auth-field' },
            h('label', { className: 'dra-pv-auth-label', htmlFor: 'dra-pv-pass' }, t('phone.password')),
            h('input', {
              id: 'dra-pv-pass',
              className: 'dra-pv-auth-value dra-pv-input',
              type: 'password',
              value: form.password,
              onChange: update('password'),
              placeholder: t('phone.autoPassword'),
              'aria-label': t('phone.passwordAria'),
              autoComplete: 'new-password',
              spellCheck: false,
              disabled,
            }),
          ),
          h(
            'button',
            { type: 'button', className: 'dra-pv-auth-btn', onClick: activate, disabled, title: label },
            h(Icon, { name: dirty || hasHost ? 'arrow' : 'lock', size: 13 }),
            label,
          ),
          h(
            'div',
            { className: cx('dra-pv-auth-note', scheme === 'https' && 'secure') },
            h(Icon, { name: scheme === 'https' ? 'shield' : 'alert', size: 11 }),
            scheme === 'https' ? t('phone.httpsNote') : t('phone.httpNote'),
          ),
        ),
      )
    }

    function PhonePreview({
      t,
      form,
      setForm,
      state,
      busy,
      dirtyRemote,
      deviceId,
      onDevice,
      onProbe,
      onRequestSetup,
      onFocusServer,
    }) {
      const device = DEVICES.find((item) => item.id === deviceId) || DEVICES[0]
      const innerRadius = device.outer - device.rim
      const outerW = device.w + device.rim * 2
      const outerH = device.h + device.rim * 2
      const frameLeft = (PHONE_STAGE_W - outerW * device.scale) / 2
      const configured = Boolean(state?.configured)
      const displayHost = form.domain.trim() || form.vpsHost.trim() || 'YOUR_VPS_IP'
      const draftScheme = form.domain.trim() ? 'https' : 'http'
      const displayUrl =
        configured && !dirtyRemote && state.entryUrl ? state.entryUrl : `${draftScheme}://${displayHost}`
      const scheme = configured && !dirtyRemote && state.scheme ? state.scheme : draftScheme
      const mode =
        busy === 'setup'
          ? 'busy'
          : configured && !dirtyRemote
            ? state.tunnelAlive
              ? 'connected'
              : 'offline'
            : 'login'
      const [sheetOpen, setSheetOpen] = useState(false)
      const [liveLoaded, setLiveLoaded] = useState(false)
      const sheetTriggerRef = useRef(null)
      const sheetCloseRef = useRef(null)
      const sheetDialogRef = useRef(null)
      const closeSheet = () => {
        setSheetOpen(false)
        window.setTimeout(() => sheetTriggerRef.current?.focus(), 0)
      }

      useEffect(() => {
        if (mode !== 'connected') {
          setSheetOpen(false)
          setLiveLoaded(false)
        }
      }, [mode])

      useEffect(() => {
        if (!sheetOpen || mode !== 'connected') return undefined
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            closeSheet()
            return
          }
          if (event.key !== 'Tab') return
          const root = sheetDialogRef.current
          if (!root) return
          const items = [...root.querySelectorAll('button:not([disabled]), a[href]')]
          if (items.length === 0) return
          const active = document.activeElement
          if (event.shiftKey && (active === items[0] || !root.contains(active))) {
            event.preventDefault()
            items.at(-1).focus()
          } else if (!event.shiftKey && (active === items.at(-1) || !root.contains(active))) {
            event.preventDefault()
            items[0].focus()
          }
        }
        window.addEventListener('keydown', onKeyDown)
        const focusTimer = window.setTimeout(() => sheetCloseRef.current?.focus(), 0)
        return () => {
          window.clearTimeout(focusTimer)
          window.removeEventListener('keydown', onKeyDown)
        }
      }, [sheetOpen, mode])

      const aria =
        mode === 'connected'
          ? t('phone.connectedAria')
          : mode === 'offline'
            ? t('phone.offlineAria')
            : mode === 'busy'
              ? t('phone.busyAria')
              : t('phone.authAria')
      const cutoutStyle =
        device.cutout === 'island'
          ? {
              top: device.cutoutTop,
              left: '50%',
              transform: 'translateX(-50%)',
              width: device.cutoutW,
              height: device.cutoutH,
              borderRadius: device.cutoutR,
            }
          : {
              top: device.cutoutTop,
              left: '50%',
              transform: 'translateX(-50%)',
              width: device.cutoutW,
              height: device.cutoutH,
              borderRadius: '50%',
              boxShadow: 'inset -1px -1px 1.5px rgba(255,255,255,.10)',
            }
      const realEntry = state?.entryUrl || state?.publicBaseUrl || displayUrl
      let view
      if (mode === 'connected') {
        view = h(
          'div',
          { className: 'dra-pv-view dra-pv-live-wrap' },
          h('iframe', {
            className: 'dra-pv-live-frame',
            src: '/',
            title: t('phone.liveActualTitle'),
            onLoad: () => setLiveLoaded(true),
          }),
          !liveLoaded
            ? h(
                'div',
                { className: 'dra-pv-live-loading' },
                h('span', { className: 'dra-audit-spin' }),
                t('phone.liveLoading'),
              )
            : null,
        )
      } else if (mode === 'offline') {
        view = h(
          'div',
          { className: 'dra-pv-view' },
          h(
            'div',
            { className: 'dra-pv-offline' },
            h('div', { className: 'dra-pv-offline-icon' }, h(Icon, { name: 'offline', size: 25 })),
            h('div', { className: 'dra-pv-offline-title' }, t('phone.offlineTitle')),
            h('p', { className: 'dra-pv-offline-desc' }, t('phone.offlineDesc')),
            h(
              'button',
              {
                type: 'button',
                className: 'dra-pv-offline-action',
                onClick: onProbe,
                disabled: Boolean(busy),
              },
              h(Icon, { name: 'refresh', size: 13 }),
              busy === 'status' ? t('action.checking') : t('phone.reconnect'),
            ),
          ),
        )
      } else if (mode === 'busy') {
        view = h(
          'div',
          { className: 'dra-pv-view' },
          h(
            'div',
            { className: 'dra-pv-busy' },
            h('div', { className: 'dra-mark' }, h(Icon, { name: 'remote', size: 27 })),
            h('div', { className: 'dra-pv-busy-title' }, t('phone.busyTitle')),
            h('p', { className: 'dra-pv-busy-desc' }, t('phone.busyDesc')),
            h('div', { className: 'dra-pv-progress' }, h('span')),
            h(
              'div',
              { className: 'dra-pv-busy-steps' },
              h('span', null, h('i'), t('phone.busyStep1')),
              h('span', null, h('i'), t('phone.busyStep2')),
              h('span', null, h('i'), t('phone.busyStep3')),
            ),
          ),
        )
      } else {
        view = h(PhoneSignIn, {
          t,
          displayUrl,
          scheme,
          form,
          setForm,
          dirty: dirtyRemote && configured,
          busy,
          onRequestSetup,
          onFocusServer,
        })
      }
      return h(
        'aside',
        { className: 'dra-preview', 'aria-label': t('phone.title') },
        h(
          'div',
          { className: 'dra-preview-head' },
          h(
            'div',
            { className: 'dra-preview-title' },
            h(Icon, { name: 'phone', size: 17 }),
            t('phone.title'),
          ),
          h('span', { className: 'dra-live' }, h('i', { className: 'dra-dot' }), t('phone.live')),
        ),
        h(
          'div',
          { className: 'dra-devices', role: 'group', 'aria-label': t('phone.title') },
          ...DEVICES.map((item) =>
            h(
              'button',
              {
                key: item.id,
                type: 'button',
                className: 'dra-device',
                'aria-pressed': item.id === device.id,
                onClick: () => onDevice(item.id),
              },
              item.tabLabel || item.label,
            ),
          ),
        ),
        h(
          'div',
          {
            className: 'dra-phone-stage',
            style: { width: PHONE_STAGE_W, height: PHONE_STAGE_H },
          },
          h(
            'div',
            {
              className: cx('dra-phone-frame', `os-${device.os}`),
              role: 'group',
              'aria-label': `${device.label} · ${device.osName} · ${aria} · ${displayUrl}`,
              style: {
                width: outerW,
                height: outerH,
                padding: device.rim,
                borderRadius: device.outer,
                transform: `scale(${device.scale})`,
                left: frameLeft,
                top: 2,
              },
            },
            ...device.keys.map((key, index) =>
              h('span', {
                key: index,
                className: cx('dra-phone-key', key.side === 'left' ? 'is-left' : 'is-right'),
                style: { top: key.top, height: key.height },
                'aria-hidden': true,
              }),
            ),
            h(
              'div',
              {
                className: 'dra-phone-screen',
                style: { borderRadius: innerRadius },
              },
              h(
                'div',
                { className: cx('dra-pv-status', `os-${device.os}`) },
                h('span', { className: 'dra-pv-time' }, device.os === 'ios' ? '9:41' : '09:41'),
                h(
                  'span',
                  { className: 'dra-pv-signal' },
                  device.os === 'ios'
                    ? h('span', { className: 'dra-pv-bars' }, h('i'), h('i'), h('i'), h('i'))
                    : null,
                  device.os === 'ios'
                    ? h(Icon, { name: 'wifi', size: 13 })
                    : h('span', { className: 'dra-pv-network' }, '5G'),
                  device.os === 'ios'
                    ? null
                    : h('span', { className: 'dra-pv-bars' }, h('i'), h('i'), h('i'), h('i')),
                  h('span', { className: cx('dra-pv-battery', `os-${device.os}`) }),
                ),
              ),
              mode === 'busy'
                ? null
                : h(
                    'button',
                    {
                      ref: sheetTriggerRef,
                      type: 'button',
                      className: cx('dra-pv-browser', `os-${device.os}`, mode === 'connected' && 'is-action'),
                      onClick: mode === 'connected' ? () => setSheetOpen(true) : undefined,
                      title: mode === 'connected' ? t('phone.connectionDetails') : undefined,
                      'aria-label': mode === 'connected' ? t('phone.connectionDetails') : undefined,
                      'aria-haspopup': mode === 'connected' ? 'dialog' : undefined,
                      'aria-expanded': mode === 'connected' ? sheetOpen : undefined,
                      tabIndex: mode === 'connected' ? 0 : -1,
                    },
                    h(Icon, { name: scheme === 'https' ? 'lock' : 'info', size: 11 }),
                    h('span', { className: 'dra-pv-url' }, displayUrl.replace(/^https?:\/\//, '')),
                  ),
              view,
              mode === 'login' || mode === 'offline'
                ? h('div', { className: 'dra-pv-globalbar' }, h('div', { className: 'dra-pv-homebar' }))
                : null,
              sheetOpen && mode === 'connected'
                ? h(
                    React.Fragment,
                    null,
                    h('button', {
                      type: 'button',
                      className: 'dra-pv-sheet-backdrop',
                      onClick: closeSheet,
                      'aria-label': t('phone.close'),
                      tabIndex: -1,
                    }),
                    h(
                      'div',
                      {
                        ref: sheetDialogRef,
                        className: 'dra-pv-sheet',
                        role: 'dialog',
                        'aria-modal': true,
                        'aria-label': t('phone.connectionDetails'),
                      },
                      h('div', { className: 'dra-pv-sheet-grip' }),
                      h(
                        'div',
                        { className: 'dra-pv-sheet-head' },
                        h('span', { className: 'dra-pv-sheet-title' }, t('phone.connectionDetails')),
                        h(
                          'button',
                          {
                            ref: sheetCloseRef,
                            type: 'button',
                            className: 'dra-pv-sheet-close',
                            onClick: closeSheet,
                            'aria-label': t('phone.close'),
                          },
                          h(Icon, { name: 'close', size: 14 }),
                        ),
                      ),
                      h(
                        'div',
                        { className: 'dra-pv-sheet-row' },
                        h('span', null, t('phone.sheetEntry')),
                        h('code', null, realEntry),
                      ),
                      h(
                        'div',
                        { className: 'dra-pv-sheet-row' },
                        h('span', null, t('phone.sheetUser')),
                        h('code', null, form.passwordUser || state.passwordUser || 'dsh'),
                      ),
                      h(
                        'div',
                        { className: 'dra-pv-sheet-row' },
                        h('span', null, t('phone.sheetTransport')),
                        h(
                          'code',
                          null,
                          scheme === 'https' ? t('current.transportHttps') : t('current.transportHttp'),
                        ),
                      ),
                      h('p', { className: 'dra-pv-sheet-note' }, t('phone.sheetDemoNote')),
                      h(
                        'a',
                        {
                          className: 'dra-pv-sheet-open',
                          href: realEntry,
                          target: '_blank',
                          rel: 'noreferrer',
                          onClick: closeSheet,
                        },
                        t('phone.openReal'),
                        h(Icon, { name: 'external', size: 13 }),
                      ),
                    ),
                  )
                : null,
              h(
                'div',
                { className: 'dra-phone-cutout', style: cutoutStyle },
                h('span', { className: 'dra-phone-lens', 'aria-hidden': true }),
                device.cutout === 'island'
                  ? h('span', { className: 'dra-phone-speaker', 'aria-hidden': true })
                  : null,
              ),
              h('div', { className: 'dra-phone-glass', 'aria-hidden': true }),
            ),
          ),
        ),
        h(
          'div',
          { className: 'dra-preview-meta' },
          h('div', { className: 'dra-preview-device' }, device.label),
          h('div', { className: 'dra-preview-os' }, device.osName, ' · ', device.display),
          h('p', { className: 'dra-preview-caption' }, t('phone.caption')),
        ),
      )
    }

    function DetectionPanel({ t, detection, loading, busy, onRefresh, form, state }) {
      const local = detection?.local || null
      const remote = detection?.remote || null
      const plannedTrust = detection?.trust || null
      const waiting = loading && !detection
      const hasHost = form.vpsHost.trim() !== ''
      const checkedRemote = remote && !remote.skipped && hasHost
      const shortFingerprint = (value) => (value ? `${value.slice(0, 24)}…` : '')

      const sshTone = local ? (local.ssh.available ? 'ok' : 'err') : ''
      const sshValue = local
        ? local.ssh.available
          ? t('detect.sshReady')
          : t('detect.sshMissing')
        : t('detect.checking')
      const sshSub = local?.ssh.version || ''

      let keyTone = ''
      let keyValue = waiting || !local ? t('detect.checking') : t('detect.keyMissing')
      let keySub = ''
      if (local) {
        if (form.sshKeyPath.trim() !== '' && local.selectedKeyExists === false) {
          keyTone = 'err'
          keyValue = t('detect.keyCustomMissing')
          keySub = form.sshKeyPath.trim()
        } else if (local.keys.length > 0) {
          const activePath = form.sshKeyPath.trim() || local.recommendedKeyPath
          const matched = local.keys.find((item) => item.path === activePath) || local.keys[0]
          keyTone = 'ok'
          keyValue = matched.name
          keySub = matched.fingerprint ? shortFingerprint(matched.fingerprint) : t('detect.keyFound')
        } else if (form.sshKeyPath.trim() !== '' && local.selectedKeyExists === true) {
          keyTone = 'ok'
          keyValue = form.sshKeyPath.trim().split(/[\\/]/u).pop() || t('detect.keyFound')
          keySub = t('detect.keyFound')
        } else {
          keyTone = 'warn'
          keySub = t('detect.keyMissingHint')
        }
      }

      let loginTone = ''
      let loginValue = t('detect.loginPending')
      let loginSub = ''
      let hint = ''
      if (!hasHost) {
        loginValue = t('detect.loginPending')
      } else if (loading && !remote) {
        loginValue = t('detect.checking')
      } else if (remote?.skipped) {
        loginValue = t('detect.loginPending')
      } else if (remote) {
        if (remote.ok && remote.root) {
          loginTone = 'ok'
          loginValue = t('detect.loginOk')
        } else if (remote.ok && !remote.root) {
          loginTone = 'warn'
          loginValue = t('detect.nonRoot')
          hint = t('detect.nonRootHint')
        } else {
          loginTone = 'err'
          const code = remote.errorCode || ''
          loginValue =
            code === 'tcp' || code === 'unreachable'
              ? t('detect.tcpFail')
              : code === 'auth'
                ? t('detect.authFail')
                : code === 'timeout'
                  ? t('detect.timeout')
                  : code === 'ssh_client'
                    ? t('detect.sshMissing')
                    : t('detect.sshFail')
          loginSub = remote.error || ''
          hint =
            code === 'auth'
              ? t('detect.authFailHint')
              : code === 'tcp' || code === 'unreachable'
                ? t('detect.tcpFailHint')
                : code === 'ssh_client'
                  ? t('detect.sshMissingHint')
                  : ''
        }
      }
      if (!hint && local) {
        if (!local.ssh.available) hint = t('detect.sshMissingHint')
        else if (form.sshKeyPath.trim() !== '' && local.selectedKeyExists === false)
          hint = t('detect.keyCustomMissing')
        else if (local.keys.length === 0 && form.sshKeyPath.trim() === '') hint = t('detect.keyMissingHint')
        else if (state?.configured && local.dsh && local.dsh.port !== state.localPort)
          hint = t('detect.localPortMismatch')
      }

      const checked = checkedRemote && remote.ok
      const osTone = checked ? 'ok' : ''
      const osValue = checked ? remote.os || t('detect.osUnknown') : t('detect.waiting')
      const osSub = checked ? (remote.root ? t('detect.rootReady') : t('detect.nonRoot')) : ''
      const caddyTone = checked ? (remote.caddyInstalled ? 'ok' : 'warn') : ''
      const caddyValue = checked
        ? remote.caddyInstalled
          ? t('detect.caddyReady')
          : t('detect.caddyMissing')
        : t('detect.waiting')
      const tunnelTone = checked ? (remote.tunnelListening ? 'ok' : '') : ''
      const tunnelValue = checked
        ? remote.tunnelListening
          ? t('detect.tunnelListening')
          : t('detect.tunnelIdle')
        : t('detect.waiting')

      let trustTone = ''
      let trustValue = t('detect.trustPending')
      if (plannedTrust) {
        if (!plannedTrust.authority) {
          trustValue = t('detect.trustPending')
        } else if (!plannedTrust.available) {
          trustTone = 'warn'
          trustValue = t('detect.trustManual')
        } else if (plannedTrust.trusted) {
          trustTone = 'ok'
          trustValue = t('detect.trustOk')
        } else {
          trustTone = 'warn'
          trustValue = t('detect.trustAuto')
        }
      }

      return h(
        'div',
        { className: 'dra-detect dra-detect-compact' },
        h(
          'div',
          { className: 'dra-detect-head' },
          h(
            'div',
            { className: 'dra-detect-title' },
            h(Icon, { name: 'spark', size: 14 }),
            t('detect.title'),
          ),
          h(
            'div',
            { className: 'dra-detect-state' },
            loading ? h('span', { className: 'dra-detect-spin' }) : null,
            h(
              'button',
              {
                type: 'button',
                className: 'dra-link-btn',
                onClick: onRefresh,
                disabled: loading || Boolean(busy),
              },
              loading ? t('detect.checking') : t('detect.rerun'),
            ),
          ),
        ),
        waiting
          ? h('div', { className: 'dra-detect-summary' }, t('detect.compactChecking'))
          : hint
            ? h(
                'div',
                { className: 'dra-detect-hint' },
                h(Icon, { name: 'alert', size: 13 }),
                h('span', null, hint),
              )
            : h(
                'div',
                { className: 'dra-detect-summary is-ready' },
                h(Icon, { name: local ? 'checkCircle' : 'info', size: 13 }),
                h('span', null, t(local ? 'detect.localReady' : 'detect.waiting')),
              ),
      )
    }
    function SetupForm({
      t,
      form,
      setForm,
      state,
      busy,
      onSubmit,
      showPassword,
      setShowPassword,
      detection,
      detectionLoading,
      onDetect,
      formRef,
      serverInputRef,
    }) {
      const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))
      const configured = Boolean(state?.configured)
      const isBusy = busy === 'setup'
      const disabled = Boolean(busy)
      return h(
        'section',
        { className: 'dra-card dra-form-card' },
        h(
          'div',
          { className: 'dra-card-head' },
          h('div', null, h('h2', { className: 'dra-card-title' }, t('form.title'))),
          configured
            ? h(
                'span',
                { className: 'dra-tag' },
                h(Icon, { name: 'check', size: 12 }),
                t('form.configuredTag'),
              )
            : null,
        ),
        h(DetectionPanel, {
          t,
          detection,
          loading: detectionLoading,
          busy,
          onRefresh: onDetect,
          form,
          state,
        }),
        h(
          'form',
          { ref: formRef, onSubmit, noValidate: true },
          h(
            'div',
            { className: 'dra-fields' },
            h(
              'div',
              { className: 'dra-field span2' },
              h('label', { className: 'dra-label', htmlFor: 'dra-vps' }, t('form.vpsLabel')),
              h('input', {
                ref: serverInputRef,
                id: 'dra-vps',
                className: 'dra-input',
                value: form.vpsHost,
                onChange: update('vpsHost'),
                placeholder: t('form.vpsPlaceholder'),
                autoComplete: 'off',
                spellCheck: false,
                disabled,
              }),
              h('div', { className: 'dra-hint' }, t('form.vpsHint')),
            ),
            h(
              'div',
              { className: 'dra-field' },
              h('label', { className: 'dra-label', htmlFor: 'dra-user' }, t('form.sshUserLabel')),
              h('input', {
                id: 'dra-user',
                className: 'dra-input',
                value: form.sshUser,
                onChange: update('sshUser'),
                autoComplete: 'off',
                spellCheck: false,
                disabled,
              }),
            ),
            h(
              'div',
              { className: 'dra-field' },
              h('label', { className: 'dra-label', htmlFor: 'dra-port' }, t('form.sshPortLabel')),
              h('input', {
                id: 'dra-port',
                className: 'dra-input',
                value: form.sshPort,
                onChange: update('sshPort'),
                inputMode: 'numeric',
                autoComplete: 'off',
                disabled,
              }),
            ),
            h(
              'div',
              { className: 'dra-field span2' },
              h(
                'label',
                { className: 'dra-label', htmlFor: 'dra-key' },
                t('form.keyLabel'),
                h('span', { className: 'dra-optional' }, '· optional'),
              ),
              h('input', {
                id: 'dra-key',
                className: 'dra-input',
                value: form.sshKeyPath,
                onChange: update('sshKeyPath'),
                placeholder: t('form.keyPlaceholder'),
                autoComplete: 'off',
                spellCheck: false,
                disabled,
              }),
              h('div', { className: 'dra-hint' }, t('form.keyHint')),
            ),
            h(
              'div',
              { className: 'dra-field' },
              h('label', { className: 'dra-label', htmlFor: 'dra-domain' }, t('form.domainLabel')),
              h('input', {
                id: 'dra-domain',
                className: 'dra-input',
                value: form.domain,
                onChange: update('domain'),
                placeholder: t('form.domainPlaceholder'),
                autoComplete: 'off',
                spellCheck: false,
                disabled,
              }),
              h('div', { className: 'dra-hint' }, t('form.domainHint')),
            ),
            h(
              'div',
              { className: 'dra-field' },
              h('label', { className: 'dra-label', htmlFor: 'dra-phone-user' }, t('form.userLabel')),
              h('input', {
                id: 'dra-phone-user',
                className: 'dra-input',
                value: form.passwordUser,
                onChange: update('passwordUser'),
                autoComplete: 'username',
                spellCheck: false,
                disabled,
              }),
            ),
            h(
              'div',
              { className: 'dra-field span2' },
              h(
                'label',
                { className: 'dra-label', htmlFor: 'dra-password' },
                t('form.passwordLabel'),
                h('span', { className: 'dra-optional' }, configured ? '' : '· optional'),
              ),
              h(
                'div',
                { className: 'dra-input-wrap' },
                h('input', {
                  id: 'dra-password',
                  className: 'dra-input',
                  type: showPassword ? 'text' : 'password',
                  value: form.password,
                  onChange: update('password'),
                  placeholder: t(
                    configured ? 'form.passwordPlaceholderExisting' : 'form.passwordPlaceholderNew',
                  ),
                  autoComplete: 'new-password',
                  spellCheck: false,
                  disabled,
                }),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dra-eye',
                    onClick: () => setShowPassword((v) => !v),
                    'aria-label': t(showPassword ? 'form.hidePassword' : 'form.showPassword'),
                    disabled,
                  },
                  h(Icon, { name: showPassword ? 'eyeOff' : 'eye', size: 16 }),
                ),
              ),
              h('div', { className: 'dra-hint' }, t('form.passwordHint')),
            ),
          ),
          h(
            'div',
            { className: 'dra-form-foot' },
            h(
              'div',
              { className: 'dra-security-note' },
              h(Icon, { name: 'shield', size: 15 }),
              h('span', null, t('form.securityNote')),
            ),
            h(
              'button',
              { type: 'submit', className: 'dra-btn dra-btn-primary', disabled },
              isBusy
                ? h('span', { className: 'dra-big-spin', style: { width: 15, height: 15, borderWidth: 2 } })
                : h(Icon, { name: 'remote', size: 16 }),
              isBusy ? t('form.busy') : t(configured ? 'form.resubmit' : 'form.submit'),
            ),
          ),
        ),
      )
    }

    function Metric({ tone, label, value, sub }) {
      return h(
        'div',
        { className: 'dra-metric' },
        h('div', { className: 'dra-metric-key' }, label),
        h(
          'div',
          { className: 'dra-metric-val' },
          tone ? h('i', { className: `dra-metric-dot ${tone}` }) : null,
          value,
        ),
        sub ? h('div', { className: 'dra-metric-sub' }, sub) : null,
      )
    }

    function CurrentCard({
      t,
      state,
      trust,
      probe,
      busy,
      copied,
      onCopy,
      onProbe,
      onStop,
      onTrust,
      onAutoRestart,
      rotateOpen,
      setRotateOpen,
      rotateForm,
      setRotateForm,
      onRotate,
      showRotatePassword,
      setShowRotatePassword,
    }) {
      const configured = Boolean(state?.configured)
      const alive = Boolean(state?.tunnelAlive)
      const [showRuntime, setShowRuntime] = useState(false)
      const [showTech, setShowTech] = useState(false)
      const portValue =
        probe?.remoteListening === true
          ? t('current.portListening')
          : probe?.remoteListening === false
            ? t('current.portAbsent')
            : busy === 'status'
              ? t('current.portChecking')
              : t('current.portUnknown')
      const portTone =
        probe?.remoteListening === true
          ? 'ok'
          : probe?.remoteListening === false
            ? 'err'
            : busy === 'status'
              ? 'warn'
              : ''
      const trustAvailable = trust?.available !== false
      const trusted = trust?.trusted === true
      const restartEnabled = state?.autoRestart === true
      const supervisorInfo = state?.supervisor || {}
      const supervisorActive = supervisorInfo.active === true
      const restartCount = Number.isSafeInteger(supervisorInfo.restarts) ? supervisorInfo.restarts : 0
      let restartDescription = restartEnabled
        ? supervisorActive
          ? t('autorestart.descOn')
          : t('autorestart.inactive')
        : t('autorestart.descOff')
      if (restartCount > 0)
        restartDescription += ` · ${t('autorestart.restarts').replace('{n}', String(restartCount))}`
      const entry = state?.entryUrl || ''
      const rotateUpdateUser = (event) =>
        setRotateForm((current) => ({ ...current, passwordUser: event.target.value }))
      const rotateUpdatePass = (event) =>
        setRotateForm((current) => ({ ...current, password: event.target.value }))
      return h(
        'section',
        { className: 'dra-card dra-current' },
        h(
          'div',
          { className: 'dra-card-head', style: { marginBottom: '12px' } },
          h('h2', { className: 'dra-card-title' }, t('current.title')),
        ),
        h(
          'div',
          { className: 'dra-autostart dra-advanced', hidden: !showRuntime },
          h(
            'div',
            { className: 'dra-autostart-copy' },
            h('div', { className: 'dra-autostart-title' }, t('autorestart.label')),
            h('div', { className: 'dra-autostart-desc' }, restartDescription),
          ),
          h(
            'button',
            {
              type: 'button',
              role: 'switch',
              'aria-checked': restartEnabled,
              'aria-label': t('autorestart.aria'),
              className: cx(
                'dra-switch',
                restartEnabled && 'is-on',
                restartEnabled && !supervisorActive && 'is-degraded',
              ),
              disabled: Boolean(busy),
              onClick: () => onAutoRestart(!restartEnabled),
            },
            h('span', { className: 'dra-switch-thumb' }),
          ),
        ),
        !configured
          ? h('div', { className: 'dra-empty' }, t('current.notConfigured'))
          : h(
              'div',
              null,
              h(
                'div',
                { className: 'dra-metrics dra-advanced', hidden: !showTech },
                h(Metric, {
                  tone: alive
                    ? 'ok'
                    : state.autoStart === false && !state.autoReconnect
                      ? ''
                      : state.autoReconnect
                        ? 'warn'
                        : '',
                  label: t('current.tunnel'),
                  value: alive
                    ? t('current.tunnelAlive')
                    : state.autoStart === false && !state.autoReconnect
                      ? t('current.tunnelPaused')
                      : state.autoReconnect
                        ? t('current.tunnelDown')
                        : t('current.tunnelStopped'),
                  sub: `127.0.0.1:${state.localPort} → 127.0.0.1:${state.remotePort}`,
                }),
                h(Metric, {
                  tone: portTone,
                  label: t('current.port'),
                  value: portValue,
                  sub: `127.0.0.1:${state.remotePort} · SSH`,
                }),
                h(Metric, {
                  tone: trusted ? 'ok' : trustAvailable ? 'warn' : '',
                  label: t('current.trust'),
                  value: trusted
                    ? t('current.trusted')
                    : trustAvailable
                      ? t('current.untrusted')
                      : t('current.trustUnknown'),
                  sub: trust?.authority || state.publicBaseUrl || '',
                }),
              ),
              h(
                'div',
                { className: 'dra-current-entry' },
                h(
                  'div',
                  { className: 'dra-current-entry-main' },
                  h('div', { className: 'dra-metric-key', style: { marginBottom: '0' } }, t('current.entry')),
                  entry
                    ? h(
                        'div',
                        { className: 'dra-current-url' },
                        h('code', null, entry),
                        h(CopyButton, {
                          label: entry,
                          onCopy: () => onCopy('entry', entry),
                          copied: copied === 'entry',
                          t,
                        }),
                        h(
                          'a',
                          { className: 'dra-link-btn', href: entry, target: '_blank', rel: 'noreferrer' },
                          t('action.open'),
                          h(Icon, { name: 'external', size: 12 }),
                        ),
                      )
                    : h(
                        'div',
                        { className: 'dra-hint', style: { marginTop: '4px' } },
                        state.legacyEntry ? t('current.entryLegacy') : '—',
                      ),
                ),
              ),
              state.scheme === 'https'
                ? null
                : h(
                    'div',
                    { className: 'dra-audit-review dra-http-warning', role: 'status' },
                    h(
                      'div',
                      { className: 'dra-audit-warning-copy' },
                      h(Icon, { name: 'alert', size: 14 }),
                      h('span', null, t('current.httpWarning')),
                    ),
                  ),
              h(
                'div',
                { className: 'dra-meta-list dra-advanced', hidden: !showTech },
                h(
                  'span',
                  { className: 'dra-meta-item' },
                  `${t('current.user')}:`,
                  h('b', null, state.passwordUser || 'dsh'),
                ),
                h(
                  'span',
                  { className: 'dra-meta-item' },
                  `${t('current.transport')}:`,
                  h(
                    'b',
                    null,
                    state.scheme === 'https' ? t('current.transportHttps') : t('current.transportHttp'),
                  ),
                ),
                h(
                  'span',
                  { className: 'dra-meta-item' },
                  `${t('current.lastSetup')}:`,
                  h('b', null, state.configuredAt ? formatTime(state.configuredAt) : t('current.never')),
                ),
                state.rotatedAt
                  ? h(
                      'span',
                      { className: 'dra-meta-item' },
                      `${t('current.lastRotate')}:`,
                      h('b', null, formatTime(state.rotatedAt)),
                    )
                  : null,
              ),
              probe?.notes?.length
                ? h(
                    'div',
                    { className: 'dra-notes dra-advanced', hidden: !showTech },
                    h('div', { style: { fontWeight: 500 } }, t('current.notes')),
                    ...probe.notes.map((note, index) => h('div', { key: index }, `· ${note}`)),
                  )
                : null,
              h(
                'div',
                { className: 'dra-actions' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dra-btn dra-btn-secondary dra-btn-sm',
                    onClick: onProbe,
                    disabled: Boolean(busy),
                  },
                  h(Icon, { name: 'refresh', size: 14 }),
                  busy === 'status' ? t('action.checking') : t('action.check'),
                ),
                alive
                  ? h(
                      'button',
                      {
                        type: 'button',
                        className: 'dra-btn dra-btn-danger dra-btn-sm',
                        onClick: onStop,
                        disabled: Boolean(busy),
                      },
                      h(Icon, { name: 'stop', size: 13 }),
                      busy === 'stop' ? t('action.stopping') : t('action.stop'),
                    )
                  : null,
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dra-btn dra-btn-secondary dra-btn-sm',
                    onClick: () => setRotateOpen((v) => !v),
                    disabled: Boolean(busy),
                  },
                  h(Icon, { name: 'key', size: 14 }),
                  rotateOpen ? t('action.hideRotate') : t('action.rotate'),
                ),
                !trusted && trustAvailable
                  ? h(
                      'button',
                      {
                        type: 'button',
                        className: 'dra-btn dra-btn-secondary dra-btn-sm',
                        onClick: onTrust,
                        disabled: Boolean(busy),
                      },
                      h(Icon, { name: 'shield', size: 14 }),
                      t('action.trust'),
                    )
                  : null,
              ),
              h(
                'div',
                { className: 'dra-disclosure-row' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: cx('dra-disclosure-btn', showRuntime && 'is-open'),
                    'aria-expanded': showRuntime,
                    onClick: () => setShowRuntime((value) => !value),
                  },
                  h(Icon, { name: 'server', size: 13 }),
                  t('advanced.runtime'),
                  h(Icon, { name: 'chevron', size: 12 }),
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: cx('dra-disclosure-btn', showTech && 'is-open'),
                    'aria-expanded': showTech,
                    onClick: () => setShowTech((value) => !value),
                  },
                  h(Icon, { name: 'info', size: 13 }),
                  t('advanced.details'),
                  h(Icon, { name: 'chevron', size: 12 }),
                ),
              ),
              rotateOpen
                ? h(
                    'form',
                    { className: 'dra-rotate', onSubmit: onRotate, noValidate: true },
                    h(
                      'div',
                      { className: 'dra-card-title', style: { fontSize: '13.5px' } },
                      t('rotate.title'),
                    ),
                    h('p', { className: 'dra-rotate-desc' }, t('rotate.desc')),
                    h(
                      'div',
                      { className: 'dra-rotate-grid' },
                      h(
                        'div',
                        { className: 'dra-field' },
                        h(
                          'label',
                          { className: 'dra-label', htmlFor: 'dra-rotate-pass' },
                          t('rotate.newPassword'),
                        ),
                        h(
                          'div',
                          { className: 'dra-input-wrap' },
                          h('input', {
                            id: 'dra-rotate-pass',
                            className: 'dra-input',
                            type: showRotatePassword ? 'text' : 'password',
                            value: rotateForm.password,
                            onChange: rotateUpdatePass,
                            placeholder: t('rotate.newPasswordPlaceholder'),
                            autoComplete: 'new-password',
                            disabled: Boolean(busy),
                          }),
                          h(
                            'button',
                            {
                              type: 'button',
                              className: 'dra-eye',
                              onClick: () => setShowRotatePassword((v) => !v),
                              'aria-label': t(showRotatePassword ? 'form.hidePassword' : 'form.showPassword'),
                              disabled: Boolean(busy),
                            },
                            h(Icon, { name: showRotatePassword ? 'eyeOff' : 'eye', size: 16 }),
                          ),
                        ),
                      ),
                      h(
                        'div',
                        { className: 'dra-field' },
                        h(
                          'label',
                          { className: 'dra-label', htmlFor: 'dra-rotate-user' },
                          t('rotate.userLabel'),
                        ),
                        h('input', {
                          id: 'dra-rotate-user',
                          className: 'dra-input',
                          value: rotateForm.passwordUser,
                          onChange: rotateUpdateUser,
                          placeholder: t('rotate.userPlaceholder'),
                          autoComplete: 'off',
                          disabled: Boolean(busy),
                        }),
                      ),
                    ),
                    h(
                      'div',
                      { className: 'dra-rotate-actions' },
                      h(
                        'button',
                        {
                          type: 'submit',
                          className: 'dra-btn dra-btn-primary dra-btn-sm',
                          disabled: Boolean(busy),
                        },
                        h(Icon, { name: 'shield', size: 14 }),
                        busy === 'rotate' ? t('rotate.submitting') : t('rotate.submit'),
                      ),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'dra-btn dra-btn-secondary dra-btn-sm',
                          onClick: () => setRotateOpen(false),
                          disabled: Boolean(busy),
                        },
                        t('rotate.cancel'),
                      ),
                    ),
                  )
                : null,
            ),
      )
    }

    function RemoteAccessApp({ t }) {
      const [form, setForm] = useState(EMPTY_FORM)
      const [state, setState] = useState(null)
      const [trust, setTrust] = useState(null)
      const [probe, setProbe] = useState(null)
      const [loading, setLoading] = useState(true)
      const [loadError, setLoadError] = useState('')
      const [busy, setBusy] = useState('')
      const [notice, setNotice] = useState(null)
      const [success, setSuccess] = useState(null)
      const [copied, setCopied] = useState('')
      const [showPassword, setShowPassword] = useState(false)
      const [showRotatePassword, setShowRotatePassword] = useState(false)
      const [rotateOpen, setRotateOpen] = useState(false)
      const [editOpen, setEditOpen] = useState(false)
      const [rotateForm, setRotateForm] = useState({ password: '', passwordUser: '' })
      const [deviceId, setDeviceId] = useState('iphone18promax')
      const [detection, setDetection] = useState(null)
      const [detectionLoading, setDetectionLoading] = useState(false)
      const [audit, setAudit] = useState(null)
      const [auditLoading, setAuditLoading] = useState(false)
      const [auditBusy, setAuditBusy] = useState('')
      const initialized = useRef(false)
      const mounted = useRef(true)
      const copyTimer = useRef(null)
      const preflightSeq = useRef(0)
      const preflightAbort = useRef(null)
      const formRef = useRef(null)
      const serverInputRef = useRef(null)
      const auditUnknownRef = useRef(null)
      const auditSeqRef = useRef(0)
      const tRef = useRef(t)
      tRef.current = t

      const applySnapshot = useCallback((snapshot, hydrate) => {
        setState(snapshot?.state || null)
        setTrust(snapshot?.trust || null)
        if (hydrate) {
          setForm(hydrateForm(snapshot?.state))
          initialized.current = true
        }
      }, [])

      const syncState = useCallback(
        async (hydrate = false) => {
          const snapshot = await requestJson('state')
          if (!mounted.current) return
          applySnapshot(snapshot, hydrate)
          setLoadError('')
          return snapshot
        },
        [applySnapshot],
      )

      const runPreflight = useCallback(async () => {
        const seq = ++preflightSeq.current
        preflightAbort.current?.abort()
        const controller = new AbortController()
        preflightAbort.current = controller
        setDetectionLoading(true)
        const payload = {
          vpsHost: form.vpsHost.trim(),
          sshUser: form.sshUser.trim(),
          sshPort: Number(form.sshPort) || 22,
          sshKeyPath: form.sshKeyPath.trim(),
          domain: form.domain.trim(),
        }
        try {
          const body = await requestJson('preflight', {
            method: 'POST',
            body: JSON.stringify(payload),
            signal: controller.signal,
          })
          if (!mounted.current || seq !== preflightSeq.current) return
          setDetection(body)
          if (payload.sshKeyPath === '' && body.local?.recommendedKeyPath) {
            const recommended = body.local.recommendedKeyPath
            setForm((current) =>
              current.sshKeyPath.trim() === '' ? { ...current, sshKeyPath: recommended } : current,
            )
          }
        } catch (error) {
          if (!mounted.current || seq !== preflightSeq.current || controller.signal.aborted) return
          setDetection({
            local: null,
            trust: null,
            remote: { ok: false, stage: 'local', errorCode: 'failed', error: String(error?.message || '') },
          })
        } finally {
          if (mounted.current && seq === preflightSeq.current) setDetectionLoading(false)
        }
      }, [form.vpsHost, form.sshUser, form.sshPort, form.sshKeyPath, form.domain])

      const loadAudit = useCallback(async () => {
        if (!mounted.current) return
        const seq = ++auditSeqRef.current
        setAuditLoading(true)
        try {
          const body = await requestJson('sessions')
          if (!mounted.current || seq !== auditSeqRef.current) return
          const next = body?.audit || null
          setAudit(next)
          if (next?.ready) {
            const unknown = (next.devices || []).filter((device) => !device.trusted)
            const previous = auditUnknownRef.current
            if (previous) {
              const fresh = unknown.find((device) => !previous.includes(device.id))
              if (fresh) {
                setNotice({
                  kind: 'warn',
                  title: tRef
                    .current('audit.newDeviceNotice')
                    .replace('{label}', fresh.label)
                    .replace('{ip}', fresh.ip),
                })
              }
            }
            auditUnknownRef.current = unknown.map((device) => device.id)
          }
        } catch (error) {
          if (mounted.current && seq === auditSeqRef.current) {
            setAudit({
              ready: false,
              configured: true,
              error: String(error?.message || error),
              devices: [],
              total: 0,
              onlineCount: 0,
              unknownCount: 0,
            })
          }
        } finally {
          if (mounted.current && seq === auditSeqRef.current) setAuditLoading(false)
        }
      }, [])

      useEffect(() => {
        if (!state?.configured) {
          setAudit(null)
          auditUnknownRef.current = null
          return undefined
        }
        void loadAudit()
        const timer = window.setInterval(() => void loadAudit(), 20_000)
        return () => window.clearInterval(timer)
      }, [state?.configured, state?.tunnelAlive, loadAudit])

      useEffect(() => {
        mounted.current = true
        let timer = null
        const tick = async (first) => {
          try {
            const snapshot = await requestJson('state')
            if (!mounted.current) return
            applySnapshot(snapshot, first && !initialized.current)
            setLoadError('')
          } catch (error) {
            if (mounted.current && first) setLoadError(String(error?.message || error))
          } finally {
            if (mounted.current && first) setLoading(false)
          }
        }
        void tick(true)
        timer = setInterval(() => void tick(false), 5000)
        return () => {
          mounted.current = false
          clearInterval(timer)
          if (copyTimer.current) clearTimeout(copyTimer.current)
          preflightAbort.current?.abort()
        }
      }, [applySnapshot])

      useEffect(() => {
        if (busy === 'setup') return undefined
        const delay = form.vpsHost.trim() === '' ? 180 : 750
        const timer = setTimeout(() => void runPreflight(), delay)
        return () => clearTimeout(timer)
      }, [runPreflight, busy, trust?.trusted, state?.configured, state?.localPort, state?.tunnelAlive])

      const onCopy = useCallback(async (label, text) => {
        const ok = await copyToClipboard(text)
        if (!ok) return
        setCopied(label)
        if (copyTimer.current) clearTimeout(copyTimer.current)
        copyTimer.current = setTimeout(() => {
          if (mounted.current) setCopied('')
        }, 1800)
      }, [])

      const refreshClick = async () => {
        if (busy) return
        setBusy('state')
        try {
          await syncState(false)
        } catch (error) {
          setNotice({
            kind: 'error',
            title: t('notice.requestFailed.title'),
            message: String(error?.message || t('notice.unknown')),
          })
        } finally {
          if (mounted.current) setBusy('')
        }
      }

      const validationError = (payload) => {
        if (!payload.vpsHost.trim()) return t('validate.vps')
        if (!payload.sshUser.trim()) return t('validate.sshUser')
        const port = Number(payload.sshPort)
        if (!Number.isSafeInteger(port) || port < 1 || port > 65535) return t('validate.sshPort')
        if (payload.password && payload.password.length < 8) return t('validate.password')
        if (!/^[A-Za-z0-9._-]{1,32}$/u.test(payload.passwordUser.trim())) return t('validate.passwordUser')
        return ''
      }

      const onSetup = async (event) => {
        event.preventDefault()
        if (busy) return
        const payload = {
          vpsHost: form.vpsHost.trim(),
          sshUser: form.sshUser.trim(),
          sshPort: Number(form.sshPort),
          sshKeyPath: form.sshKeyPath.trim(),
          domain: form.domain.trim(),
          passwordUser: form.passwordUser.trim(),
          password: form.password,
        }
        const invalid = validationError(payload)
        if (invalid) {
          setNotice({ kind: 'error', title: invalid })
          return
        }
        setBusy('setup')
        setNotice(null)
        setSuccess(null)
        setProbe(null)
        try {
          const body = await requestJson('setup', { method: 'POST', body: JSON.stringify(payload) })
          if (!mounted.current) return
          // 失败不 hydrate：保留用户已填的服务器/密钥/域名，只有成功才用状态重置表单。
          applySnapshot(body, body.ok === true)
          setProbe({
            remoteListening: body.result?.ok === true,
            notes: Array.isArray(body.result?.steps) ? body.result.steps.slice(-3) : [],
          })
          if (body.ok) {
            setSuccess({
              kind: 'setup',
              result: body.result,
              generatedPassword: body.result?.generatedPassword || '',
            })
            setRotateOpen(false)
            setEditOpen(false)
            if (body.trust && body.trust.available !== false && !body.trust.trusted) {
              setNotice({
                kind: 'warn',
                title: t('notice.trustFailed.title'),
                message: body.trust.error || t('notice.trustAutoFailed'),
              })
            }
          } else if (body.result?.generatedPassword) {
            // 服务器已写入配置并生成密码，只是隧道未就绪：密码只显示一次，必须交付给用户。
            setSuccess({
              kind: 'setup',
              result: body.result,
              generatedPassword: body.result.generatedPassword,
            })
            setNotice({
              kind: 'warn',
              title: t('notice.setupPartial.title'),
              message: body.result?.error || '',
            })
          } else {
            setNotice({
              kind: 'error',
              title: t('notice.setupFailed.title'),
              message: body.result?.error || t('notice.unknown'),
            })
          }
        } catch (error) {
          if (mounted.current)
            setNotice({
              kind: 'error',
              title: t('notice.setupFailed.title'),
              message: String(error?.message || t('notice.unknown')),
            })
        } finally {
          if (mounted.current) setBusy('')
        }
      }

      const onProbe = async () => {
        if (busy) return
        setBusy('status')
        try {
          const body = await requestJson('status')
          if (!mounted.current) return
          applySnapshot(body, false)
          setProbe({
            remoteListening: body.result?.remoteListening === true,
            notes: body.result?.notes || [],
          })
        } catch (error) {
          if (mounted.current)
            setNotice({
              kind: 'error',
              title: t('notice.requestFailed.title'),
              message: String(error?.message || t('notice.unknown')),
            })
        } finally {
          if (mounted.current) setBusy('')
        }
      }

      const onStop = async () => {
        if (busy) return
        if (
          typeof window !== 'undefined' &&
          typeof window.confirm === 'function' &&
          !window.confirm(t('action.stopConfirm'))
        )
          return
        setBusy('stop')
        try {
          const body = await requestJson('stop', { method: 'POST', body: '{}' })
          if (!mounted.current) return
          applySnapshot(body, false)
          setProbe({ remoteListening: false, notes: [] })
          setSuccess(null)
          setNotice({
            kind: body.result?.stopped ? 'success' : 'info',
            title: t(body.result?.stopped ? 'notice.stopStopped.title' : 'notice.stopNone.title'),
          })
        } catch (error) {
          if (mounted.current)
            setNotice({
              kind: 'error',
              title: t('notice.requestFailed.title'),
              message: String(error?.message || t('notice.unknown')),
            })
        } finally {
          if (mounted.current) setBusy('')
        }
      }

      const onTrust = async () => {
        if (busy) return
        setBusy('trust')
        try {
          const body = await requestJson('trust', { method: 'POST', body: '{}' })
          if (!mounted.current) return
          await syncState(false)
          setNotice(
            body.ok
              ? { kind: 'success', title: t('notice.trustOk.title') }
              : { kind: 'error', title: t('notice.trustFailed.title'), message: body.trust?.error || '' },
          )
        } catch (error) {
          if (mounted.current)
            setNotice({
              kind: 'error',
              title: t('notice.trustFailed.title'),
              message: String(error?.message || t('notice.unknown')),
            })
        } finally {
          if (mounted.current) setBusy('')
        }
      }

      const onAutoStart = async (enabled) => {
        if (busy) return
        setBusy('autostart')
        try {
          const body = await requestJson('auto-start', { method: 'POST', body: JSON.stringify({ enabled }) })
          if (!mounted.current) return
          applySnapshot(body, false)
          setNotice({
            kind: 'success',
            title: t(enabled ? 'notice.autoStartOn.title' : 'notice.autoStartOff.title'),
          })
        } catch (error) {
          if (mounted.current) {
            setNotice({
              kind: 'error',
              title: t('notice.autoStartFailed.title'),
              message: String(error?.message || t('notice.unknown')),
            })
          }
        } finally {
          if (mounted.current) setBusy('')
        }
      }

      const onAutoRestart = async (enabled) => {
        if (busy) return
        setBusy('autorestart')
        try {
          const body = await requestJson('auto-restart', {
            method: 'POST',
            body: JSON.stringify({ enabled }),
          })
          if (!mounted.current) return
          applySnapshot(body, false)
          if (body.ok) {
            setNotice({
              kind: 'success',
              title: t(enabled ? 'notice.autoRestartOn.title' : 'notice.autoRestartOff.title'),
            })
          } else {
            setNotice({
              kind: 'error',
              title: t('notice.autoRestartFailed.title'),
              message: body.error || body.result?.error || t('notice.unknown'),
            })
          }
        } catch (error) {
          if (mounted.current) {
            setNotice({
              kind: 'error',
              title: t('notice.autoRestartFailed.title'),
              message: String(error?.message || t('notice.unknown')),
            })
          }
        } finally {
          if (mounted.current) setBusy('')
        }
      }

      const onTrustDevice = async (id, trusted) => {
        if (auditBusy) return
        setAuditBusy('trust')
        try {
          const body = await requestJson('sessions/trust', {
            method: 'POST',
            body: JSON.stringify({ id, trusted }),
          })
          if (!mounted.current) return
          // 写操作结果为准：让进行中的轮询响应过期，避免旧名单覆盖刚标的可信。
          auditSeqRef.current += 1
          setAudit(body.audit || null)
          auditUnknownRef.current = (body.audit?.devices || [])
            .filter((device) => !device.trusted)
            .map((device) => device.id)
          setNotice({
            kind: 'success',
            title: t(trusted ? 'audit.trustedNotice' : 'audit.untrustedNotice'),
          })
        } catch (error) {
          if (mounted.current) {
            setNotice({
              kind: 'error',
              title: t('audit.loadFailed'),
              message: String(error?.message || t('notice.unknown')),
            })
          }
        } finally {
          if (mounted.current) setAuditBusy('')
        }
      }

      const onDeployAudit = async () => {
        if (auditBusy) return
        setAuditBusy('deploy')
        try {
          await requestJson('sessions/setup', { method: 'POST', body: '{}' })
          if (!mounted.current) return
          setNotice({ kind: 'success', title: t('audit.deployed') })
          await loadAudit()
        } catch (error) {
          if (mounted.current) {
            setNotice({
              kind: 'error',
              title: t('audit.deployFailed'),
              message: String(error?.message || t('notice.unknown')),
            })
          }
        } finally {
          if (mounted.current) setAuditBusy('')
        }
      }

      const onForgetAudit = async (id, kind) => {
        if (auditBusy) return
        setAuditBusy('forget')
        try {
          const body = await requestJson('sessions/forget', {
            method: 'POST',
            body: JSON.stringify({ id, kind }),
          })
          if (!mounted.current) return
          auditSeqRef.current += 1
          setAudit(body.audit || null)
          auditUnknownRef.current = (body.audit?.devices || [])
            .filter((device) => !device.trusted)
            .map((device) => device.id)
          setNotice({
            kind: 'success',
            title: t('audit.forgotten'),
            message: kind === 'device' ? t('audit.forgetActiveHint') : '',
          })
        } catch (error) {
          if (mounted.current) {
            setNotice({
              kind: 'error',
              title: t('audit.forgetFailed'),
              message: String(error?.message || t('notice.unknown')),
            })
          }
        } finally {
          if (mounted.current) setAuditBusy('')
        }
      }

      const onRotate = async (event) => {
        event.preventDefault()
        if (busy) return
        if (rotateForm.password.length < 8) {
          setNotice({ kind: 'error', title: t('notice.rotateRequired') })
          return
        }
        setBusy('rotate')
        setNotice(null)
        setSuccess(null)
        try {
          const payload = { password: rotateForm.password }
          if (rotateForm.passwordUser.trim()) payload.passwordUser = rotateForm.passwordUser.trim()
          const body = await requestJson('rotate', { method: 'POST', body: JSON.stringify(payload) })
          if (!mounted.current) return
          applySnapshot(body, body.ok === true)
          if (body.ok) {
            setRotateForm({ password: '', passwordUser: '' })
            setRotateOpen(false)
            setSuccess({ kind: 'rotate', result: body.result, generatedPassword: '' })
            if (body.trust && body.trust.available !== false && !body.trust.trusted) {
              setNotice({
                kind: 'warn',
                title: t('notice.trustFailed.title'),
                message: body.trust.error || t('notice.trustAutoFailed'),
              })
            }
          } else {
            // 失败保留换密面板与输入，用户改一下即可重交。
            setNotice({
              kind: 'error',
              title: t('notice.rotateFailed.title'),
              message: body.result?.error || t('notice.unknown'),
            })
          }
        } catch (error) {
          if (mounted.current)
            setNotice({
              kind: 'error',
              title: t('notice.rotateFailed.title'),
              message: String(error?.message || t('notice.unknown')),
            })
        } finally {
          if (mounted.current) setBusy('')
        }
      }

      const dirtyRemote =
        Boolean(state?.configured) &&
        (form.vpsHost.trim() !== (state.vpsHost || '') ||
          form.domain.trim() !== (state.domain || '') ||
          form.passwordUser.trim() !== (state.passwordUser || ''))

      const progressText =
        busy === 'setup'
          ? t('progress.setup')
          : busy === 'status'
            ? t('progress.status')
            : busy === 'stop'
              ? t('progress.stop')
              : busy === 'rotate'
                ? t('progress.rotate')
                : busy === 'trust'
                  ? t('progress.trust')
                  : busy === 'autostart'
                    ? t('progress.autostart')
                    : busy === 'autorestart'
                      ? t('progress.autorestart')
                      : busy === 'state'
                        ? t('loading')
                        : ''

      if (loading && !state) {
        return h(
          'div',
          { className: 'dra-page' },
          h(
            'div',
            { className: 'dra-shell dra-loading' },
            h('span', { className: 'dra-big-spin' }),
            t('loading'),
          ),
        )
      }

      if (!state && loadError) {
        return h(
          'div',
          { className: 'dra-page' },
          h(
            'div',
            { className: 'dra-shell' },
            h(
              'div',
              { className: 'dra-load-error' },
              h('div', { className: 'dra-load-error-icon' }, h(Icon, { name: 'alert', size: 22 })),
              h('div', { className: 'dra-load-error-title' }, t('loadErrorTitle')),
              h('div', { className: 'dra-load-error-text' }, t('loadErrorHint')),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dra-btn dra-btn-primary',
                  onClick: () => {
                    setLoading(true)
                    syncState(true)
                      .catch((error) => setLoadError(String(error?.message || error)))
                      .finally(() => setLoading(false))
                  },
                },
                h(Icon, { name: 'refresh', size: 15 }),
                t('retry'),
              ),
            ),
          ),
        )
      }

      return h(
        'div',
        { className: 'dra-page' },
        h('style', { 'data-dsh-remote-access': 'panel' }, STYLE),
        h(
          'div',
          { className: 'dra-shell' },
          h(
            'header',
            { className: 'dra-head' },
            h(
              'div',
              { className: 'dra-head-main' },
              h('div', { className: 'dra-mark' }, h(Icon, { name: 'remote', size: 25 })),
              h(
                'div',
                null,
                h('div', { className: 'dra-kicker' }, t('kicker')),
                h('h1', { className: 'dra-title' }, t('title')),
                h('p', { className: 'dra-subtitle' }, t('subtitle')),
              ),
            ),
            h(
              'div',
              { className: 'dra-head-side' },
              h(
                'button',
                {
                  type: 'button',
                  role: 'switch',
                  'aria-checked': state?.autoStart !== false,
                  'aria-label': t('autostart.aria'),
                  title: t(state?.autoStart !== false ? 'autostart.descOn' : 'autostart.descOff'),
                  className: cx('dra-startup-toggle', state?.autoStart !== false && 'is-on'),
                  disabled: Boolean(busy) || loading,
                  onClick: () => onAutoStart(state?.autoStart === false),
                },
                h(Icon, { name: 'play', size: 12 }),
                h('span', { className: 'dra-startup-label' }, t('autostart.label')),
                h('span', { className: 'dra-startup-knob', 'aria-hidden': true }, h('i')),
              ),
              h(StatusPill, { t, state }),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dra-icon-btn',
                  onClick: refreshClick,
                  disabled: Boolean(busy),
                  'aria-label': t('refresh'),
                  title: t('refresh'),
                },
                h(Icon, { name: 'refresh', size: 15 }),
              ),
            ),
          ),
          h(
            'div',
            { className: 'dra-layout' },
            h(
              'main',
              { className: 'dra-main' },
              busy
                ? h(Notice, {
                    notice: {
                      kind: 'info',
                      title: progressText,
                      message: busy === 'setup' ? t('progress.setupHint') : '',
                    },
                    t,
                  })
                : null,
              h(Notice, { notice, t, onDismiss: () => setNotice(null) }),
              h(ResultCard, {
                t,
                success,
                state,
                trust,
                copied,
                onCopy,
                onDismiss: () => setSuccess(null),
              }),
              state?.configured
                ? h(CurrentCard, {
                    t,
                    state,
                    trust,
                    probe:
                      probe ||
                      (detection?.remote?.ok
                        ? { remoteListening: detection.remote.tunnelListening, notes: [] }
                        : null),
                    busy,
                    copied,
                    onCopy,
                    onProbe,
                    onStop,
                    onTrust,
                    onAutoRestart,
                    rotateOpen,
                    setRotateOpen,
                    rotateForm,
                    setRotateForm,
                    onRotate,
                    showRotatePassword,
                    setShowRotatePassword,
                  })
                : null,
              state?.configured
                ? h(SessionsCard, {
                    t,
                    audit,
                    loading: auditLoading,
                    busy: auditBusy,
                    onRefresh: () => void loadAudit(),
                    onTrust: onTrustDevice,
                    onForget: onForgetAudit,
                    onDeploy: onDeployAudit,
                    onOpenRotate: () => setRotateOpen(true),
                  })
                : null,
              state?.configured
                ? h(
                    'div',
                    { className: 'dra-edit-disclosure' },
                    h(
                      'button',
                      {
                        type: 'button',
                        className: cx(
                          'dra-btn dra-btn-secondary dra-btn-sm dra-edit-toggle',
                          editOpen && 'is-open',
                        ),
                        'aria-expanded': editOpen,
                        onClick: () => setEditOpen((value) => !value),
                      },
                      h(Icon, { name: 'server', size: 14 }),
                      t(editOpen ? 'edit.close' : 'edit.open'),
                      h(Icon, { name: 'chevron', size: 12 }),
                    ),
                    editOpen
                      ? h(SetupForm, {
                          t,
                          form,
                          setForm,
                          state,
                          busy,
                          onSubmit: onSetup,
                          showPassword,
                          setShowPassword,
                          detection,
                          detectionLoading,
                          onDetect: () => void runPreflight(),
                          formRef,
                          serverInputRef,
                        })
                      : null,
                  )
                : null,
              !state?.configured
                ? h(
                    'div',
                    { className: 'dra-requirements' },
                    h(Icon, { name: 'server', size: 14 }),
                    h('span', null, t('onboard.requirements')),
                  )
                : null,
              !state?.configured
                ? h(SetupForm, {
                    t,
                    form,
                    setForm,
                    state,
                    busy,
                    onSubmit: onSetup,
                    showPassword,
                    setShowPassword,
                    detection,
                    detectionLoading,
                    onDetect: () => void runPreflight(),
                    formRef,
                    serverInputRef,
                  })
                : null,
            ),
            h(PhonePreview, {
              t,
              form,
              setForm,
              state,
              busy,
              dirtyRemote,
              deviceId,
              onDevice: setDeviceId,
              onProbe,
              onRequestSetup: () => formRef.current?.requestSubmit(),
              onFocusServer: () => {
                const input = serverInputRef.current
                if (!input) return
                input.scrollIntoView({ behavior: 'smooth', block: 'center' })
                window.setTimeout(() => input.focus(), 120)
              },
            }),
          ),
        ),
      )
    }

    function apply(ctx) {
      // 连接态手机框会加载本机真实 DSH；镜像 iframe 内不再注册本插件面板，避免嵌套递归。
      if (typeof window !== 'undefined' && window.top && window.self && window.top !== window.self) return
      ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }), 'dsh-remote-access: panel locale')
      const t = ctx.locale.bind(NS)

      ctx.slots.inject('main', () =>
        ctx.slots.register({ name: 'main', key: KEY, locale: NS }, RemoteAccessApp),
      )
      ctx.effect(
        () =>
          ctx.slots.inject('sidebar.panellist', () =>
            ctx.slots.register(
              { name: 'sidebar.panellist', id: KEY, order: 6, locale: NS, label: () => t('entry') },
              PanelIcon,
            ),
          ),
        'dsh-remote-access: sidebar entry',
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply,
      __test: { ZH, EN, DEVICES, STYLE },
    }
  },
})
