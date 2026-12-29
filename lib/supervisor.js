/**
 * DSH 外部守护进程。
 *
 * DSH 进程退出后，宿主里的插件也随进程消失，无法从内部“复活”自己。
 * 因此面板开启「意外退出后自动重启」时，由 Host 启动本文件的 detached 守护进程：
 * 它先监视启动它的 DSH PID，退出后以相同 Node 可执行文件、CLI 入口、参数、cwd、env
 * 在后台重新拉起 DSH；之后直接监视 ChildProcess。状态写入 supervisor.json 供面板轮询。
 *
 * 仅使用 Node 内置模块，确保作为 DSH bundle 的独立文件可直接运行。
 */

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SUPERVISOR_FILE = fileURLToPath(import.meta.url)
const PLUGIN_STATE_DIR = 'dsh-remote-access'
const STATUS_FILE = 'supervisor.json'
const STOP_FILE = 'supervisor.stop'
const PLUGIN_STATE_FILE = 'remote-access.json'
const FAST_RESTART_MS = 60_000
const MAX_BACKOFF_MS = 60_000

/**
 * @param {number} ms
 */
function sleep(ms) {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms))
}

/**
 * @param {string} dshHome
 */
export function supervisorPaths(dshHome) {
  const dir = join(dshHome, PLUGIN_STATE_DIR)
  return {
    dir,
    status: join(dir, STATUS_FILE),
    stopMarker: join(dir, STOP_FILE),
    pluginState: join(dir, PLUGIN_STATE_FILE),
  }
}

/**
 * 判断 PID 是否仍存活（不向目标发终止信号）。
 * @param {unknown} pid
 */
export function isPidAlive(pid) {
  if (!Number.isSafeInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error?.code === 'EPERM'
  }
}

/**
 * 原子写守护状态，避免面板读到半截 JSON。
 * @param {string} statusPath
 * @param {Record<string, unknown>} status
 */
