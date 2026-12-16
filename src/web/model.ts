import {
  convert,
  display,
  primary,
  type Values,
  type TestResult,
  type Tool,
  type Spec,
} from '../core/contract.ts'
import type { Entry } from '../core/batch.ts'

export type Raw = Record<string, string>
export type Mode = 'run' | 'batch' | 'source' | 'tests' | 'connect'
export type Doc = {
  key: string
  tool: Tool
  source: string
  values: Raw
  mode: Mode
  error?: string
  result?: string
  stamp?: string
  tested?: TestResult[]
  files: File[]
  entries: Entry[]
  batchFault?: string
  preview?: number
  changed?: boolean
  unsaved?: boolean
}
export function fields(spec: Spec, withExample = true) {
  const data: Raw = Object.create(null)
  for (const [k, f] of Object.entries(spec.inputs)) {
    const value = withExample && Object.hasOwn(spec.example, k) ? spec.example[k] : f.default
    data[k] = value === undefined ? '' : f.type === 'json' ? display(value) : String(value)
  }
  return data
}
export function formArguments(spec: Spec, data: Raw, optionsOnly = false): Values {
  const out: Values = Object.create(null)
  for (const [k, f] of Object.entries(spec.inputs)) {
    if (optionsOnly && k === primary(spec)) continue
    out[k] = convert(f, data[k], k)
  }
  return out
}
export const fresh = (key: string, tool: Tool): Doc => ({
  tool,
  key,
  source: tool.source,
  values: fields(tool.spec),
  mode: 'run',
  files: [],
  entries: [],
})
export function fieldChange(doc: Doc, k: string, value: string): Partial<Doc> {
  return {
    values: { ...doc.values, [k]: value },
    error: undefined,
    changed: true,
    ...(k !== primary(doc.tool.spec) ? { entries: [], batchFault: undefined, preview: undefined } : {}),
  }
}
export type Change = (s: Partial<Doc>) => void
