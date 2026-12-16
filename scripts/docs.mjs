import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { invoke } from './fixtures.mjs'
const docs = [
  ...readdirSync('.').filter((x) => x.endsWith('.md')),
  ...readdirSync('docs')
    .filter((x) => x.endsWith('.md'))
    .map((x) => 'docs/' + x),
  'skills/toolfold/SKILL.md',
]
const dir = mkdtempSync(join(tmpdir(), 'toolfold-docs-'))
let links = 0,
  examples = 0
try {
  for (const doc of docs) {
    const md = readFileSync(doc, 'utf8')
    for (const [, url] of md.matchAll(/\]\(([^()\s]+)\)/g)) {
      if (url.startsWith('https://yfengj.github.io/toolfold/')) {
        const { hash, pathname } = new URL(url)
        const id = hash.split('/')[1]
        const artifact = id ? id + '.html' : pathname.slice('/toolfold/'.length) || 'index.html'
        assert.ok(existsSync('dist/' + artifact), doc + ' links to missing artifact ' + artifact)
      } else if (!/^(?:https?:|#|mailto:)/i.test(url)) {
        assert.ok(
          existsSync(resolve(dirname(doc), decodeURIComponent(url.split('#')[0]))),
          doc + ' links to missing file ' + url,
        )
      }
      links++
    }
    for (const [, type, code] of md.matchAll(/^```(json|js|javascript)\n([\s\S]*?)^```/gm)) {
      if (type === 'json') {
        JSON.parse(code)
        examples++
        continue
      }
      if (!code.trimStart().startsWith('tool(')) continue
      const path = join(dir, 'example-' + examples + '.tool.js')
      writeFileSync(path, code)
      const { tests, exampleError } = JSON.parse(invoke(dir, ['test', path, '--json']).stdout)
      assert.equal(exampleError, null)
      assert.ok(tests.length > 0 && tests.every((t) => t.pass))
      const built = JSON.parse(invoke(dir, ['build', path, '--out', path + '.html']).stdout)
      assert.equal(built.tests, tests.length)
      assert.equal(
        invoke(dir, ['run', path + '.html', '--example']).stdout,
        invoke(dir, ['run', path, '--example']).stdout,
      )
      examples++
    }
  }
  assert.ok(examples >= 4)
  console.log(
    docs.length,
    'documents ·',
    links,
    'links scanned ·',
    examples,
    'executable or JSON blocks checked',
  )
} finally {
  rmSync(dir, { recursive: true, force: true })
}
