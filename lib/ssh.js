/**
 * SSH / 远端命令执行。全部走系统自带的 OpenSSH 客户端，
 * 不引入 npm 依赖（避免 native 模块与跨平台编译问题）。
 */

import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'

/**
 * 解析系统 ssh 可执行文件路径。
 * @returns {string}
 */
export function resolveSshBinary() {
  if (process.platform === 'win32') {
    const systemSsh = `${process.env.SystemRoot ?? 'C:\\Windows'}\\System32\\OpenSSH\\ssh.exe`
    if (existsSync(systemSsh)) return systemSsh
  }
  return 'ssh'
}

/**
 * 跑一条命令并收集输出。
 * @param {string} binary 可执行文件
 * @param {string[]} args 参数
 * @param {{timeoutMs?: number, input?: string}} [options]
 * @returns {Promise<{code: number, stdout: string, stderr: string}>}
 */
export function run(binary, args, options = {}) {
  const { timeoutMs = 60_000, input } = options
  return new Promise((resolve) => {
    let child
    try {
      child = spawn(binary, args, { windowsHide: true })
    } catch (error) {
      resolve({ code: -1, stdout: '', stderr: String(error?.message ?? error) })
      return
    }

    let stdout = ''
    let stderr = ''
    let settled = false
    const finish = (code) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve({ code, stdout, stderr })
    }

    const timer = setTimeout(() => {
      try {
        child.kill('SIGKILL')
      } catch {
        /* 进程可能已退出 */
      }
      stderr += `\n[timeout after ${timeoutMs}ms]`
      finish(-2)
    }, timeoutMs)

    child.stdout?.on('data', (chunk) => {
      stdout += String(chunk)
    })
    child.stderr?.on('data', (chunk) => {
      stderr += String(chunk)
    })
    child.on('error', (error) => {
      stderr += String(error?.message ?? error)
      finish(-1)
    })
    child.on('close', (code) => finish(code ?? -1))

    if (input !== undefined) {
      child.stdin?.end(input)
    } else {
      child.stdin?.end()
    }
  })
}

/**
 * 在远端主机上执行一条 shell 命令（经 ssh）。
 *
 * 命令以 stdin 传入 `bash -s`，避免引号/转义在多层 shell 之间打架 ——
 * 直接把脚本文本送过去最省心。
 *
 * @param {object} target
 * @param {string} target.host 远端主机
 * @param {number} [target.port] SSH 端口
 * @param {string} [target.user] 登录用户
 * @param {string} [target.keyPath] 私钥路径
 * @param {string} script 要执行的 shell 脚本
 * @param {{timeoutMs?: number}} [options]
 * @returns {Promise<{code: number, stdout: string, stderr: string}>}
 */
export async function sshExec(target, script, options = {}) {
  const args = ['-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=accept-new', '-o', 'ConnectTimeout=15']
  if (target.port !== undefined && target.port !== 22) args.push('-p', String(target.port))
  if (target.keyPath) args.push('-i', target.keyPath)
  args.push(`${target.user ?? 'root'}@${target.host}`)
  args.push('bash -s')

  return run(resolveSshBinary(), args, {
    timeoutMs: options.timeoutMs ?? 120_000,
    input: script,
  })
}

/**
 * 建立一条反向隧道（`-R`），后台常驻。
 *
 * 返回的子进程由调用方负责结束。`-N` 表示不执行远端命令，只做转发。
 *
 * @param {object} options
 * @param {string} options.host 远端主机
 * @param {number} [options.port] SSH 端口
 * @param {string} [options.user] 登录用户
 * @param {string} [options.keyPath] 私钥路径
 * @param {number} options.remotePort 远端监听端口
 * @param {number} options.localPort 本地目标端口
 * @param {string} [options.localHost] 本地目标地址，默认 127.0.0.1
 * @returns {{child: import('node:child_process').ChildProcess, describe: () => string}}
 */
export function spawnTunnel(options) {
  const { host, port, user, keyPath, remotePort, localPort, localHost = '127.0.0.1' } = options

  const args = [
    '-N',
    // HTTP 压缩由服务器 Caddy 负责，但它在反向隧道出口之后；先让 SSH 压缩原始页面/JS，减少上行流量。
    '-C',
    '-o',
    'BatchMode=yes',
    '-o',
    'ExitOnForwardFailure=yes',
    '-o',
    'ServerAliveInterval=25',
    '-o',
    'ServerAliveCountMax=3',
    '-o',
    'StrictHostKeyChecking=accept-new',
    '-o',
    'TCPKeepAlive=yes',
  ]
  if (port !== undefined && port !== 22) args.push('-p', String(port))
  if (keyPath) args.push('-i', keyPath)
  args.push('-R', `${remotePort}:${localHost}:${localPort}`)
  args.push(`${user ?? 'root'}@${host}`)

  const child = spawn(resolveSshBinary(), args, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] })
  // spawn 失败（例如本机没装 OpenSSH 客户端）会异步发 error；默认无人监听会拖垮宿主。
  // 这里保底吞掉错误，调用方仍可挂自己的 error 监听做重试与状态更新。
  child.on('error', () => {})
  // stderr 没人读取；持续排空，避免子进程写满管道后阻塞。
  child.stderr?.on('error', () => {})
  child.stderr?.resume()

  return {
    child,
    describe: () => `ssh ${args.join(' ')}`,
  }
}

/**
 * TCP 探活。
 * @param {string} host
 * @param {number} port
 * @param {number} [timeoutMs]
 * @returns {Promise<boolean>}
 */
export function probePort(host, port, timeoutMs = 1_500) {
  return new Promise((resolve) => {
    let settled = false
    const done = (value) => {
      if (settled) return
      settled = true
      resolve(value)
    }

    // 用 net 而不是 fetch：这里只关心 TCP 能不能连上。
    import('node:net')
      .then(({ connect }) => {
        const socket = connect({ host, port })
        const timer = setTimeout(() => {
          socket.destroy()
          done(false)
        }, timeoutMs)
        socket.once('connect', () => {
          clearTimeout(timer)
          socket.destroy()
          done(true)
        })
        socket.once('error', () => {
          clearTimeout(timer)
          done(false)
        })
      })
      .catch(() => done(false))
  })
}
