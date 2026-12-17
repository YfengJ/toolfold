import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { zipSync } from 'fflate'
import { invoke, unpack } from './fixtures.mjs'
import { demoInput } from './sample.mjs'
import { guide } from './starter-guide.mjs'

function sums(files) {
  return Object.keys(files)
    .sort()
    .map((name) => createHash('sha256').update(files[name]).digest('hex') + '  ' + name + '\n')
    .join('')
}

// Build from the verified round trip, never from a developer's output or a live session.
// Only the example changes. Generate the fixture lazily so each run doesn't also
// allocate a second catalog in the guest. The CLI validates the resulting tool.
export function writeStarter(dir) {
  const read = (name) => readFileSync(join(dir, name))
  const canonical = readFileSync('examples/locale-slice.tool.js', 'utf8').replace(/\r\n?/g, '\n')
  assert.match(canonical, /^tool\(\{/)
  const source = `// Recreate the walkthrough's fictional catalog when the example is requested.
${demoInput.toString()}

function withCatalog(definition) {
  tool({
    ...definition,
    get example() {
      return demoInput()
    },
  })
}

${canonical.replace(/^tool\(/, 'withCatalog(')}`
  writeFileSync(join(dir, 'walkthrough.tool.js'), source, { flag: 'wx' })
  const app = 'locale-slice.html'
  invoke(dir, ['build', 'walkthrough.tool.js', '--out', app])
  const run = (...args) => invoke(dir, ['run', app, '--example', ...args]).stdout
  assert.equal(run(), read('review.json').toString())
  assert.equal(run('--file', 'review=edited.json'), read('merged.json').toString())

  const files = {
    'START.html': Buffer.from(guide('en', true)),
    'zh.html': Buffer.from(guide('zh', true)),
    [app]: read(app),
    'toolfold.html': readFileSync('dist/toolfold.html'),
    'toolbox.html': readFileSync('dist/toolbox.html'),
    'toolfold.mjs': readFileSync('dist/toolfold.mjs'),
    'licenses.txt': readFileSync('dist/licenses.txt'),
    'samples/catalog.json': read('catalog.json'),
    'samples/review.json': read('review.json'),
    'samples/edited.json': read('edited.json'),
  }
  const { example } = JSON.parse(invoke(dir, ['inspect', 'eval-diff']).stdout)
  for (const key of ['baseline', 'candidate']) {
    files['samples/' + key + '.jsonl'] = Buffer.from(
      example[key].map((row) => JSON.stringify(row) + '\n').join(''),
    )
  }
  files.SHA256SUMS = Buffer.from(sums(files))
  const zip = zipSync(
    Object.fromEntries(Object.entries(files).map(([name, bytes]) => ['ToolFold/' + name, bytes])),
    { level: 6, mtime: new Date(2000, 0, 1) },
  )

  // Exercise the instructions against the actual ZIP in an isolated directory.
  const root = join(dir, 'offline 检查')
  unpack(zip, root)
  const extracted = join(root, 'ToolFold')
  const cli = (...args) => invoke(extracted, args, { program: join(extracted, 'toolfold.mjs') }).stdout
  for (const [name, bytes] of Object.entries(files)) {
    assert.ok(bytes.equals(readFileSync(join(extracted, name))), name)
  }
  cli('run', app, '--example', '--file', 'review=samples/edited.json', '--out', 'merged.json')
  assert.ok(readFileSync(join(extracted, 'merged.json')).equals(read('merged.json')))
  const comparison = cli(
    'run',
    'toolbox.html#eval-diff',
    '--input',
    'samples/candidate.jsonl',
    '--file',
    'baseline=samples/baseline.jsonl',
  )
  assert.equal(comparison, cli('run', 'eval-diff', '--example'))
  assert.deepEqual(JSON.parse(comparison).regressed, ['format-json'])
  assert.deepEqual(JSON.parse(comparison).improved, ['cite-sources'])
  for (const lang of ['zh', 'en']) {
    const zipName = 'eval-skill-' + lang + '.zip'
    cli('skill', 'toolbox.html#eval-diff', '--lang', lang, '--out', zipName)
    const skillDir = join(root, lang)
    unpack(readFileSync(join(extracted, zipName)), skillDir)
    const skill = { program: join(skillDir, 'toolfold-eval-diff/scripts/run.mjs') }
    invoke(extracted, ['test'], skill)
    const result = invoke(
      extracted,
      ['run', '--input', 'samples/candidate.jsonl', '--file', 'baseline=samples/baseline.jsonl'],
      skill,
    )
    assert.equal(result.stdout, comparison)
  }

  // The walkthrough has its own manifest. The versioned release stays byte-identical.
  const site = {
    'index.html': guide('en', false),
    'zh.html': guide('zh', false),
    [app]: files[app],
    'toolfold-starter.zip': zip,
  }
  mkdirSync('dist/start', { recursive: true })
  for (const [name, bytes] of Object.entries({ ...site, SHA256SUMS: sums(site) }))
    writeFileSync(join('dist/start', name), bytes)
  console.log(
    'Starter ·',
    Object.keys(files).length,
    'files ·',
    zip.length,
    'bytes · both walkthroughs verified',
  )
}
