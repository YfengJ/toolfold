import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { unzipSync } from 'fflate'

export const runner = resolve('dist/toolfold.mjs')
export const sample = [
  { id: 17, title: 'First', labels: ['服务端', 'ui'], author: { name: 'Ada' }, closedAt: null },
  {
    id: 22,
    title: 'A "quoted" title',
    labels: [],
    author: { name: 'Lin', bot: false },
    closedAt: '2026-11-19',
    votes: 0,
  },
  {
    id: 31,
    title: 'A private input marker: NOT-IN-APP-97531',
    labels: ['🍃'],
    author: null,
    closedAt: null,
    'line\nbreak': true,
  },
]
export const data = JSON.stringify(sample)
export const expected =
  'export type IssueList = Array<{\n  id: number\n  title: string\n  labels: Array<string>\n  author: {\n    name: string\n    bot?: boolean\n  } | null\n  closedAt: string | null\n  votes?: number\n  "line\\nbreak"?: boolean\n}>\n'
export function invoke(cwd, args, { input = '', status = 0, program = runner } = {}) {
  const r = spawnSync(process.execPath, [program, ...args], {
    cwd,
    input,
    encoding: 'utf8',
    maxBuffer: 12 * 1024 * 1024,
    timeout: 30000,
  })
  assert.ifError(r.error)
  assert.equal(
    r.status,
    status,
    JSON.stringify(args).slice(0, 128) + '\n' + r.stderr.slice(-1000) + '\n' + r.stdout.slice(0, 250),
  )
  if (status === 0) assert.equal(r.stderr, '')
  return r
}
// Headless WebKit on macOS can report <html> as the pointer target even with
// a single native input. Check the hit target and use the keyboard there.
// Linux CI and the other two engines exercise the same path by pointer.
export async function activate(engine, locator, key = 'Enter') {
  if (engine !== 'webkit' || process.platform !== 'darwin') return locator.click()
  await locator.scrollIntoViewIfNeeded()
  assert.ok(
    await locator.evaluate((node) => {
      const r = node.getBoundingClientRect()
      return node.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
    }),
  )
  await locator.press(key)
}

export function unpack(bytes, root) {
  const files = unzipSync(bytes)
  for (const [file, data] of Object.entries(files)) {
    assert.match(file, /^[\w./-]+$/)
    assert.ok(!file.includes('..') && !file.startsWith('/'))
    const path = join(root, file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, data)
  }
  return Object.keys(files)
}