function writeStatus(statusPath, status) {
  try {
    const next = { ...status, updatedAt: new Date().toISOString() }
    const temp = `${statusPath}.${process.pid}.tmp`
    writeFileSync(temp, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
    renameSync(temp, statusPath)
  } catch {
    // 状态写失败不终止守护主流程。
  }
}

/**
 * 读取守护状态并校验 PID；过期记录返回 active=false。
 * @param {string} dshHome
 */
export function getSupervisorInfo(dshHome) {
  const paths = supervisorPaths(dshHome)
  let saved = {}
  try {
    saved = JSON.parse(readFileSync(paths.status, 'utf8'))
  } catch {
    saved = {}
  }
  const active = saved.state !== 'stopped' && isPidAlive(saved.pid)
  return {
    active,
    pid: active ? saved.pid : null,
    childPid: active && isPidAlive(saved.childPid) ? saved.childPid : null,
    state: active ? saved.state || 'watching' : 'stopped',
    mode: saved.mode === 'desktop' ? 'desktop' : 'cli',
    restarts: Number.isSafeInteger(saved.restarts) ? saved.restarts : 0,
    lastExitCode: saved.lastExitCode ?? null,
    lastSignal: typeof saved.lastSignal === 'string' ? saved.lastSignal : '',
    lastExitAt: typeof saved.lastExitAt === 'string' ? saved.lastExitAt : '',
    nextRestartAt: active && typeof saved.nextRestartAt === 'string' ? saved.nextRestartAt : '',
    startedAt: typeof saved.startedAt === 'string' ? saved.startedAt : '',
    lastError: typeof saved.lastError === 'string' ? saved.lastError : '',
    error: '',
  }
}

/**
 * 正常退出 DSH 前留下的标记：守护看到后不再拉起，避免用户 Ctrl+C 后又被启动。
 * @param {string} dshHome
 */
export function markIntentionalStop(dshHome) {
  try {
    const paths = supervisorPaths(dshHome)
    mkdirSync(paths.dir, { recursive: true })
    writeFileSync(paths.stopMarker, String(Date.now()), 'utf8')
  } catch {
    // 标记失败不阻塞清理。
  }
}

/**
 * 停止守护进程，仅结束守护自身，已由它启动的 DSH 子进程继续运行。
 * @param {string} dshHome
 */
export function stopSupervisor(dshHome) {
  const paths = supervisorPaths(dshHome)
  const info = getSupervisorInfo(dshHome)
  if (info.active && info.pid !== process.pid) {
    try {
      process.kill(info.pid, 'SIGTERM')
    } catch {
      // 已退出
    }
  }
  try {
    rmSync(paths.status, { force: true })
    rmSync(paths.stopMarker, { force: true })
  } catch {
    // 忽略清理失败
  }
  return { ...info, active: false, pid: null, childPid: null, state: 'stopped' }
}

/**
 * 确保外部守护进程存在；已存活时不重复拉起。
 * @param {{dshHome: string, parentPid?: number, nodePath?: string, entry?: string, args?: string[], cwd?: string, env?: NodeJS.ProcessEnv, timeoutMs?: number, mode?: 'cli' | 'desktop'}} options
 */
/**
 * 进程内串行：apply 的自动布置与面板开关可能并发进入，两个都通过
 * `existing.active` 检查会各起一个守护，之后互相踩状态文件与重启。
 */
let ensureChain = Promise.resolve()
export function ensureSupervisor(options) {
  const run = ensureChain.then(
    () => ensureSupervisorOnce(options),
    () => ensureSupervisorOnce(options),
  )
  ensureChain = run.then(
    () => {},
    () => {},
  )
  return run
}

async function ensureSupervisorOnce(options) {
  const {
    dshHome,
    parentPid = process.ppid,
    nodePath = process.execPath,
    entry = process.argv[1],
    args = process.argv.slice(2),
    cwd = process.cwd(),
    env = process.env,
    timeoutMs = 2500,
    mode = 'cli',
  } = options ?? {}
  if (typeof dshHome !== 'string' || dshHome === '') {
    return { ...getSupervisorInfo(''), active: false, error: '缺少 DSH_HOME' }
  }
  const paths = supervisorPaths(dshHome)
  const existing = getSupervisorInfo(dshHome)
  rmSync(paths.stopMarker, { force: true })
  if (existing.active) return { ...existing, started: false, error: '' }
  if (mode === 'cli' && (typeof entry !== 'string' || entry === '' || !existsSync(entry))) {
    return { ...existing, active: false, error: '无法确定 DSH CLI 入口，守护未启动' }
  }
  try {
    mkdirSync(paths.dir, { recursive: true })
    rmSync(paths.status, { force: true })
  } catch {
    // 后续 spawn/status 会给出具体错误
  }
  const childArgs = [
    SUPERVISOR_FILE,
    '--supervisor',
    '--parent-pid',
    String(parentPid),
    '--node',
    nodePath,
    '--entry',
    entry,
    '--cwd',
    cwd,
    '--dsh-home',
    dshHome,
    '--mode',
    mode === 'desktop' ? 'desktop' : 'cli',
    '--',
    ...args,
  ]
  // Desktop：宿主进程是 Electron GUI；守护自身用同一 exe 的 Node 模式运行，
  // 之后重新拉起桌面应用时必须移除 ELECTRON_RUN_AS_NODE，恢复 GUI 主进程。
  const guardEnv = mode === 'desktop' ? { ...env, ELECTRON_RUN_AS_NODE: '1' } : env
  let spawnError = ''
  let guard
  try {
    guard = spawn(nodePath, childArgs, {
      cwd,
      env: guardEnv,
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    })
    guard.once('error', (error) => {
      spawnError = String(error?.message ?? error)
    })
    guard.unref()
  } catch (error) {
    return { ...existing, active: false, error: String(error?.message ?? error) }
  }
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (spawnError !== '') return { ...existing, active: false, error: spawnError }
    const info = getSupervisorInfo(dshHome)
    if (info.active && info.pid === guard.pid) return { ...info, started: true, error: '' }
    // 另一进程已抢先就绪：让位并回收自己派生的守护，避免双守护。
    if (info.active && info.pid !== guard.pid) {
      try {
        guard.kill('SIGKILL')
      } catch {
        /* 已退出 */
      }
      return { ...info, started: false, error: '' }
    }
    await sleep(50)
  }
  return { ...getSupervisorInfo(dshHome), active: false, error: spawnError || '守护进程未在限定时间内就绪' }
}

/**
 * 守护应停止：收到信号、检测到正常退出标记，或插件状态已关闭 autoRestart。
 * @param {string} dshHome
 */
function shouldStop(dshHome) {
  const paths = supervisorPaths(dshHome)
  if (existsSync(paths.stopMarker)) return true
  try {
    const state = JSON.parse(readFileSync(paths.pluginState, 'utf8'))
    if (state?.autoRestart === false) return true
  } catch {
    // 状态暂不可读时不据此停止
  }
  return false
}

/**
 * 解析守护进程参数：`--supervisor flags... -- dsh args...`。
 * @param {string[]} argv
 */
function parseSupervisorArgs(argv) {
  const flags = {}
  const separator = argv.indexOf('--')
  const head = separator === -1 ? argv : argv.slice(0, separator)
  const args = separator === -1 ? [] : argv.slice(separator + 1)
  for (let index = 0; index < head.length; index += 2) {
    const key = head[index]
    const value = head[index + 1]
    if (typeof key === 'string' && key.startsWith('--') && typeof value === 'string') {
      flags[key.slice(2)] = value
    }
  }
  return { flags, args }
}

/**
 * @param {import('node:child_process').ChildProcess} child
 */
