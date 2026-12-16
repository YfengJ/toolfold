import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import {
  argumentsFor,
  hash,
  limits,
  readUtf8,
  utf8,
  tree,
  same,
  ToolError,
  type Spec,
} from '../src/core/contract.ts'
import { inspect, run, testTool, verify } from '../src/core/engine.ts'
import { readSource, page } from '../src/core/package.ts'
import { schemas } from '../src/core/schema.ts'
import { one, planBatch, summary } from '../src/core/batch.ts'
import { starter } from '../src/core/author.ts'

const example = (file: string) => readFileSync('examples/' + file + '.tool.js', 'utf8')
const micro = (body: string) =>
  `tool({id:"example",title:"Sample",description:"A tool.",inputs:{x:{type:"json"}},output:{type:"json",filename:"result.json"},example:{x:1},run({x}){${body}}})`
const data = (source: string) => ({ source, spec: {} as Spec, hash: hash(source) })

for (const filename of readdirSync('examples')
  .sort()
  .filter((name) => name.endsWith('.tool.js'))) {
  const id = filename.slice(0, -8)
  test('published sample ' + id + ' is self-contained', async () => {
    const code = example(id)
    const tool = await inspect(code)
    assert.equal(tool.spec.id, id)
    assert.ok(tool.spec.tests.length >= 3)
    const check = await verify(tool)
    assert.ok(check.results.every((x) => x.pass))
    assert.deepEqual(await run(tool, tool.spec.example), check.example)
    assert.equal(tool.hash, hash(code))
  })
}
test('the creation starter handles blanks', async () => {
  const t = await inspect(starter)
  assert.deepEqual(await run(t, { text: '\t hello \nworld  ' }), { words: 2 })
  assert.deepEqual(await run(t, { text: '' }), { words: 0 })
  await verify(t)
})
test('run contexts do not keep state or receive host APIs', async () => {
  const t = await inspect(
    micro(
      'globalThis.n=(globalThis.n||0)+1;return [n,typeof fetch,typeof window,typeof process,typeof require,typeof WebSocket,typeof document]',
    ),
  )
  for (let i = 0; i < 3; i++)
    assert.deepEqual(await run(t, { x: 'value' }), [1, ...Array(6).fill('undefined')])
})
test('malformed declarations have actionable errors', async () => {
  await assert.rejects(inspect(''), /128 KiB/)
  await assert.rejects(inspect('tool({})'), /run/)
  await assert.rejects(inspect(micro('return x') + '\n' + micro('return 2')), /exactly one/)
  await assert.rejects(inspect(' '.repeat(limits.source) + 'a'), /128 KiB/)
  await assert.rejects(inspect(micro('return x').replace('result.json', '../result.json')), /filename/)
  await assert.rejects(
    inspect(micro('return x').replace('example:{', 'unexpected:true, example:{')),
    /Unknown/,
  )
  await assert.rejects(
    inspect(micro('return x').replace('type:"json"', 'type:"unsupported"')),
    /Unsupported/,
  )
})
test('boundaries round-trip quotes, multilingual text, null and object keys as data', async () => {
  const value = JSON.parse(
    '{"__proto__":"demo","data":["α","可用 🧰","</script>","¼",false,null,0,"\\\\n"]}',
  )
  const t = await inspect(micro('return x'))
  assert.deepEqual(await run(t, { x: value }), value)
  assert.equal(await run(t, { x: null }), null)
  assert.throws(() => argumentsFor(t.spec, { x: Infinity }), /finite/)
  assert.throws(() => argumentsFor(t.spec, { x: 'a'.repeat(limits.input) }), /2 MiB/)
  assert.throws(() => tree(JSON.parse('['.repeat(82) + '0' + ']'.repeat(82))), /deep/)
  assert.throws(() => readUtf8(new Uint8Array([255])), /UTF-8/)
  assert.equal(same({ b: [true, 'x'], a: null }, { a: null, b: [true, 'x'] }), true)
  assert.equal(same([1, 2], [2, 1]), false)
})
test('app, command and client share required fields, defaults and number bounds', async () => {
  const t = await inspect(
    micro('return x').replace(
      'x:{type:"json"}',
      'x:{type:"json"},n:{type:"number",default:0,min:0,max:3,integer:true},flag:{type:"boolean",default:false},mode:{type:"select",options:["one","two"],default:"one"}',
    ),
  )
  const input = argumentsFor(t.spec, { x: 1 })
  assert.deepEqual({ ...input }, { x: 1, n: 0, flag: false, mode: 'one' })
  assert.deepEqual(schemas(t.spec).inputSchema.required, ['x'])
  for (const patch of [
    { mode: 'three' },
    { n: 2.5 },
    { n: -1 },
    { n: 10 },
    { flag: 'false' },
    { extra: true },
  ])
    await assert.rejects(run(t, { x: 0, ...patch }), { code: 'BAD_INPUT' })
  await assert.rejects(run(t, {}), /Missing input/)
})
test('fails closed for non-JSON values and asynchronous returns', async () => {
  for (const body of [
    'return NaN',
    'return undefined',
    'return 5n',
    'return {foo:()=>1}',
    'return Promise.resolve(1)',
  ]) {
    const t = await inspect(micro(body))
    await assert.rejects(run(t, { x: 1 }), ToolError)
  }
})
test('improper casts and failing examples cannot be exported as checked tools', async () => {
  const t = await inspect(starter.replace('words: 2', 'words: 4'))
  const result = await testTool(t)
  assert.equal(result[0].pass, false)
  await assert.rejects(verify(t), { code: 'TEST_FAILED' })
  await assert.rejects(verify(await inspect(micro('throw Error("example failed")'))), /example failed/)
})
test('a runaway tool stops and the next fresh run is usable', async () => {
  const t = await inspect(micro('while(true){}'))
  await assert.rejects(run(t, { x: 1 }), { code: 'TIMEOUT' })
  assert.equal(await run(await inspect(micro('return x+1')), { x: 1 }), 2)
})
test('inert data record accepts Unicode, reopens exactly and detects accidental changes', async () => {
  const t = await inspect(starter + '// </script> 谢谢\n')
  const assets = {
    worker: 'self.name=1',
    css: 'body{}',
    runtime: 'console.log("demo")',
    logo: '',
    notices: 'license',
  }
  const html = page(assets, t)
  assert.equal(readSource(html), t.source)
  assert.equal(html.includes(t.source), false)
  assert.equal(readSource('```js\n' + starter.trimEnd() + '\n```'), starter)
  assert.throws(() => readSource(html.replace(t.hash, '1'.repeat(64))), /checksum/)
  assert.throws(() => readSource(html + html), /Choose/)
  assert.throws(() => readSource(page(assets)), /studio/)
  assert.throws(() => readSource('<html>Hi</html>'), /Choose/)
  assert.throws(() => page({ ...assets, runtime: '</script>' }, data('')), /runtime/)
})
test('batch keeps the reference locale fixed and preserves file identity on errors', async () => {
  const t = await inspect(example('locale-audit'))
  const params = { original: { a: 'Hi {name}' } }
  const results = []
  for (const [i, s] of ['{"a":"Hi {naam}"}', 'not data', '{"a":"你好 {name}"}'].entries())
    results.push(await one(t, params, i, { name: 'items.json', bytes: utf8.encode(s) }))
  assert.equal(summary(results, t.hash).failed, 1)
  assert.notEqual(results[0].file, results[2].file)
  assert.deepEqual(JSON.parse(results[2].result), { missing: [], extra: [], placeholders: [] })
  assert.deepEqual(JSON.parse(results[0].result).placeholders[0].found, ['naam'])
  assert.throws(() => planBatch(Array(201).fill(1)))
  assert.throws(() => planBatch([limits.total, 1]))
})
test('opt-in JSON Lines normalizes pasted and file records, with precise line errors', async () => {
  const { convert } = await import('../src/core/contract.ts')
  const t = await inspect(readFileSync('examples/eval-diff.tool.js', 'utf-8'))
  const field = t.spec.inputs.baseline
  const rows = [
    { id: '甲', pass: true },
    { id: 'match', pass: false },
  ]
  const raw = rows.map((row) => JSON.stringify(row)).join('\r\n\n')
  assert.deepEqual(convert(field, '\uFEFF' + raw + '\n', 'base'), rows)
  assert.deepEqual(convert(field, JSON.stringify(rows, null, 2), 'base'), rows)
  assert.deepEqual(convert(field, JSON.stringify(rows[0], null, 2), 'base'), rows.slice(0, 1))
  assert.throws(() => convert(field, raw + '\nnot-a-record', 'base'), /line 4/)
  assert.throws(() => convert(field, '{}\n\ntrue', 'base'), /line 3/)
  assert.throws(() => convert({ ...field, jsonLines: false }, raw, 'base'), /invalid JSON/)
  assert.throws(() => argumentsFor(t.spec, { baseline: [false], candidate: rows }), /array of objects/)
  assert.equal(schemas(t.spec).inputSchema.properties.baseline.type, 'array')
})
test('large select fields and a trailing LF round-trip repository-shaped JSON', async () => {
  const { renderResult } = await import('../src/core/contract.ts')
  const options = Array.from({ length: 256 }, (_, i) => 'group-' + i)
  const source = starter
    .replace('type: "text", label: "Text"', 'type:"select",options:' + JSON.stringify(options))
    .replace('Build once, run locally.', 'group-12')
    .replace('filename: "count.json"', 'filename:"count.json",trailingNewline:true')
    .replace(/tests: \[[\s\S]*?\],\s+run\(/, 'tests:[], run(')
  const t = await inspect(source)
  const value = await run(t, t.spec.example)
  assert.deepEqual(value, { words: 1 })
  assert.equal(renderResult(t.spec, value), '{\n  "words": 1\n}\n')
  await assert.rejects(
    inspect(source.replace(JSON.stringify(options), JSON.stringify([...options, 'other']))),
    /unique text options/,
  )
  await assert.rejects(
    inspect(source.replace('trailingNewline:true', 'trailingNewline:1')),
    /boolean trailingNewline/,
  )
})
