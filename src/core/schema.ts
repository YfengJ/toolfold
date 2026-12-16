import { type Field, type Spec } from './contract.ts'
function property(field: Field) {
  const { type, label, description, options, min, max, integer } = field
  const value: Record<string, unknown> = { title: label }
  if (description) value.description = description
  if (field.jsonLines) {
    value.type = 'array'
    value.items = { type: 'object', additionalProperties: true }
    value.description = description ?? 'A JSON array of records.'
  } else if (type === 'json')
    value.description =
      description ?? 'A JSON value, such as an object or an array. Pass the value directly.'
  else if (type === 'number') value.type = integer ? 'integer' : 'number'
  else if (type === 'boolean') value.type = 'boolean'
  else value.type = 'string'
  if (options) value.enum = options
  if (min !== undefined) value.minimum = min
  if (max !== undefined) value.maximum = max
  if (field.default !== undefined) value.default = field.default
  return value
}
export function schemas(spec: Spec) {
  const properties = Object.fromEntries(Object.entries(spec.inputs).map(([k, f]) => [k, property(f)]))
  const required = Object.keys(spec.inputs).filter((k) => spec.inputs[k].default === undefined)
  return {
    inputSchema: { type: 'object' as const, properties, required, additionalProperties: false },
    outputSchema: {
      type: 'object' as const,
      properties: { result: spec.output.type === 'text' ? { type: 'string' } : {} },
      required: ['result'],
      additionalProperties: false,
    },
  }
}