function waitForChildExit(child) {
  return new Promise((resolveExit) => {
    let settled = false
    const done = (value) => {
      if (settled) return
      settled = true
      resolveExit(value)
    }
    child.once('error', (error) => done({ code: null, signal: null, error: String(error?.message ?? error) }))
    child.once('exit', (code, signal) => done({ code, signal: signal ?? '', error: '' }))
  })
}

/**
 * 守护主循环。
 * @param {{flags: Record<string, string>, args: string[]}} parsed
 */
async function runSupervisor({ flags, args }) {
  const dshHome = flags['dsh-home']
  const parentPid = Number(flags['parent-pid'])
  const nodePath = flags.node
  const entry = flags.entry
  const cwd = flags.cwd || process.cwd()
  const mode = flags.mode === 'desktop' ? 'desktop' : 'cli'
  if (!dshHome || !nodePath || (mode === 'cli' && !entry)) {
    process.exitCode = 1
    return
  }
  const paths = supervisorPaths(dshHome)
  mkdirSync(paths.dir, { recursive: true })
  rmSync(paths.stopMarker, { force: true })

  let stopping = false
  let ownedChild = null
  const status = {
    pid: process.pid,
    mode,
    childPid: parentPid,
    state: 'watching',
    restarts: 0,
    lastExitCode: null,
    lastSignal: '',
    lastExitAt: '',
    nextRestartAt: '',
    startedAt: new Date().toISOString(),
    lastError: '',
  }
  const stopNow = () => {
    if (stopping) return
    stopping = true
    if (ownedChild) {
      ownedChild.removeAllListeners()
      ownedChild.unref()
      ownedChild = null
    }
    status.state = 'stopped'
    status.childPid = null
    status.nextRestartAt = ''
    writeStatus(paths.status, status)
    process.exit(0)
  }
  process.on('SIGTERM', stopNow)
  process.on('SIGINT', stopNow)
  writeStatus(paths.status, status)

  // 第一阶段：当前 DSH 由用户/系统启动，守护只轮询它是否还活着。
  while (isPidAlive(parentPid) && !stopping) await sleep(400)
  if (stopping) return
  if (shouldStop(dshHome)) {
    status.state = 'stopped'
    status.childPid = null
    writeStatus(paths.status, status)
    return
  }

  // 第二阶段：由守护启动并直接监视新的 DSH 子进程；快速反复退出时指数退避。
  let delay = 0
  let backoff = 1000
  while (!stopping) {
    if (delay > 0) {
      status.state = 'restarting'
      status.nextRestartAt = new Date(Date.now() + delay).toISOString()
      writeStatus(paths.status, status)
      await sleep(delay)
    }
    if (shouldStop(dshHome)) break
    const startedAt = Date.now()
    status.restarts += 1
    status.state = 'watching'
    status.nextRestartAt = ''
    status.lastError = ''
    let child
    try {
      const restartEnv = { ...process.env }
      if (mode === 'desktop') delete restartEnv.ELECTRON_RUN_AS_NODE
      child = spawn(nodePath, mode === 'desktop' ? args : [entry, ...args], {
        cwd,
        env: restartEnv,
        stdio: 'ignore',
        // Desktop 要重新显示真实应用窗口；CLI 的 dsh web 继续隐藏后台运行。
        windowsHide: mode !== 'desktop',
      })
    } catch (error) {
      status.lastError = String(error?.message ?? error)
      delay = backoff
      backoff = Math.min(backoff * 2, MAX_BACKOFF_MS)
      continue
    }
    ownedChild = child
    status.childPid = child.pid ?? null
    writeStatus(paths.status, status)
    const exit = await waitForChildExit(child)
    ownedChild = null
    if (stopping || shouldStop(dshHome)) break
    status.lastExitCode = exit.code
    status.lastSignal = exit.signal
    status.lastExitAt = new Date().toISOString()
    if (exit.error !== '') status.lastError = exit.error
    const uptime = Date.now() - startedAt
    if (uptime >= FAST_RESTART_MS) backoff = 1000
    delay = uptime >= FAST_RESTART_MS ? 1000 : backoff
    backoff = Math.min(Math.max(backoff * 2, 2000), MAX_BACKOFF_MS)
  }
  status.state = 'stopped'
  status.childPid = null
  status.nextRestartAt = ''
  writeStatus(paths.status, status)
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : ''
if (process.argv.includes('--supervisor') && invokedPath === resolve(SUPERVISOR_FILE)) {
  const argv = process.argv.slice(process.argv.indexOf('--supervisor') + 1)
  void runSupervisor(parseSupervisorArgs(argv)).catch((error) => {
    process.stderr.write(`dsh-remote-access supervisor: ${String(error?.stack ?? error)}\n`)
    process.exitCode = 1
  })
}
