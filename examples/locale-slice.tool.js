tool({
  id: 'locale-slice',
  title: 'Translate one module',
  titleZh: '按模块交接翻译',
  description:
    'Extract a module from a multilingual catalog. Review rows here or send the JSON to a translator and load their edits to merge.',
  descriptionZh: '从多语言总表提取一个模块。直接逐条校对，或发送精简稿给译者，收到修改稿再合并。',
  inputs: {
    catalog: { type: 'json', label: 'Multilingual catalog', labelZh: '多语言总表' },
    target: { type: 'string', label: 'Target language', labelZh: '目标语言', default: 'zh-CN' },
    prefix: { type: 'string', label: 'Key prefix', labelZh: '键前缀', default: '' },
    reference: { type: 'string', label: 'Source language', labelZh: '源语言', default: 'en' },
    review: {
      type: 'json',
      label: 'Edited review · null to extract',
      labelZh: '修改稿 · 留 null 提取',
      default: null,
      editor: { rows: 'entries', field: 'after' },
    },
  },
  output: { type: 'json', filename: 'locale.json' },
  example: {
    catalog: {
      'settings.title': { en: 'Preferences', 'zh-CN': '偏好设置', ja: '設定' },
      'settings.greet': { en: 'Hello, {{name}}', 'zh-CN': '你好，{{name}}' },
      'home.title': { en: 'Home', 'zh-CN': '首页' },
    },
    prefix: 'settings.',
  },
  tests: [
    {
      name: 'A prefix limits the review to one module',
      input: {
        catalog: { 'nav.title': { en: 'Menu', ja: '一覧' }, footer: { en: 'About' } },
        prefix: 'nav.',
      },
      expect: {
        reference: 'en',
        target: 'zh-CN',
        prefix: 'nav.',
        entries: { 'nav.title': { source: 'Menu', before: null, after: null } },
      },
    },
    {
      name: 'Change only the edited language and preserve other keys',
      input: {
        catalog: {
          save: { en: 'Save', fr: 'Sauve', it: 'Salva' },
          cancel: { en: 'Cancel', fr: 'Annuler' },
        },
        target: 'fr',
        review: {
          reference: 'en',
          target: 'fr',
          prefix: '',
          entries: { save: { source: 'Save', before: 'Sauve', after: 'Enregistrer' } },
        },
      },
      expect: {
        save: { en: 'Save', fr: 'Enregistrer', it: 'Salva' },
        cancel: { en: 'Cancel', fr: 'Annuler' },
      },
    },
    {
      name: 'Add a language to one key',
      input: {
        catalog: { greet: { en: 'Hi {{user}}' } },
        review: {
          reference: 'en',
          target: 'zh-CN',
          prefix: '',
          entries: { greet: { source: 'Hi {{user}}', before: null, after: '您好，{{user}}' } },
        },
      },
      expect: { greet: { en: 'Hi {{user}}', 'zh-CN': '您好，{{user}}' } },
    },
    {
      name: 'Reject stale text',
      input: {
        catalog: { save: { en: 'Save', 'zh-CN': '保存' } },
        review: {
          reference: 'en',
          target: 'zh-CN',
          prefix: '',
          entries: { save: { source: 'Save', before: '储存', after: '保留' } },
        },
      },
      throws: 'Changed since extraction',
    },
    {
      name: 'Reject missing substitutions',
      input: {
        catalog: { hello: { en: 'Hello {{name}}' } },
        review: {
          reference: 'en',
          target: 'zh-CN',
          prefix: '',
          entries: { hello: { source: 'Hello {{name}}', before: null, after: '你好' } },
        },
      },
      throws: 'Placeholders',
    },
    {
      name: 'Do not overwrite an unrelated language',
      input: {
        catalog: { ok: { en: 'OK' } },
        review: {
          reference: 'en',
          target: 'es',
          prefix: '',
          entries: { ok: { source: 'OK', before: null, after: 'Bien' } },
        },
      },
      throws: 'Review settings',
    },
    {
      name: 'Flag an empty selection',
      input: { catalog: { ok: { en: 'OK' } }, prefix: 'menu.' },
      throws: 'No keys',
    },
  ],
  run({ catalog, target, prefix, reference, review }) {
    const record = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
    const language = (x) => /^[a-zA-Z][a-zA-Z0-9_-]{0,34}$/.test(x)
    if (!record(catalog)) throw Error('Expected a catalog keyed by message id.')
    if (!language(reference) || !language(target) || reference === target)
      throw Error('Choose two distinct language codes.')
    const own = (x, k) => Object.hasOwn(x, k)
    function current(key) {
      if (!key.startsWith(prefix) || !own(catalog, key))
        throw Error('Unknown key or outside prefix: ' + key)
      const row = catalog[key]
      if (!record(row) || !own(row, reference) || typeof row[reference] !== 'string')
        throw Error('Missing source at ' + key)
      if (own(row, target) && typeof row[target] !== 'string') throw Error('Expected text at ' + key)
      const before = own(row, target) ? row[target] : null
      return { source: row[reference], before, after: before }
    }
    if (review === null) {
      const keys = Object.keys(catalog).filter((key) => key.startsWith(prefix))
      if (!keys.length) throw Error('No keys match this prefix.')
      return {
        reference,
        target,
        prefix,
        entries: Object.fromEntries(keys.map((key) => [key, current(key)])),
      }
    }
    if (
      !record(review) ||
      review.reference !== reference ||
      review.target !== target ||
      review.prefix !== prefix ||
      !record(review.entries)
    )
      throw Error('Review settings differ. Check both languages and the prefix.')
    const edits = Object.entries(review.entries)
    if (!edits.length) throw Error('Empty review.')
    const vars = (s) =>
      (s.match(/\{\{\s*[\w.-]+\s*\}\}|\{\s*[\w.-]+\s*\}|%(?:[1-9]\d*\$)?[sdf]/g) || []).sort().join('\n')
    for (const [key, change] of edits) {
      const { source, before } = current(key)
      if (!record(change) || change.source !== source || change.before !== before)
        throw Error('Changed since extraction: ' + key + '. Extract a fresh copy.')
      if (
        !own(change, 'after') ||
        Object.keys(change).some((k) => !['after', 'before', 'source'].includes(k))
      )
        throw Error('Edit only the after field at ' + key)
      if (change.after === before) continue
      if (typeof change.after !== 'string' || !change.after.trim())
        throw Error('Expected nonempty text at ' + key)
      if (vars(change.after) !== vars(before || source)) throw Error('Placeholders changed at ' + key)
      catalog[key] = { ...catalog[key], [target]: change.after }
    }
    return catalog
  },
})
