// Produce and check the whole workflow on a fictional catalog. No network or credentials.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { invoke, unpack } from './fixtures.mjs'

const dir = process.argv[2] ? resolve(process.argv[2]) : mkdtempSync(join(tmpdir(), 'toolfold-demo-'))
if (process.argv[2]) {
  mkdirSync(dirname(dir), { recursive: true })
  mkdirSync(dir)
}
const path = (f) => join(dir, f)
const get = (f) => JSON.parse(readFileSync(path(f), 'utf8'))
const put = (f, s) => writeFileSync(path(f), JSON.stringify(s, null, 2), { flag: 'wx' })
const app = resolve('dist/locale-slice.html')
const labels = {
  en: 'Preferences',
  es: 'Preferencias',
  fr: 'Préférences',
  de: 'Einstellungen',
  it: 'Preferenze',
  pt: 'Preferências',
  ja: '環境設定',
  ko: '환경설정',
  'zh-CN': '偏好设置',
  'zh-TW': '偏好設定',
  nl: 'Voorkeuren',
  pl: 'Preferencje',
  sv: 'Inställningar',
  tr: 'Tercihler',
  id: 'Preferensi',
}
const prefix = 'editor.'
const format = (n) => String(n).padStart(4, '0')
const catalog = Object.fromEntries(
  Array.from({ length: 1823 }, (_, i) => [
    (i < 37 ? prefix : 'application.') + 'label_' + format(i),
    Object.fromEntries(
      Object.entries(labels).map(([lang, label]) => [lang, label + ' · ' + format(i) + ' · {{name}}']),
    ),
  ]),
)
const commands = ['--input', 'catalog.json', '--set', 'prefix=' + prefix]
try {
  put('catalog.json', catalog)
  invoke(dir, ['run', app, ...commands, '--out', 'review.json'])
  const review = get('review.json')
  assert.equal(Object.keys(review.entries).length, 37)
  const key = 'editor.label_0012'
  review.entries[key].after = '编辑器设置 · 0012 · {{name}}'
  put('edited.json', review)
  // Give the same tool to an agent. The resulting skill carries its own runtime.
  invoke(dir, ['skill', app, '--out', 'tool.zip'])
  unpack(readFileSync(path('tool.zip')), dir)
  const agent = path('toolfold-locale-slice/scripts/run.mjs')
  invoke(dir, ['test'], { program: agent })
  const patch = ['--file', 'review=edited.json']
  invoke(dir, ['run', ...commands, ...patch, '--out', 'merged.json'], { program: agent })
  invoke(dir, ['run', app, ...commands, ...patch, '--out', 'second.json'])
  assert.ok(readFileSync(path('merged.json')).equals(readFileSync(path('second.json'))))
  const merged = get('merged.json')
  assert.deepEqual(catalog, get('catalog.json'))
  const changed = []
  for (const [id, row] of Object.entries(merged)) {
    for (const [lang, s] of Object.entries(row)) if (catalog[id][lang] !== s) changed.push([id, lang])
  }
  assert.deepEqual(changed, [[key, 'zh-CN']])
  const expected = structuredClone(catalog)
  expected[key]['zh-CN'] = review.entries[key].after
  assert.deepEqual(merged, expected)
  const conflict = invoke(
    dir,
    ['run', app, '--input', 'merged.json', '--set', 'prefix=' + prefix, ...patch],
    { status: 1 },
  )
  assert.match(conflict.stderr, /Changed since extraction/)
  console.log(
    'Synthetic catalog · 1,823 keys × 15 languages ·',
    statSync(path('catalog.json')).size,
    'bytes',
  )
  console.log('Review file · 37 entries ·', statSync(path('review.json')).size, 'bytes')
  console.log(
    'CLI and exported skill · identical results · 1 value changed · 27,344 unchanged · stale edit rejected',
  )
  if (process.argv[2]) console.log('Files saved in', dir)
} finally {
  if (!process.argv[2]) rmSync(dir, { recursive: true, force: true })
}
