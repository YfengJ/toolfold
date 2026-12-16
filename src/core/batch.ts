import {
  argumentsFor,
  bytes,
  convert,
  limits,
  need,
  own,
  primary,
  problem,
  readUtf8,
  renderResult,
  type Json,
  type Spec,
  type Tool,
  type Values,
} from './contract.ts'
import { run } from './engine.ts'
export type BatchItem = { name: string; bytes: Uint8Array }
export type Entry = { name: string; file: string; size: number; result: string; error?: string }
export function safeStem(n: string) {
  const base = n
    .split(/[\\/]/)
    .at(-1)!
    .replace(/\.[^./]*$/, '')
  return (
    Array.from(
      base
        .replace(/[/\\?*"<>\x00-\x1f:\x7f|\u202a-\u202e\u2066-\u2069]/g, '_')
        .replace(/^\.+/, '')
        .trim(),
    )
      .slice(0, 42)
      .join('') || 'input'
  )
}
export function fileInput(spec: Spec, raw: Uint8Array, param: Values = {}): Values {
  need(raw.byteLength <= limits.input, 'Input exceeds 2 MiB.', '输入超过 2 MiB。', 'LIMIT')
  const k = primary(spec)
  return { ...param, [k]: convert(spec.inputs[k], readUtf8(raw), k) }
}
export function batchOptions(spec: Spec, params: Values) {
  need(!own(params, primary(spec)), 'The first field comes from each file.', '首个输入来自每个文件。')
  const inputs = Object.fromEntries(Object.entries(spec.inputs).slice(1))
  return argumentsFor({ ...spec, inputs }, params)
}
export function planBatch(sizes: number[]) {
  need(
    sizes.length > 0 && sizes.length <= limits.batch,
    'Choose 1–200 input files.',
    '请选择 1 到 200 个输入文件。',
  )
  need(
    sizes.every((s) => s >= 0 && Number.isSafeInteger(s)) &&
      sizes.reduce((a, b) => a + b, 0) <= limits.total,
    'Choose up to 48 MiB in total.',
    '总大小不能超过 48 MiB。',
    'LIMIT',
  )
}
export async function one(
  tool: Tool,
  params: Record<string, Json>,
  index: number,
  item: BatchItem,
  lang: 'en' | 'zh' = 'en',
): Promise<Entry> {
  const { name } = item
  try {
    const value = await run(tool, fileInput(tool.spec, item.bytes, params))
    const file =
      String(index + 1).padStart(3, '0') + '-' + safeStem(name) + '-' + tool.spec.output.filename
    const result = renderResult(tool.spec, value)
    const size = bytes(result)
    need(size <= limits.output, 'Formatted result exceeds 3 MiB.', '格式化的结果超过 3 MiB。', 'LIMIT')
    return { name, file, size, result }
  } catch (e) {
    return { name, file: '', size: 0, result: '', error: problem(e)[lang] }
  }
}
export function summary(entries: Entry[], hash: string) {
  return {
    sourceSha256: hash,
    success: entries.filter((e) => !e.error).length,
    failed: entries.filter((e) => e.error).length,
    files: entries.map(({ name, file, size, error }) =>
      error ? { name, error } : { name, file, size },
    ),
  }
}
