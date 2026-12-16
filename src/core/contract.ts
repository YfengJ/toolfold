import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'

export type Lang = 'en' | 'zh'
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json }
export type Values = Record<string, Json>
export type Kind = 'json' | 'text' | 'string' | 'number' | 'select' | 'boolean'
export type RowEditor = { rows: string; field: string }
export type Field = {
  editor?: RowEditor
  jsonLines?: boolean
  type: Kind
  label: string
  labelZh?: string
  description?: string
  descriptionZh?: string
  default?: Json
  options?: string[]
  min?: number
  max?: number
  integer?: boolean
}
export type TestCase = { name: string; input: Values; expect?: Json; throws?: string }
export type ViewLabel = { label: string; labelZh?: string; tone?: 'positive' | 'negative' }
export type Output = {
  type: 'text' | 'json'
  filename: string
  trailingNewline?: boolean
  view?: 'table' | 'report'
  fields?: Record<string, ViewLabel>
}
export type Spec = {
  id: string
  title: string
  titleZh?: string
  description: string
  descriptionZh?: string
  inputs: Record<string, Field>
  output: Output
  example: Values
  tests: TestCase[]
}
export type TestResult = { name: string; pass: boolean; message?: string; actual?: Json }
export type Tool = { source: string; hash: string; spec: Spec }
export const limits = {
  source: 128 * 1024,
  input: 2 * 1024 * 1024,
  output: 3 * 1024 * 1024,
  html: 8 * 1024 * 1024,
  tests: 24,
  toolbox: 20,
  manifest: 2 * 1024 * 1024,
  time: 1800,
  heap: 64 * 1024 * 1024,
  batch: 200,
  total: 48 * 1024 * 1024,
}
export const utf8 = new TextEncoder()
export const hash = (s: string) => bytesToHex(sha256(utf8.encode(s)))
export const bytes = (s: string) => utf8.encode(s).length
export const keyPattern = /^[a-zA-Z][a-zA-Z0-9_]{0,47}$/
export const own = (o: object, key: string) => Object.hasOwn(o, key)
export const obj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && !!v && !Array.isArray(v)
export class ToolError extends Error {
  code: string
  zh: string
  constructor(code: string, en: string, zh?: string) {
    super(en)
    this.name = 'ToolError'
    this.code = code
    this.zh = zh ?? en
  }
}
export function need(ok: unknown, message: string, cn?: string, code = 'INVALID_TOOL'): asserts ok {
  if (!ok) throw new ToolError(code, message, cn)
}
export function problem(e: unknown) {
  const message = (e instanceof Error ? e.message : String(e)) || 'Tool failed without a message.'
  return {
    code: e instanceof ToolError ? e.code : 'ERROR',
    en: message.slice(0, 1500),
    zh: ((e instanceof ToolError ? e.zh : message) || '工具运行失败，没有提供错误说明。').slice(0, 1500),
  }
}
export function readUtf8(buffer: Uint8Array) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    throw new ToolError('ENCODING', 'Use a UTF-8 text file.', '请选择 UTF-8 编码的文本文件。')
  }
}
export function parse(s: string, label = 'input'): Json {
  try {
    return JSON.parse(s)
  } catch (e) {
    const pos = (e as Error).message.match(/position (\d+)/)?.[1]
    throw new ToolError(
      'INVALID_JSON',
      label + ': invalid JSON' + (pos ? ' near character ' + pos : '') + '.',
      label + ' 的 JSON 格式有误' + (pos ? '，请检查第 ' + pos + ' 个字符附近' : '') + '。',
    )
  }
}
export function jsonSize(value: unknown, limit: number) {
  const s = JSON.stringify(value)
  need(
    s !== undefined && bytes(s) <= limit,
    'JSON exceeds ' + (limit >> 20) + ' MiB.',
    'JSON 数据超过 ' + (limit >> 20) + ' MiB。',
    'LIMIT',
  )
  return s
}
export function tree(value: unknown, depth = 0): asserts value is Json {
  need(depth <= 80, 'JSON is nested too deeply.', 'JSON 嵌套层数过多。', 'LIMIT')
  if (value !== null && typeof value === 'object') {
    for (const item of Object.values(value)) tree(item, depth + 1)
  } else
    need(
      value === null ||
        typeof value === 'string' ||
        typeof value === 'boolean' ||
        (typeof value === 'number' && Number.isFinite(value)),
      'Use finite, JSON-compatible values.',
      '请使用 JSON 支持的值，数字必须有限。',
    )
}
export function same(a: Json, b: Json): boolean {
  if (a === b) return true
  if (
    typeof a !== 'object' ||
    a === null ||
    typeof b !== 'object' ||
    b === null ||
    Array.isArray(a) !== Array.isArray(b)
  )
    return false
  const left = a as Values,
    right = b as Values
  const keys = Object.keys(left)
  return (
    keys.length === Object.keys(right).length &&
    keys.every((k) => own(right, k) && same(left[k], right[k]))
  )
}
export function validateValue(k: string, field: Field, v: Json) {
  let valid = false
  switch (field.type) {
    case 'text':
    case 'string':
      valid = typeof v === 'string'
      break
    case 'json':
      valid = !field.jsonLines || (Array.isArray(v) && v.every(obj))
      break
    case 'boolean':
      valid = typeof v === 'boolean'
      break
    case 'select':
      valid = typeof v === 'string' && !!field.options?.includes(v)
      break
    case 'number':
      valid =
        typeof v === 'number' &&
        Number.isFinite(v) &&
        (!field.integer || Number.isSafeInteger(v)) &&
        v >= (field.min ?? -Infinity) &&
        v <= (field.max ?? Infinity)
      break
  }
  const expected = field.jsonLines
    ? 'array of objects'
    : field.type === 'select'
      ? field.options!.join(' | ')
      : field.type === 'number'
        ? (field.integer ? 'integer' : 'number') +
          (field.min != null ? ' ≥ ' + field.min : '') +
          (field.max != null ? ' ≤ ' + field.max : '')
        : field.type
  need(valid, k + ': expected ' + expected + '.', k + ' 需要符合 ' + expected + '。', 'BAD_INPUT')
}
export function argumentsFor(spec: Spec, raw: unknown): Values {
  need(obj(raw), 'Tool arguments must be a JSON object.', '工具参数应为 JSON 对象。', 'BAD_INPUT')
  tree(raw)
  for (const key of Object.keys(raw))
    need(own(spec.inputs, key), 'Unknown input ' + key + '.', '未知参数 ' + key + '。', 'BAD_INPUT')
  const out: Values = Object.create(null)
  for (const [key, f] of Object.entries(spec.inputs)) {
    const v = own(raw, key) ? raw[key] : f.default
    need(v !== undefined, 'Missing input ' + key + '.', '缺少参数 ' + key + '。', 'BAD_INPUT')
    validateValue(key, f, v)
    out[key] = v
  }
  jsonSize(out, limits.input)
  return out
}
function label(v: unknown, max = 240): v is string {
  return (
    typeof v === 'string' && !!v.trim() && v.length <= max && !/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(v)
  )
}
function known(o: object, keys: string[], where: string) {
  for (const k of Object.keys(o))
    need(
      keys.includes(k),
      'Unknown ' + where + ' option “' + k + '”.',
      '无法识别 ' + where + ' 选项「' + k + '」。',
    )
}
export function checkSpec(value: unknown): Spec {
  tree(value)
  need(obj(value), 'Call tool({ ... }) once.', '请调用一次 tool({ ... })。')
  const m = value as unknown as Spec
  known(
    m,
    ['id', 'title', 'titleZh', 'description', 'descriptionZh', 'inputs', 'output', 'example', 'tests'],
    'tool',
  )
  need(
    label(m.id, 48) && /^[a-z][a-z0-9_-]*$/.test(m.id) && !own(Object.prototype, m.id),
    'Use a lowercase tool id, e.g. json-types.',
    '工具 id 请使用小写英文开头，例如 json-types。',
  )
  for (const title of [m.title, m.titleZh ?? m.title])
    need(label(title, 96), 'Provide a short title.', '请提供简短的工具名称。')
  for (const d of [m.description, m.descriptionZh ?? m.description])
    need(label(d, 640), 'Provide a description.', '请填写工具说明。')
  need(
    obj(m.inputs) && Object.keys(m.inputs).length > 0 && Object.keys(m.inputs).length <= 20,
    'Define 1 to 20 named inputs.',
    '请定义 1 到 20 个输入项。',
  )
  for (const [k, f] of Object.entries(m.inputs)) {
    need(
      keyPattern.test(k) && !own(Object.prototype, k) && k !== 'prototype',
      'Invalid input name ' + k + '.',
      '输入名称无效 ' + k + '。',
    )
    need(
      obj(f) && ['json', 'text', 'string', 'number', 'boolean', 'select'].includes(f.type),
      'Unsupported input type for ' + k + '.',
      k + ' 的输入类型不受支持。',
    )
    known(
      f,
      [
        'type',
        'label',
        'labelZh',
        'description',
        'descriptionZh',
        'default',
        ...(f.type === 'json' ? ['editor', 'jsonLines'] : []),
        ...(f.type === 'select' ? ['options'] : f.type === 'number' ? ['min', 'max', 'integer'] : []),
      ],
      k,
    )
    if (own(f, 'jsonLines'))
      need(
        typeof f.jsonLines === 'boolean' && (!f.jsonLines || !f.editor),
        'Use a boolean jsonLines on a JSON field without an editor.',
        'jsonLines 仅适用于未设置 editor 的 JSON 字段，值为布尔类型。',
      )
    if (own(f, 'editor')) {
      const hint = f.editor
      need(obj(hint), 'Use an editor object for ' + k + '.')
      known(hint, ['rows', 'field'], k + '.editor')
      for (const key of [hint.rows, hint.field]) {
        need(
          typeof key === 'string' &&
            keyPattern.test(key) &&
            !own(Object.prototype, key) &&
            key !== 'prototype',
          'Use simple keys for ' + k + '.editor.rows and field.',
        )
      }
    }
    if (f.label === undefined) f.label = k
    need(
      label(f.label, 96) &&
        (!own(f, 'labelZh') || label(f.labelZh, 96)) &&
        (!own(f, 'description') || label(f.description, 500)) &&
        (!own(f, 'descriptionZh') || label(f.descriptionZh, 500)),
      'Invalid input label or description for ' + k + '.',
    )
    if (f.type === 'select') {
      need(
        Array.isArray(f.options) &&
          f.options.length >= 1 &&
          f.options.length <= 256 &&
          f.options.every((x) => label(x, 128)) &&
          new Set(f.options).size === f.options.length,
        'Give ' + k + ' a list of unique text options.',
      )
    }
    if (f.type === 'number')
      need(
        (!own(f, 'integer') || typeof f.integer === 'boolean') &&
          (!own(f, 'min') || Number.isFinite(f.min)) &&
          (!own(f, 'max') || Number.isFinite(f.max)) &&
          (f.min ?? -Infinity) <= (f.max ?? Infinity),
        'Invalid numeric range for ' + k + '.',
      )
    if (f.default !== undefined) validateValue(k, f, f.default)
  }
  need(
    obj(m.output) && ['text', 'json'].includes(m.output.type),
    'Set output.type to "text" or "json".',
    'output.type 需要为 text 或 json。',
  )
  known(m.output, ['type', 'filename', 'view', 'fields', 'trailingNewline'], 'output')
  if (own(m.output, 'trailingNewline'))
    need(
      m.output.type === 'json' && typeof m.output.trailingNewline === 'boolean',
      'Use a boolean trailingNewline for JSON output.',
      'JSON 输出的 trailingNewline 为布尔值。',
    )
  if (own(m.output, 'view'))
    need(
      m.output.type === 'json' && (m.output.view === 'table' || m.output.view === 'report'),
      'Use output.view "report" or "table" with JSON output.',
      'JSON 输出的 view 可选 report 或 table。',
    )
  if (own(m.output, 'fields')) {
    const fields = m.output.fields
    need(
      m.output.view && obj(fields) && Object.keys(fields).length <= 40,
      'Use at most 40 field labels on a JSON view.',
      'JSON 视图最多支持 40 个字段标签。',
    )
    for (const [key, item] of Object.entries(fields)) {
      need(
        label(key, 96) &&
          obj(item) &&
          label(item.label, 96) &&
          (!own(item, 'labelZh') || label(item.labelZh, 96)) &&
          (!own(item, 'tone') || item.tone === 'positive' || item.tone === 'negative'),
        'Invalid output field label for ' + key,
        '输出字段标签无效 · ' + key,
      )
      known(item, ['label', 'labelZh', 'tone'], 'output.fields.' + key)
    }
  }
  const filename = m.output.filename
  need(
    typeof filename === 'string' &&
      /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,88}\.[A-Za-z0-9]{1,12}$/.test(filename) &&
      !/^(con|prn|aux|nul|com\d|lpt\d)\./i.test(filename) &&
      !/\.(exe|cmd|bat|lnk|com|scf|url|msi|app|command|desktop|vbs|ps1|scr|hta)$/i.test(filename),
    'Use a simple output filename like result.txt.',
    '请使用简单的输出文件名，例如 result.txt。',
  )
  need(obj(m.example), 'Include an example object.', '请提供 example 对象。')
  argumentsFor(m, m.example)
  if (m.tests === undefined) m.tests = []
  need(
    Array.isArray(m.tests) && m.tests.length <= limits.tests,
    'Use up to 24 tests.',
    '最多提供 24 个用例。',
  )
  const names = new Set()
  for (const t of m.tests) {
    need(
      obj(t) && label(t.name, 120) && !names.has(t.name) && obj(t.input),
      'Each test needs a unique name and an input object.',
      '每条测试需要独立的名称和输入对象。',
    )
    known(t, ['name', 'input', 'expect', 'throws'], 'test')
    names.add(t.name)
    need(
      own(t, 'expect') !== own(t, 'throws') && (!own(t, 'throws') || label(t.throws)),
      'Test ' + t.name + ' needs either expect or throws.',
    )
    if (t.expect !== undefined) {
      argumentsFor(m, t.input)
      need(
        m.output.type === 'json' || typeof t.expect === 'string',
        'Expected text in test ' + t.name + '.',
      )
    }
  }
  return m
}
export function primary(spec: Spec) {
  return Object.keys(spec.inputs)[0]
}
export function convert(field: Field, text: string, key: string): Json {
  if (field.jsonLines) {
    need(bytes(text) <= limits.input, 'Input exceeds 2 MiB.', '输入超过 2 MiB。', 'LIMIT')
    const s = text.replace(/^\uFEFF/, '')
    if (s.trimStart().startsWith('[')) return parse(s, key)
    // A formatted single object may span several lines.
    try {
      const value: Json = JSON.parse(s)
      if (obj(value)) return [value]
    } catch {
      /* Identify the first malformed JSONL record below. */
    }
    const rows: Json[] = []
    for (const [index, line] of s.split(/\r\n|\n|\r/).entries()) {
      if (!line.trim()) continue
      let row: Json
      try {
        row = JSON.parse(line)
      } catch {
        throw new ToolError(
          'INVALID_JSON',
          key + ': invalid JSONL on line ' + (index + 1) + '.',
          key + ' 第 ' + (index + 1) + ' 行的 JSONL 格式有误。',
        )
      }
      need(
        obj(row),
        key + ': expected an object on line ' + (index + 1) + '.',
        key + ' 第 ' + (index + 1) + ' 行应为对象。',
        'BAD_INPUT',
      )
      rows.push(row)
    }
    return rows
  }
  if (field.type === 'json' || field.type === 'boolean' || field.type === 'number')
    return parse(text, key)
  return text
}
export function display(v: Json): string {
  return JSON.stringify(v, null, 2)
}
export function renderResult(spec: Spec, v: Json) {
  const result =
    spec.output.type === 'text' ? String(v) : display(v) + (spec.output.trailingNewline ? '\n' : '')
  need(
    bytes(result) <= limits.output,
    'Formatted result exceeds 3 MiB.',
    '格式化的结果超过 3 MiB。',
    'LIMIT',
  )
  return result
}
