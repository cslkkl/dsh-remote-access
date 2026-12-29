/**
 * 状态与持久化：把"当前这条链路是什么样"落成一份可读的 JSON，
 * 供工具返回、后续 setup 复用，也方便用户自己 cat 出来看。
 */

import { chmod, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/** 状态文件名。 */
const STATE_FILE = 'remote-access.json'

/**
 * 状态目录：`$DSH_HOME/dsh-remote-access/`。
 * @param {string} dshHome
 * @returns {string}
 */
export function stateDir(dshHome) {
  return join(dshHome, 'dsh-remote-access')
}

/**
 * 状态文件绝对路径。
 * @param {string} dshHome
 * @returns {string}
 */
export function statePath(dshHome) {
  return join(stateDir(dshHome), STATE_FILE)
}

/**
 * 读状态；不存在或损坏时返回 undefined（不抛）。
 * @param {string} dshHome
 * @returns {Promise<object|undefined>}
 */
export async function readState(dshHome) {
  try {
    const text = await readFile(statePath(dshHome), 'utf8')
    const parsed = JSON.parse(text)
    return typeof parsed === 'object' && parsed !== null ? parsed : undefined
  } catch {
    return undefined
  }
}

/**
 * 原子写状态：临时文件 0600 + rename，避免崩溃截断丢配置；
 * 状态文件含 gateSecret/哈希/预签 cookie，属敏感文件。
 * @param {string} dshHome
 * @param {object} state
 * @returns {Promise<void>}
 */
export async function writeState(dshHome, state) {
  const dir = stateDir(dshHome)
  await mkdir(dir, { recursive: true })
  const target = statePath(dshHome)
  const temp = `${target}.${process.pid}.${Date.now()}.tmp`
  try {
    await writeFile(temp, `${JSON.stringify(state, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
    try {
      await chmod(temp, 0o600)
    } catch {
      /* Windows ACL 由宿主环境决定，尽力收紧 */
    }
    await rename(temp, target)
  } catch (error) {
    await rmTemp(temp)
    throw error
  }
}

async function rmTemp(path) {
  try {
    await rm(path, { force: true })
  } catch {
    /* 清理失败不覆盖原错误 */
  }
}

/**
 * 生成一个 URL 安全的一次性密钥。
 *
 * 用 32 字符表、24 位，约 120 bit 熵 —— 足够挡住在线爆破，
 * 又不会长到手机上手输不可能（主要还是复制/扫码）。
 *
 * @param {number} [length]
 * @returns {string}
 */
export function generateGateSecret(length = 24) {
  const alphabet = 'abcdefghijkmnpqrstuvwxyz23456789'
  const bytes = new Uint8Array(length)
  // 用 crypto 而不是 Math.random：这个值是访问控制的唯一凭据。
  globalThis.crypto.getRandomValues(bytes)
  let out = ''
  for (const byte of bytes) out += alphabet[byte % alphabet.length]
  return out
}

/**
 * 生成一个人手可输的随机登录密码（大小写字母+数字，去掉易混淆字符）。
 *
 * @param {number} [length]
 * @returns {string}
 */
export function generatePassword(length = 16) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  const bytes = new Uint8Array(length)
  globalThis.crypto.getRandomValues(bytes)
  let out = ''
  for (const byte of bytes) out += alphabet[byte % alphabet.length]
  return out
}
