import { obj, own, type Json, type Output, type Values } from './contract.ts'

export type Pair = { before: number; after: number; delta?: number; pairs?: number }
type Scalar = string | number | boolean | null
export type Metric = { key: string; value: Scalar | Pair }
export type Group = { key: string; values: Json[] }
export type Report = { type: 'report'; metrics: Metric[]; groups: Group[] }
export type Column = { root: string; child?: string }
export type Table = { type: 'table'; columns: Column[]; rows: Values[] }
export type View = Report | Table

// Every displayed item must come from the result itself. Unsupported shapes
// fall back to complete JSON rather than silently skipping any fields.
function report(data: Json, output: Output): Report | undefined {
  if (!obj(data)) return
  const keys = Object.keys(data)
  if (!keys.length || keys.length > 40) return
  const order = Object.keys(output.fields ?? {})
  const metrics: Metric[] = [],
    groups: Group[] = []
  for (const key of new Set([...order, ...keys])) {
    if (!own(data, key)) continue
    const v = data[key]
    if (Array.isArray(v)) {
      if (v.length > 10000) return
      groups.push({ key, values: v })
    } else if (obj(v)) {
      if (
        Object.keys(v).some((k) => !['before', 'after', 'pairs', 'delta'].includes(k)) ||
        typeof v.before !== 'number' ||
        typeof v.after !== 'number' ||
        (own(v, 'delta') && typeof v.delta !== 'number') ||
        (own(v, 'pairs') &&
          (typeof v.pairs !== 'number' || !Number.isSafeInteger(v.pairs) || v.pairs < 0))
      )
        return
      metrics.push({ key, value: v as Pair })
    } else metrics.push({ key, value: v })
  }
  return { type: 'report', metrics, groups }
}
function table(data: Json): Table | undefined {
  if (!Array.isArray(data) || data.length > 5000) return
  const rows: Values[] = [],
    columns = new Map<string, Column>()
  // Use separate key parts so a literal 'a.b' can coexist with a nested a.b.
  for (const row of data) {
    if (!obj(row)) return
    rows.push(row)
    for (const [root, value] of Object.entries(row)) {
      if (obj(value) && Object.keys(value).length) {
        for (const child of Object.keys(value)) {
          columns.set(JSON.stringify([root, child]), { root, child })
          if (columns.size > 24) return
        }
      } else columns.set(JSON.stringify([root]), { root })
      if (columns.size > 24) return
    }
  }
  if (rows.length && !columns.size) return
  return { type: 'table', columns: [...columns.values()], rows }
}
export function resultView(text: string, output: Output): View | undefined {
  if (output.type !== 'json' || !output.view) return
  try {
    const data: Json = JSON.parse(text)
    return output.view === 'report' ? report(data, output) : table(data)
  } catch {
    return
  }
}
export function cell(row: Values, { root, child }: Column): Json | undefined {
  if (!own(row, root)) return
  const value = row[root]
  if (child === undefined) return obj(value) && Object.keys(value).length ? undefined : value
  return obj(value) && own(value, child) ? value[child] : undefined
}
export const asText = (v: Json) => (typeof v === 'string' ? v : JSON.stringify(v))
export function tableRows(view: Table, query: string, order?: { index: number; asc: boolean }) {
  const find = query.trim().toLowerCase()
  const rows = find
    ? view.rows.filter((row) => Object.values(row).some((v) => asText(v).toLowerCase().includes(find)))
    : view.rows
  if (!order) return rows
  const column = view.columns[order.index]
  if (!column) return rows
  const key = (v: Json | undefined) => (typeof v === 'number' || v === undefined ? v : asText(v))
  return rows
    .map((row) => ({ row, key: key(cell(row, column)) }))
    .sort((a, b) => {
      if (a.key === b.key) return 0
      if (a.key === undefined) return 1
      if (b.key === undefined) return -1
      const cmp =
        typeof a.key === 'number' && typeof b.key === 'number'
          ? a.key - b.key
          : typeof a.key !== typeof b.key
            ? typeof a.key === 'number'
              ? -1
              : 1
            : String(a.key).localeCompare(String(b.key))
      return order.asc ? cmp : -cmp
    })
    .map((r) => r.row)
}
