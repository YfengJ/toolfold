import { bytes, limits, obj, own, tree, type RowEditor, type Values } from './contract.ts'

export type Review = {
  data: Values
  editor: RowEditor
  items: [string, Values][]
}

// The editor is an optional view of existing JSON values. Incompatible data can
// still be edited in the source field and validated by the tool itself.
export function asReview(raw: string, editor?: RowEditor): Review | undefined {
  if (!editor || !raw || raw.length > limits.output) return
  try {
    const data = JSON.parse(raw)
    if (!obj(data) || !own(data, editor.rows)) return
    const rows = data[editor.rows]
    if (!obj(rows)) return
    const items = Object.entries(rows)
    if (!items.length || items.length > 10000) return
    if (
      !items.every(
        ([, row]) =>
          obj(row) &&
          own(row, editor.field) &&
          (row[editor.field] === null || typeof row[editor.field] === 'string') &&
          Object.keys(row).length <= 16 &&
          Object.values(row).every((v) => v === null || typeof v !== 'object'),
      )
    )
      return
    tree(data)
    if (bytes(JSON.stringify(data)) > limits.input) return
    return { data, editor, items: items as [string, Values][] }
  } catch {
    return
  }
}
export function revise({ data, editor, items }: Review, edits: ReadonlyMap<string, string>) {
  const rows = Object.fromEntries(
    items.map(([key, row]) => [key, edits.has(key) ? { ...row, [editor.field]: edits.get(key)! } : row]),
  )
  return { ...data, [editor.rows]: rows }
}
