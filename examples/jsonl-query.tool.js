tool({
  id: 'jsonl-query',
  title: 'JSONL inspector',
  titleZh: 'JSONL 日志筛选',
  description:
    'Filter newline-delimited JSON and keep only selected paths. See the exact input lines that matched.',
  descriptionZh: '按字段路径筛选 JSONL，提取指定字段并保留原始行号。',
  inputs: {
    log: { type: 'text', label: 'JSON lines', labelZh: '每行一个 JSON 对象' },
    where: { type: 'string', label: 'Match field', labelZh: '筛选字段', default: '' },
    equal: { type: 'string', label: 'Equals', labelZh: '匹配值', default: '' },
    keep: { type: 'string', label: 'Keep fields', labelZh: '保留字段', default: '' },
  },
  output: {
    type: 'json',
    filename: 'selection.json',
    view: 'table',
    fields: {
      line: { label: 'Line', labelZh: '行号' },
      value: { label: 'Value', labelZh: '字段' },
    },
  },
  example: {
    log: '{"agent":"review","status":"done","usage":{"input":201}}\n{"agent":"docs","status":"retry","usage":{"input":832}}\n{"agent":"tests","status":"retry","usage":{"input":114}}',
    where: 'status',
    equal: 'retry',
    keep: 'agent, usage.input',
  },
  tests: [
    {
      name: 'Do not drop a zero',
      input: { log: '{"a":0}', keep: 'a' },
      expect: [{ line: 1, value: { a: 0 } }],
    },
    {
      name: 'Filter and extract',
      input: { log: '{"a":{"b":1}}\n{"a":{"b":2}}', where: 'a.b', equal: '2', keep: 'a.b' },
      expect: [{ line: 2, value: { 'a.b': 2 } }],
    },
    { name: 'Report original line', input: { log: '\nnot data' }, throws: 'line 2' },
  ],
  run({ log, where, equal, keep }) {
    const get = (value, path) =>
      path
        .split('.')
        .reduce(
          (obj, k) => (obj && typeof obj === 'object' && Object.hasOwn(obj, k) ? obj[k] : undefined),
          value,
        )
    const fields = keep
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean)
    const result = []
    for (const [index, row] of log.split(/\r\n|\n|\r/).entries()) {
      if (!row.trim()) continue
      let data
      try {
        data = JSON.parse(row)
      } catch {
        throw Error('Invalid JSON on line ' + (index + 1))
      }
      const value = get(data, where.trim())
      if (where.trim() && (value === undefined || String(value) !== equal)) continue
      const out = fields.length ? Object.fromEntries(fields.map((k) => [k, get(data, k) ?? null])) : data
      result.push({ line: index + 1, value: out })
    }
    return result
  },
})
