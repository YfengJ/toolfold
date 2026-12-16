import { test } from 'node:test'
import assert from 'node:assert/strict'
import { starter } from '../src/core/author.ts'
import { inspect, run } from '../src/core/engine.ts'
import {
  base64,
  manifest,
  matchTool,
  page,
  readArtifact,
  readSource,
  unpack,
} from '../src/core/package.ts'
import { utf8, hash, limits } from '../src/core/contract.ts'

const assets = { worker: '', runtime: 'console.log(1)', notices: '', logo: '', css: '' }
const decode = (value: unknown, ver = 'box1') => {
  const text = JSON.stringify(value)
  return unpack(base64(utf8.encode(text)), hash(text), ver)
}
test('a toolbox carries ordered sources, never application state', async () => {
  const a = await inspect(starter + '// 你好 </script>\n')
  const b = await inspect(starter.replace('word-count', 'second'))
  const data = {
    ...a,
    values: { text: 'PRIVATE MARKER' },
    files: ['private.txt'],
    result: 'do not include',
  }
  const html = page(assets, [b, data], 'zh')
  assert.ok(html.includes('lang="zh-CN"'))
  assert.ok(!html.includes('PRIVATE MARKER'))
  assert.ok(!html.includes(a.source))
  const parts = readArtifact(html)
  assert.ok(Array.isArray(parts))
  assert.deepEqual(parts, [
    { id: 'second', source: b.source },
    { id: 'word-count', source: a.source },
  ])
  assert.throws(() => readSource(html), /toolbox/)
  assert.throws(() => readArtifact(html + page(assets, a)), /Choose/)
  const second = parts[0]
  assert.deepEqual(await run(matchTool(second.id, await inspect(second.source)), { text: '甲 乙' }), {
    words: 2,
  })
  assert.throws(() => matchTool(second.id, a), /mismatch/)
})
test('toolbox rejects ambiguous IDs, extra fields and damaged or unsupported records', async () => {
  const a = await inspect(starter)
  const record = manifest([a])
  const html = page(assets, [a])
  assert.throws(() => readArtifact(html.replace(hash(record), '0'.repeat(64))), /checksum/)
  assert.throws(() => readArtifact(html.replace('data-v="box1"', 'data-v="box2"')), /Unknown ToolFold/)
  assert.throws(() => page(assets, []), /1 to 20/)
  assert.throws(() => page(assets, [a, a]), /Duplicate/)
  assert.throws(() => page(assets, Array(limits.toolbox + 1).fill(a)), /1 to 20/)
  assert.throws(() => decode([{ id: 'word-count', source: starter, data: true }]), /Invalid toolbox/)
  assert.throws(() => decode([{ id: 'constructor', source: starter }]), /Invalid toolbox/)
  assert.throws(() => decode([{ id: 'invalid id', source: starter }]), /Invalid toolbox/)
  assert.throws(() => decode([{ id: 'disabled', source: '' }]), /Invalid toolbox/)
  assert.throws(() => decode([{ id: 'a', source: 'a'.repeat(limits.source + 1) }]), /Invalid toolbox/)
})
test('toolbox caps combined source and preserves single app support', async () => {
  const t = await inspect(starter)
  const list = Array.from({ length: 20 }, (_, i) => ({
    ...t,
    spec: { ...t.spec, id: 'label-' + i },
    source: 'x'.repeat(120000),
  }))
  assert.throws(() => manifest(list), /2 MiB/)
  assert.equal(readSource(page(assets, t)), starter)
  assert.throws(() => unpack('', ''), /Invalid/)
})
