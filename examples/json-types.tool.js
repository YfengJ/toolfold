tool({
  id: 'json-types',
  title: 'JSON to TypeScript',
  titleZh: 'JSON 转 TypeScript',
  description:
    'Infer a TypeScript type from one API payload. Compare every array item to find missing and nullable fields.',
  descriptionZh: '把接口响应变成 TypeScript 类型。逐项比较数组元素，区分字段缺失和空值。',
  inputs: {
    data: { type: 'json', label: 'API response', labelZh: '接口响应' },
    root: { type: 'string', label: 'Type name', labelZh: '类型名称', default: 'ResponseData' },
    readonly: { type: 'boolean', label: 'Readonly fields', labelZh: '只读字段', default: false },
  },
  output: { type: 'text', filename: 'response.ts' },
  example: {
    data: [
      {
        id: 17,
        title: 'Add dark mode',
        labels: ['design', 'ui'],
        author: { name: 'Nora' },
        closedAt: null,
      },
      {
        id: 19,
        title: 'Update docs',
        labels: [],
        author: { name: 'Kai', bot: true },
        closedAt: '2026-06-11',
        votes: 8,
      },
    ],
    root: 'Issues',
  },
  tests: [
    {
      name: 'Optional fields and null',
      input: {
        data: [
          { id: 1, note: null },
          { id: 2, note: 'ok', visible: true },
        ],
        root: 'Rows',
      },
      expect:
        'export type Rows = Array<{\n  id: number\n  note: string | null\n  visible?: boolean\n}>\n',
    },
    {
      name: 'Empty lists and punctuation',
      input: { data: { 'a-b': [] }, readonly: true },
      expect: 'export type ResponseData = {\n  readonly "a-b": ReadonlyArray<unknown>\n}\n',
    },
    {
      name: 'Look past the first array entry',
      input: { data: [false, 3, [], null, 'ok'] },
      expect: 'export type ResponseData = Array<number | string | boolean | Array<unknown> | null>\n',
    },
    {
      name: 'Repeated nested objects',
      input: { data: [{ a: { b: 1 } }, { a: { b: 2, c: null } }] },
      expect: 'export type ResponseData = Array<{\n  a: {\n    b: number\n    c?: null\n  }\n}>\n',
    },
    { name: 'Reject invalid type names', input: { data: [], root: 'class' }, throws: 'type name' },
  ],
  run({ data, root, readonly }) {
    const name = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/
    const reserved =
      'abstract any as assert asserts async await bigint boolean break case catch class const constructor continue debugger declare default delete do else enum export extends false finally for from function get if implements import in infer instanceof interface intrinsic is keyof let module namespace never new null number object of package private protected public readonly require return set static string super switch symbol this throw true try type typeof undefined unique unknown var void while with yield Array ReadonlyArray'.split(
        ' ',
      )
    if (!name.test(root) || reserved.includes(root))
      throw Error('Choose a valid, non-reserved type name.')
    let visits = 0
    function infer(values, depth) {
      if (depth > 45) throw Error('Use a sample with fewer than 45 nested levels.')
      const primitive = new Set(),
        objects = [],
        items = []
      let arrays = false
      for (const x of values) {
        if (++visits > 190000) throw Error('Use a smaller sample.')
        if (x === null) primitive.add('null')
        else if (Array.isArray(x)) {
          arrays = true
          for (const item of x) items.push(item)
        } else if (typeof x === 'object') objects.push(x)
        else primitive.add(typeof x)
      }
      const types = ['number', 'string', 'boolean'].filter((t) => primitive.has(t))
      if (arrays) types.push((readonly ? 'ReadonlyArray' : 'Array') + '<' + infer(items, depth) + '>')
      if (objects.length) {
        const fields = new Map()
        for (const object of objects) {
          for (const key of Object.keys(object)) {
            if (!fields.has(key)) fields.set(key, [])
            fields.get(key).push(object[key])
          }
        }
        const pad = '  '.repeat(depth)
        const lines = []
        for (const [key, items] of fields) {
          const prop = name.test(key)
            ? key
            : JSON.stringify(key)
                .replace(/\u2028/g, '\\u2028')
                .replace(/\u2029/g, '\\u2029')
          const mark = items.length === objects.length ? '' : '?'
          lines.push(
            pad + '  ' + (readonly ? 'readonly ' : '') + prop + mark + ': ' + infer(items, depth + 1),
          )
        }
        types.push(lines.length ? '{\n' + lines.join('\n') + '\n' + pad + '}' : 'object')
      }
      if (primitive.has('null')) types.push('null')
      return types.join(' | ') || 'unknown'
    }
    return 'export type ' + root + ' = ' + infer([data], 0) + '\n'
  },
})
