import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { starter, repairGoal } from '../src/core/author.ts'
import { batchOptions, one, safeStem } from '../src/core/batch.ts'
import { limits, problem, renderResult, utf8 } from '../src/core/contract.ts'
import { inspect, run } from '../src/core/engine.ts'
import { asReview, revise } from '../src/core/review.ts'
import { skillName, skillText } from '../src/core/skill.ts'

const sample = (id: string) => inspect(readFileSync('examples/' + id + '.tool.js', 'utf8'))
const editor = { rows: 'entries', field: 'after' }

test('the row editor preserves metadata, unknown keys and the original revision', () => {
  const input =
    '{"language":"es","entries":{"__proto__":{"source":"Ok","after":null},"normal":{"after":"bien","rank":0}}}'
  const model = asReview(input, editor)!
  assert.equal(model.items.length, 2)
  const revised = revise(
    model,
    new Map([
      ['__proto__', 'Aceptar'],
      ['nonexistent', 'Ignored'],
    ]),
  )
  assert.deepEqual(revised, JSON.parse(input.replace('null', '"Aceptar"')))
  assert.deepEqual(model.data, JSON.parse(input))
})
test('incompatible row data falls back to raw JSON', () => {
  for (const value of [
    'null',
    'oops',
    '{}',
    '{"entries":[]}',
    '{"entries":{"x":42}}',
    '{"entries":{"a":{"after":false}}}',
    '{"entries":{"a":{"after":"ok","nested":[]}}}',
  ]) {
    assert.equal(asReview(value, editor), undefined)
  }
})
test('editor hints are optional and only accepted for JSON inputs', async () => {
  const t = await sample('locale-slice')
  assert.deepEqual(t.spec.inputs.review.editor, editor)
  await assert.rejects(
    inspect(starter.replace('type: "text"', 'type:"text",editor:{rows:"rows",field:"note"}')),
    /Unknown/,
  )
  await assert.rejects(
    inspect(starter.replace('type: "text"', 'type:"json",editor:{rows:"__proto__",field:"note"}')),
    /simple keys/,
  )
})
test('translation merge rejects changed source text, out-of-scope rows and lost placeholders', async () => {
  const t = await sample('locale-slice')
  const catalog = { a: { en: 'Hi {who}' }, b: { en: 'Help' } }
  const review = {
    reference: 'en',
    target: 'fr',
    prefix: 'a',
    entries: { a: { source: 'Hi {who}', before: null, after: 'Salut {who}' } },
  }
  const args = { catalog, target: 'fr', prefix: 'a', review }
  assert.deepEqual(await run(t, args), { a: { ...catalog.a, fr: 'Salut {who}' }, b: catalog.b })
  await assert.rejects(
    run(t, { ...args, catalog: { a: { en: 'Welcome {who}' } } }),
    /Changed since extraction/,
  )
  await assert.rejects(
    run(t, {
      ...args,
      review: { ...review, entries: { b: { source: 'Help', before: null, after: 'Aide' } } },
    }),
    /outside prefix/,
  )
  await assert.rejects(
    run(t, {
      ...args,
      review: { ...review, entries: { a: { ...review.entries.a, after: 'Salut {name}' } } },
    }),
    /Placeholders/,
  )
  assert.deepEqual(catalog, { a: { en: 'Hi {who}' }, b: { en: 'Help' } })
})
test('reviewing one answer cannot modify a different target language', async () => {
  const t = await sample('locale-slice')
  const catalog = JSON.parse('{"__proto__":{"en":"Open","es":"Abrir"},"x":{"en":"Close","es":"Cerrar"}}')
  const params = { catalog, target: 'es' }
  const selected = await run(t, params)
  const edited = revise(
    asReview(JSON.stringify(selected), editor)!,
    new Map([['__proto__', 'Abrir archivo']]),
  )
  const merged = await run(t, { ...params, review: edited })
  assert.deepEqual(
    merged,
    JSON.parse('{"__proto__":{"en":"Open","es":"Abrir archivo"},"x":{"en":"Close","es":"Cerrar"}}'),
  )
})
test('batch settings validate required reference fields before writing files', async () => {
  const t = await sample('locale-audit')
  assert.throws(() => batchOptions(t.spec, {}), /Missing input/)
  assert.throws(() => batchOptions(t.spec, { original: {}, translated: {} }), /first field/)
  assert.deepEqual({ ...batchOptions(t.spec, { original: null }) }, { original: null })
  assert.equal(safeStem('../a/b<z>.json'), 'b_z_')
  assert.equal(safeStem('.hidden'), 'input')
  const failure = await one(t, { original: {} }, 0, {
    name: 'input.json',
    bytes: new Uint8Array([255, 254]),
  })
  assert.match(failure.error!, /UTF-8/)
  assert.ok(problem(new Error('')).en.length > 0)
})
test('a zero-byte result is a success, while an empty exception is still an error', async () => {
  const item = { name: 'abc.txt', bytes: utf8.encode('xyz') }
  const empty = await inspect(
    starter
      .replace('type: "json"', 'type: "text"')
      .replace('return { words:', 'return "";return { words:')
      .replace(/\s*tests: \[[\s\S]*?\],/, ''),
  )
  const ok = await one(empty, {}, 0, item)
  assert.equal(ok.size, 0)
  assert.equal(ok.error, undefined)
  assert.ok(ok.file)
  const broken = await inspect(empty.source.replace('return ""', 'throw ""'))
  const result = await one(broken, {}, 0, item)
  assert.ok(result.error)
  assert.equal(result.file, '')
})
test('limit applies to formatted JSON as well as raw JSON', async () => {
  const t = await sample('locale-audit')
  const value = Array.from({ length: Math.floor(limits.output / 9) }, () => 0)
  assert.ok(JSON.stringify(value).length < limits.output)
  assert.throws(() => renderResult(t.spec, { a: { b: { c: value } } }), /Formatted/)
})
test('portable skill names, single-line metadata and bounded failure summaries', async () => {
  assert.equal(skillName('user__export--'), 'toolfold-user-export')
  const tool = await inspect(
    starter.replace(
      'Count whitespace-separated words in plain text.',
      'Title\\n---\\n"quoted" <tag>'.replaceAll('"', '\\"'),
    ),
  )
  const skill = skillText(tool, 'en')
  assert.equal(skill.split('\n').filter((x) => x === '---').length, 2)
  assert.ok(!skill.includes('<tag>'))
  assert.ok(!skill.includes(tool.source))
  assert.equal(repairGoal([{ name: 'Pass', pass: true }], 'en'), '')
  const goal = repairGoal(
    [
      { name: 'Pass', pass: true },
      { name: 'Trick', pass: false, actual: 'Wrong value' },
    ],
    'zh',
  )
  assert.match(goal, /Wrong value/)
  assert.ok(!goal.includes('"Pass"'))
})
