tool({
  id: 'eval-diff',
  title: 'Compare AI evaluations',
  titleZh: '比较两轮 AI 评测',
  description:
    'Match two runs by id. Each row needs a boolean pass. Add ms and tokens to compare latency and usage on paired cases.',
  descriptionZh: '按 id 匹配两轮结果。每条用例需提供布尔值 pass，可选填 ms 和 tokens 来比较耗时与用量。',
  inputs: {
    candidate: {
      type: 'json',
      label: 'New run',
      labelZh: '新版结果',
      jsonLines: true,
      description: 'JSON array or JSONL · { id, pass, ms?, tokens? }',
      descriptionZh: 'JSON 数组或 JSONL · { id, pass, ms?, tokens? }',
    },
    baseline: {
      type: 'json',
      label: 'Baseline',
      labelZh: '基准结果',
      jsonLines: true,
      description: 'JSON array or JSONL · { id, pass, ms?, tokens? }',
      descriptionZh: 'JSON 数组或 JSONL · { id, pass, ms?, tokens? }',
    },
  },
  output: {
    type: 'json',
    filename: 'comparison.json',
    view: 'report',
    fields: {
      compared: { label: 'Paired cases', labelZh: '匹配用例' },
      passed: { label: 'Passed', labelZh: '通过数' },
      meanMs: { label: 'Mean latency (ms)', labelZh: '平均耗时 (ms)' },
      meanTokens: { label: 'Mean tokens', labelZh: '平均 Token 数' },
      regressed: { label: 'Regressed', labelZh: '退步', tone: 'negative' },
      improved: { label: 'Improved', labelZh: '进步', tone: 'positive' },
      stillFailing: { label: 'Still failing', labelZh: '仍未通过', tone: 'negative' },
      added: { label: 'Added', labelZh: '新增' },
      removed: { label: 'Removed', labelZh: '移除' },
    },
  },
  example: {
    candidate: [
      { id: 'translate', pass: true, ms: 440, tokens: 120 },
      { id: 'cite-sources', pass: true, ms: 510, tokens: 94 },
      { id: 'format-json', pass: false, ms: 520, tokens: 173 },
      { id: 'new-task', pass: true, ms: 100, tokens: 22 },
    ],
    baseline: [
      { id: 'format-json', pass: true, ms: 850, tokens: 168 },
      { id: 'translate', pass: true, ms: 605, tokens: 158 },
      { id: 'cite-sources', pass: false, ms: 660, tokens: 112 },
    ],
  },
  tests: [
    {
      name: 'Same pass count, different failures',
      input: {
        baseline: [
          { id: 'a', pass: true },
          { id: 'b', pass: false },
        ],
        candidate: [
          { id: 'b', pass: true },
          { id: 'a', pass: false },
        ],
      },
      expect: {
        compared: 2,
        passed: { before: 1, after: 1 },
        improved: ['b'],
        regressed: ['a'],
        stillFailing: [],
        added: [],
        removed: [],
      },
    },
    {
      name: 'New and removed rows stay out of comparisons',
      input: {
        baseline: [
          { id: 'a', pass: false, tokens: 100 },
          { id: 'b', pass: false, ms: 500 },
        ],
        candidate: [
          { id: 'a', pass: true, tokens: 0 },
          { id: 'c', pass: true, ms: 100 },
        ],
      },
      expect: {
        compared: 1,
        passed: { before: 0, after: 1 },
        improved: ['a'],
        regressed: [],
        stillFailing: [],
        added: ['c'],
        removed: ['b'],
        meanTokens: { pairs: 1, before: 100, after: 0, delta: -100 },
      },
    },
    {
      name: 'Compare latency only where both runs measured it',
      input: {
        baseline: [
          { id: 1, pass: false, ms: 20 },
          { id: 2, pass: true, ms: 40 },
        ],
        candidate: [
          { id: 1, pass: false, ms: 25.5 },
          { id: 2, pass: true },
        ],
      },
      expect: {
        compared: 2,
        passed: { before: 1, after: 1 },
        improved: [],
        regressed: [],
        stillFailing: ['1'],
        added: [],
        removed: [],
        meanMs: { pairs: 1, before: 20, after: 25.5, delta: 5.5 },
      },
    },
    {
      name: 'Reject duplicate ids',
      input: {
        candidate: [
          { id: 1, pass: true },
          { id: '1', pass: false },
        ],
        baseline: [],
      },
      throws: 'Duplicate',
    },
    {
      name: 'Reject ambiguous scores',
      input: { candidate: [{ id: 'a', pass: 'false' }], baseline: [] },
      throws: 'boolean',
    },
    {
      name: 'No overlap',
      input: { candidate: [{ id: 'a', pass: true }], baseline: [{ id: 'b', pass: true }] },
      throws: 'No common',
    },
    {
      name: 'Reject negative time',
      input: { candidate: [{ id: 1, pass: true, ms: -1 }], baseline: [] },
      throws: 'Invalid ms',
    },
  ],
  run({ candidate, baseline }) {
    function index(rows, label) {
      if (!Array.isArray(rows)) throw Error('Use a JSON array for ' + label + '.')
      const result = new Map()
      for (const [i, row] of rows.entries()) {
        const at = label + ' row ' + (i + 1)
        if (!row || !((typeof row.id === 'string' && row.id.trim()) || Number.isSafeInteger(row.id)))
          throw Error('Provide a nonempty id in ' + at + '.')
        const key = String(row.id)
        if (result.has(key)) throw Error('Duplicate id in ' + at + '.')
        if (typeof row.pass !== 'boolean') throw Error('Use a boolean pass in ' + at + '.')
        for (const k of ['ms', 'tokens']) {
          if (
            Object.hasOwn(row, k) &&
            (!Number.isFinite(row[k]) ||
              row[k] < 0 ||
              row[k] > Number.MAX_SAFE_INTEGER ||
              (k === 'tokens' && !Number.isSafeInteger(row[k])))
          )
            throw Error('Invalid ' + k + ' in ' + at + '.')
        }
        result.set(key, row)
      }
      return result
    }
    const before = index(baseline, 'baseline')
    const after = index(candidate, 'candidate')
    const paired = [...before.keys()].filter((k) => after.has(k)).sort()
    if (!paired.length) throw Error('No common ids. Compare runs with overlapping cases.')
    const report = {
      compared: paired.length,
      passed: { before: 0, after: 0 },
      improved: [],
      regressed: [],
      stillFailing: [],
      added: [...after.keys()].filter((k) => !before.has(k)).sort(),
      removed: [...before.keys()].filter((k) => !after.has(k)).sort(),
    }
    for (const id of paired) {
      const a = before.get(id).pass
      const b = after.get(id).pass
      if (a) report.passed.before++
      if (b) report.passed.after++
      if (a !== b) report[b ? 'improved' : 'regressed'].push(id)
      else if (!a) report.stillFailing.push(id)
    }
    const round = (x) => Math.round(x * 100) / 100
    for (const [field, label] of [
      ['ms', 'meanMs'],
      ['tokens', 'meanTokens'],
    ]) {
      const keys = paired.filter((k) => before.get(k)[field] != null && after.get(k)[field] != null)
      if (!keys.length) continue
      const mean = (rows) => keys.reduce((n, k) => n + rows.get(k)[field], 0) / keys.length
      const a = mean(before),
        b = mean(after)
      report[label] = { pairs: keys.length, before: round(a), after: round(b), delta: round(b - a) }
    }
    return report
  },
})
