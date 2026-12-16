import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resultView, cell, tableRows } from '../src/core/view.ts'
import { inspect } from '../src/core/engine.ts'
import { starter } from '../src/core/author.ts'
import type { Output } from '../src/core/contract.ts'

const table: Output = { type: 'json', filename: 'data.json', view: 'table' }
const report: Output = { ...table, view: 'report' }
test('table preserves separate keys, explicit values, sorting, and unmapped cells', () => {
  const raw =
    '[{"id":3,"a.b":null,"a":{"b":false},"__proto__":0},{"id":20,"a":"text"},{"id":10,"a":{"b":""}},{"n":"🍃"}]'
  const view = resultView(raw, table)
  assert.ok(view?.type === 'table')
  assert.deepEqual(view.columns.slice(1, 3), [{ root: 'a.b' }, { root: 'a', child: 'b' }])
  assert.equal(cell(view.rows[0], view.columns[1]), null)
  assert.equal(cell(view.rows[0], view.columns[2]), false)
  assert.equal(cell(view.rows[0], view.columns[3]), 0)
  assert.equal(cell(view.rows[0], view.columns[4]), undefined)
  assert.equal(cell(view.rows[1], view.columns[4]), 'text')
  assert.equal(cell(view.rows[2], view.columns[2]), '')
  assert.equal(tableRows(view, 'TeXT').length, 1)
  assert.deepEqual(
    tableRows(view, '', { index: 0, asc: true }).map((x) => x.id),
    [3, 10, 20, undefined],
  )
  assert.deepEqual(
    tableRows(view, '', { index: 0, asc: false }).map((x) => x.id),
    [20, 10, 3, undefined],
  )
  assert.equal(JSON.stringify(view.rows), raw)
})
test('report orders labels without omitting extra data or creating missing fields', () => {
  const data = {
    count: 2,
    bravo: ['twins'],
    alpha: [],
    both: { before: 10, after: 9, pairs: 2, delta: -1 },
    other: null,
  }
  const view = resultView(JSON.stringify(data), {
    ...report,
    fields: { alpha: { label: 'A' }, omitted: { label: 'B' } },
  })
  assert.ok(view?.type === 'report')
  assert.deepEqual(
    view.groups.map((g) => g.key),
    ['alpha', 'bravo'],
  )
  assert.deepEqual(
    view.metrics.map((m) => m.key),
    ['count', 'both', 'other'],
  )
  assert.deepEqual(view.metrics[1].value, data.both)
})
test('unsupported shapes fall back to full JSON', () => {
  for (const s of [
    'null',
    '{}',
    '[]',
    '{"a":{"before":1}}',
    '{"a":{"before":0,"after":1,"other":2}}',
    '{"a":{"before":0,"after":1,"pairs":-1}}',
  ])
    assert.equal(resultView(s, report), undefined)
  for (const s of [
    'null',
    '[{}]',
    '[[],1]',
    '{"a":1}',
    JSON.stringify(Array(5001).fill({ n: 1 })),
    JSON.stringify([Object.fromEntries(Array.from({ length: 25 }, (_, k) => [k, k]))]),
  ])
    assert.equal(resultView(s, table), undefined)
  assert.equal(resultView('{}', { type: 'json', filename: 'data.json' }), undefined)
})
test('reject incompatible display choices and labels', async () => {
  for (const field of [
    'view:"html"',
    'view:"report",fields:{a:{label:""}}',
    'view:"report",fields:{a:{label:"A",tone:"any"}}',
    'fields:{a:{label:"A"}}',
  ]) {
    const src = starter.replace('filename: "count.json"', 'filename: "count.json", ' + field)
    await assert.rejects(inspect(src), { code: 'INVALID_TOOL' })
  }
})
