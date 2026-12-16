import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  copyFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { invoke, data, sample, expected, unpack } from './fixtures.mjs'

const root = mkdtempSync(join(tmpdir(), 'toolfold integration 空格 '))
const path = (name) => join(root, name)
const read = (name) => readFileSync(path(name), 'utf8')
const write = (name, s) => writeFileSync(path(name), s)
const call = (...args) => invoke(root, args).stdout
const json = (...args) => JSON.parse(call(...args))
const bad = (args, pattern, status = 1) => assert.match(invoke(root, args, { status }).stderr, pattern)

async function checkClient(modern) {
  const { Client } = await import(
    modern ? '@modelcontextprotocol/client' : '@modelcontextprotocol/sdk/client/index.js'
  )
  const { StdioClientTransport } = await import(
    modern ? '@modelcontextprotocol/client/stdio' : '@modelcontextprotocol/sdk/client/stdio.js'
  )
  const client = new Client({ name: 'toolfold-check', version: '1.0' })
  const t = new StdioClientTransport({
    command: process.execPath,
    args: [
      path('runner.mjs'),
      'mcp',
      resolve('dist/toolbox.html') + '#eval-diff',
      ...(modern
        ? [path('project kit.html'), 'locale-audit']
        : [path('offline app.html'), path('project kit.html') + '#word-count', 'locale-audit']),
    ],
    stderr: 'inherit',
  })
  try {
    await client.connect(t)
    const listing = await client.listTools()
    assert.deepEqual(listing.tools.map((t) => t.name).sort(), [
      'eval-diff',
      'json-types',
      'locale-audit',
      'word-count',
    ])
    const score = await client.callTool({
      name: 'eval-diff',
      arguments: { baseline: [{ id: 'one', pass: true }], candidate: [{ id: 'one', pass: false }] },
    })
    assert.deepEqual(score.structuredContent.result.regressed, ['one'])
    const first = listing.tools.find((t) => t.name === 'json-types')
    assert.deepEqual(first.inputSchema.required, ['data'])
    assert.equal(first.annotations.readOnlyHint, true)
    const response = await client.callTool({
      name: 'json-types',
      arguments: { data: sample, root: 'IssueList' },
    })
    assert.equal(response.structuredContent.result, expected)
    assert.equal(response.content[0].text, expected)
    const words = await client.callTool({ name: 'word-count', arguments: { text: 'a\nb c' } })
    assert.deepEqual(words.structuredContent.result, { words: 3 })
    const error = await client.callTool({ name: 'json-types', arguments: { data: [], root: '4' } })
    assert.equal(error.isError, true)
    const second = await client.callTool({
      name: 'locale-audit',
      arguments: { translated: {}, original: { message: 'hello' } },
    })
    assert.deepEqual(second.structuredContent.result, {
      missing: ['/message'],
      extra: [],
      placeholders: [],
    })
    console.log(
      'MCP client SDK',
      modern ? '2' : '1',
      '· toolbox, HTML and built-ins · schema, results, recovery',
    )
  } finally {
    await client.close()
  }
}

