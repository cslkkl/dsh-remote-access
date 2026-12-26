/**
 * 语法检查。本仓无编译步骤，lib/ 即产物，所以这条是唯一的结构性门禁。
 */

import { readdirSync, statSync } from 'node:fs'
import { join, extname } from 'node:path'
import { spawnSync } from 'node:child_process'

const roots = ['lib', 'scripts']
const files = []

/** 递归收集 .js / .mjs 文件。 */
function walk(dir) {
  let entries
  try {
    entries = readdirSync(dir)
  } catch {
    return
  }
  for (const entry of entries) {
    if (entry === 'node_modules') continue
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) walk(full)
    else if (['.js', '.mjs'].includes(extname(entry))) files.push(full)
  }
}

for (const root of roots) walk(root)

let failed = 0
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' })
  if (result.status === 0) {
    console.log(`ok   ${file}`)
  } else {
    failed += 1
    console.error(`FAIL ${file}`)
    console.error(result.stderr?.trim())
  }
}

console.log(`\n${files.length - failed}/${files.length} 通过`)
process.exit(failed === 0 ? 0 : 1)
