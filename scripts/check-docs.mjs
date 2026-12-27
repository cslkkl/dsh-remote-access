/**
 * 文档网络自检：本地链接可解析、每个可维护目录有双件。
 *
 * 这里做的是轻量版，覆盖本仓实际用到的形态；Markdown 锚点与 GitHub 语义的
 * 完整校验交给 maintenance-flow skill 的 check-markdown-links.py。
 */

import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** 需要双件的目录（相对项目根）。docs/ 只有两个文件，按档位不建双件。 */
const dualFileDirs = ['lib', '.agents/notes']

let problems = 0
/** 报告一条问题。 */
function problem(message) {
  problems += 1
  console.error(`FAIL ${message}`)
}

/** 递归收集 Markdown 文件。 */
function collectMarkdown(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === '.git' || entry === 'dist') continue
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) collectMarkdown(full, out)
    else if (entry.endsWith('.md')) out.push(full)
  }
  return out
}

const files = collectMarkdown(root)
const linkPattern = /\[[^\]]*\]\(([^)\s]+)\)/g

for (const file of files) {
  const text = readFileSync(file, 'utf8')
  for (const match of text.matchAll(linkPattern)) {
    const target = match[1]
    if (/^(https?:|mailto:|#)/.test(target)) continue
    const withoutAnchor = target.split('#')[0]
    if (withoutAnchor === '') continue
    const resolved = resolve(dirname(file), withoutAnchor)
    if (!existsSync(resolved)) {
      problem(`${file.replace(root + '\\', '')} → 链接目标不存在: ${target}`)
    }
  }
}

for (const dir of dualFileDirs) {
  const base = join(root, dir)
  for (const required of ['AGENTS.md', 'README.md']) {
    if (!existsSync(join(base, required))) {
      problem(`${dir}/ 缺 ${required}（可维护目录应成对存在）`)
    }
  }
}

for (const required of ['README.md', 'AGENTS.md', 'docs/ARCHITECTURE.md']) {
  if (!existsSync(join(root, required))) problem(`缺必需文件 ${required}`)
}

console.log(`扫描 ${files.length} 个 Markdown 文件`)
console.log(problems === 0 ? '文档网络无问题' : `${problems} 个问题`)
process.exit(problems === 0 ? 0 : 1)
