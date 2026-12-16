tool({
  id: 'unique-lines',
  title: 'Unique lines',
  titleZh: '逐行去重',
  description: 'Clean up a pasted list. Keep the first occurrence, optionally ignoring case.',
  descriptionZh: '清理复制来的清单，每项只保留第一次出现的写法。',
  inputs: {
    lines: { type: 'text', label: 'One item per line', labelZh: '每行一项' },
    fold: { type: 'boolean', label: 'Ignore case', labelZh: '忽略大小写', default: true },
    order: {
      type: 'select',
      label: 'Order',
      labelZh: '排序',
      options: ['original', 'alphabetical'],
      default: 'original',
    },
  },
  output: { type: 'text', filename: 'unique.txt' },
  example: { lines: 'TypeScript\nSQLite\nTypeScript\n Go \nsqlite\nRust' },
  tests: [
    { name: 'Trim, deduplicate and drop empty rows', input: { lines: 'b\n a\nB\r\n ' }, expect: 'b\na' },
    { name: 'Respect case', input: { lines: 'A\na', fold: false }, expect: 'A\na' },
    {
      name: 'Sort when requested',
      input: { lines: 'c\nb\na', order: 'alphabetical' },
      expect: 'a\nb\nc',
    },
  ],
  run({ lines, fold, order }) {
    const seen = new Set()
    const list = []
    for (const raw of lines.split(/\r\n|\r|\n/)) {
      const item = raw.trim()
      const key = fold ? item.toLowerCase() : item
      if (!item || seen.has(key)) continue
      list.push(item)
      seen.add(key)
    }
    if (order === 'alphabetical') list.sort()
    return list.join('\n')
  },
})