try {
  copyFileSync('dist/toolfold.mjs', path('runner.mjs'))
  const list = call('list').trim().split('\n')
  for (const id of list) {
    const spec = json('inspect', id)
    assert.equal(spec.id, id)
    assert.ok(spec.tests.length >= 3)
    assert.equal(spec.sourceSha256, json('inspect', resolve('dist/' + id + '.html')).sourceSha256)
    assert.equal(call('run', id, '--example'), call('run', resolve('dist/' + id + '.html'), '--example'))
  }
  assert.ok(call('licenses').includes('QuickJS'))
  assert.match(call('prompt', 'Count users', '--lang', 'zh'), /Count users/)
  call('studio', '--out', 'offline studio.html')
  assert.equal(read('offline studio.html') === readFileSync('dist/index.html', 'utf8'), true)
  bad(['source', 'offline studio.html'], /studio/)
  call('init', '-o', 'word.tool.js')
  const start = read('word.tool.js')
  assert.equal(
    invoke(root, ['run', 'word.tool.js'], { input: 'one 🦆 three' }).stdout,
    '{\n  "words": 3\n}',
  )
  const built = json('build', 'word.tool.js')
  assert.equal(built.tests, json('test', 'word-count.html', '--json').tests.length)
  assert.equal(call('source', 'word-count.html'), start)
  bad(['build', 'word.tool.js'], /already exists/)
  write('wrong.tool.js', start.replace('words: 2', 'words: 9'))
  for (const cmd of ['build', 'skill']) {
    bad([cmd, 'wrong.tool.js', '-o', 'rejected'], /Failed tests/, 2)
    assert.equal(existsSync(path('rejected')), false)
  }
  const test = invoke(root, ['test', 'wrong.tool.js', '--json'], { status: 2 })
  assert.equal(JSON.parse(test.stdout).tests[0].pass, false)
  write('corrupt.html', read('word-count.html').replace(built.sourceSha256, '0'.repeat(64)))
  bad(['source', 'corrupt.html'], /checksum/)
  bad(['mcp', 'json-types', 'json-types'], /distinct/)
  const kit = 'project kit.html'
  const box = json('box', 'json-types', 'word-count.html', '--out', kit)
  assert.deepEqual(
    box.tools.map((x) => x.id),
    ['json-types', 'word-count'],
  )
  assert.ok(box.bytes < 1.1 * readFileSync('dist/json-types.html').length)
  assert.equal(call('list', kit), 'json-types\nword-count\n')
  assert.equal(call('source', kit + '#word-count'), start)
  assert.deepEqual(json('run', kit + '#word-count', '--example'), { words: 4 })
  assert.equal(call('run', kit + '#json-types', '--example'), call('run', 'json-types', '--example'))
  bad(['run', kit, '--example'], /Choose a tool/)
  bad(['inspect', kit + '#missing'], /Unknown tool/)
  bad(['box', kit, 'word-count.html'], /distinct/)
  bad(['box', 'wrong.tool.js', '--out', 'bad-box.html'], /Failed tests/, 2)
  assert.equal(existsSync(path('bad-box.html')), false)
  bad(['mcp', kit, 'word-count.html'], /distinct/)
  bad(['box', ...Array(21).fill('word-count.html')], /20 tools/)
  call('box', kit, 'locale-audit')
  assert.equal(call('list', 'toolbox.html'), 'json-types\nword-count\nlocale-audit\n')
  assert.equal(
    json('skill', kit + '#word-count', '--out', 'from-kit.zip').sourceSha256,
    built.sourceSha256,
  )
  console.log('Toolbox · mixed sources, listing, selected runs, reuse, collisions, test and size gates')
  bad(['run', 'json-types', '--example', '--args', '{}'], /Choose one/)
  bad(['run', 'json-types', '--file', 'abc=unknown'], /Valid fields/)
  bad(['run', 'json-types', '--example', '--set', 'root=A', '--set', 'root=B'], /Repeated/)
  bad(['run', 'json-types', '--example', '--set', 'readonly=12'], /boolean/)
  bad(['run', 'json-types', '--set', 'data={}'], /first field/)
  bad(['run', 'json-types', '--out', 'missing', '--oops'], /does not accept/)
  console.log('CLI · examples, source, empty studio, stale builds, write protection, invalid flags')

  write('data.json', data)
  write('args.json', JSON.stringify({ data: sample, root: 'IssueList' }))
  const app = 'offline app.html'
  const meta = json('build', 'json-types', '--out', app)
  assert.equal(meta.sourceSha256, json('inspect', app).sourceSha256)
  assert.equal(call('run', app, '--args', '@args.json'), expected)
  assert.equal(invoke(root, ['run', app, '--set', 'root=IssueList'], { input: data }).stdout, expected)
  assert.equal(
    json('run', app, '--set', 'root=IssueList', '--input', 'data.json', '--json').result,
    expected,
  )
  call('run', app, '--input', 'data.json', '--set', 'root=IssueList', '--out', 'types.ts')
  assert.equal(read('types.ts'), expected)
  write(
    'usage.ts',
    "import type { IssueList } from './types'\nconst rows: IssueList = " + data + '\nvoid rows\n',
  )
  execFileSync(
    resolve('node_modules/.bin/tsc' + (process.platform === 'win32' ? '.cmd' : '')),
    ['--ignoreConfig', '--strict', '--noEmit', '--skipLibCheck', 'usage.ts'],
    { cwd: root, stdio: 'inherit' },
  )
  console.log('Offline app · file, pipe, named inputs and strict TypeScript assignment')

  write('zh.json', '\uFEFF{"title":"你好 {name}","menu":{"exit":"退出"}}')
  const files = Array.from({ length: 200 }, (_, i) => {
    const file = 'input ' + i + '/messages.json'
    mkdirSync(path('input ' + i))
    write(
      file,
      i === 17
        ? '{unfinished'
        : JSON.stringify({
            title: i % 2 ? 'Hi {name}' : 'Hi {user}',
            ...(i % 3 ? { menu: { exit: 'Quit' } } : {}),
          }),
    )
    return file
  })
  const bulk = ['batch', 'locale-audit', ...files, '--file', 'original=zh.json', '--out', 'results']
  bad(['batch', 'locale-audit', files[0], '--out', 'invalid'], /Missing input original/)
  assert.ok(!existsSync(path('invalid')))
  bad([...bulk, files[0]], /200/)
  const batch = invoke(root, bulk, { status: 2 })
  const report = JSON.parse(read('results/toolfold-report.json'))
  assert.deepEqual(JSON.parse(batch.stdout), { directory: 'results', success: 199, failed: 1 })
  assert.equal(report.files.length, 200)
  assert.equal(new Set(report.files.map((r) => r.file)).size, 200)
  for (const [i, row] of report.files.entries()) {
    if (i === 17) {
      assert.match(row.error, /invalid JSON/)
      continue
    }
    const result = JSON.parse(read('results/' + row.file))
    assert.deepEqual(result.missing, i % 3 ? [] : ['/menu/exit'])
    assert.deepEqual(
      result.placeholders,
      i % 2 ? [] : [{ path: '/title', expected: ['name'], found: ['user'] }],
    )
  }
  bad(bulk, /already exists/)
  assert.deepEqual(json('run', 'locale-audit', '--input', files[1], '--file', 'original=zh.json'), {
    missing: [],
    extra: [],
    placeholders: [],
  })
  const developerBox = resolve('dist/toolbox.html')
  assert.equal(call('list', developerBox).trim().split('\n').length, 6)
  write('old.jsonl', '{"id":"A","pass":true}\n{"id":"B","pass":false}\n')
  write('new.jsonl', '{"id":"B","pass":true}\n{"id":"A","pass":false}\n')
  const toolRef = developerBox + '#eval-diff'
  const compared = json('run', toolRef, '--input', 'new.jsonl', '--file', 'baseline=old.jsonl')
  assert.deepEqual(compared.regressed, ['A'])
  assert.deepEqual(compared.improved, ['B'])
  const stats = json('batch', toolRef, 'new.jsonl', '--file', 'baseline=old.jsonl', '--out', 'scores')
  assert.equal(stats.success, 1)
  const detail = JSON.parse(read('scores/toolfold-report.json'))
  assert.deepEqual(JSON.parse(read('scores/' + detail.files[0].file)), compared)
  console.log('Batch · 200 files with identical names, 199 verified results and one invalid input')

  const skill = json('skill', app, '--out', 'typed.zip')
  assert.equal(skill.name, 'toolfold-json-types')
  const names = unpack(readFileSync(path('typed.zip')), root)
  assert.equal(names.length, 4)
  const script = path(skill.name + '/scripts/run.mjs')
  const skillRun = (args) => invoke(root, args, { program: script }).stdout
  assert.equal(JSON.parse(skillRun(['inspect'])).sourceSha256, meta.sourceSha256)
  assert.ok(JSON.parse(skillRun(['test', '--json'])).tests.every((row) => row.pass))
  assert.equal(skillRun(['run', '--input', 'data.json', '--set', 'root=IssueList']), expected)
  assert.equal(
    JSON.parse(skillRun(['batch', 'data.json', 'data.json', '--out', 'generated'])).success,
    2,
  )
  write(skill.name + '/assets/tool.tool.js', start)
  assert.match(invoke(root, ['run', '--example'], { program: script, status: 1 }).stderr, /checksum/)
  unpack(readFileSync('dist/toolfold-skill.zip'), root)
  const author = path('toolfold/scripts/toolfold.mjs')
  assert.equal(invoke(root, ['init'], { program: author }).stdout, start)
  invoke(root, ['build', 'word.tool.js', '-o', 'author.html'], { program: author })
  assert.equal(read('author.html') === read('word-count.html'), true)
  console.log('Skills · self-contained authoring runner, fixed tool, batch, integrity check')
  await checkClient(true)
  await checkClient(false)
} finally {
  rmSync(root, { recursive: true, force: true })
}
