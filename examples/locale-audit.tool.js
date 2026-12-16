tool({
  id: 'locale-audit',
  title: 'Translation check',
  titleZh: '翻译文件校对',
  description: 'Find missing keys, unused entries and changed {placeholders} between two JSON locales.',
  descriptionZh: '比较两份翻译 JSON，找出漏译、多余的键和不一致的 {占位符}。',
  inputs: {
    translated: { type: 'json', label: 'Translated JSON', labelZh: '译文 JSON' },
    original: { type: 'json', label: 'Reference JSON', labelZh: '参照 JSON' },
  },
  output: {
    type: 'json',
    filename: 'translations.json',
    view: 'report',
    fields: {
      missing: { label: 'Missing', labelZh: '缺少条目', tone: 'negative' },
      extra: { label: 'Extra', labelZh: '多余条目' },
      placeholders: { label: 'Placeholder mismatch', labelZh: '占位符不一致', tone: 'negative' },
    },
  },
  example: {
    translated: {
      title: '项目',
      inbox: { messages: '收到 {n} 条消息', logout: '退出' },
      help: '查看帮助',
    },
    original: {
      title: 'Projects',
      inbox: { messages: '{count} messages', logout: 'Sign out', search: 'Search' },
    },
  },
  tests: [
    {
      name: 'Nested keys',
      input: { translated: { b: { ok: '是' } }, original: { b: { ok: 'Yes', cancel: 'Cancel' } } },
      expect: { missing: ['/b/cancel'], extra: [], placeholders: [] },
    },
    {
      name: 'Escaped pointers and variables',
      input: { translated: { 'a/b': 'Hi {{name}}' }, original: { 'a/b': 'Hi {user}' } },
      expect: {
        missing: [],
        extra: [],
        placeholders: [{ path: '/a~1b', expected: ['user'], found: ['name'] }],
      },
    },
    {
      name: 'Different order is allowed',
      input: { translated: { q: '{b} {a}' }, original: { q: '{a} {b}' } },
      expect: { missing: [], extra: [], placeholders: [] },
    },
    { name: 'Require an object', input: { translated: [], original: {} }, throws: 'JSON objects' },
  ],
  run({ translated, original }) {
    function fields(root) {
      if (!root || Array.isArray(root) || typeof root !== 'object')
        throw Error('Both locales must be JSON objects.')
      const out = new Map()
      function walk(x, path) {
        if (typeof x === 'string') {
          out.set(path, Array.from(x.matchAll(/\{\{?\s*([\w.-]+)\s*\}\}?/g), (m) => m[1]).sort())
        } else if (!x || typeof x !== 'object') throw Error('Expected text at ' + path)
        else
          for (const [k, v] of Object.entries(x))
            walk(v, path + '/' + k.replaceAll('~', '~0').replaceAll('/', '~1'))
      }
      walk(root, '')
      return out
    }
    const a = fields(original),
      b = fields(translated)
    const missing = [],
      extra = [],
      placeholders = []
    for (const path of [...a.keys()].sort()) {
      if (!b.has(path)) missing.push(path)
      else if (JSON.stringify(a.get(path)) !== JSON.stringify(b.get(path)))
        placeholders.push({ path, expected: a.get(path), found: b.get(path) })
    }
    for (const path of [...b.keys()].sort()) if (!a.has(path)) extra.push(path)
    return { missing, extra, placeholders }
  },
})
