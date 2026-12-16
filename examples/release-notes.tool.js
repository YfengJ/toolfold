tool({
  id: 'release-notes',
  title: 'Release notes',
  titleZh: '生成更新日志',
  description:
    'Group Conventional Commits from git log --oneline into Markdown, preserving scopes and breaking changes.',
  descriptionZh: '把 git log --oneline 中的约定式提交整理为 Markdown，保留修改范围，单列破坏性变更。',
  inputs: {
    log: { type: 'text', label: 'Commit subjects', labelZh: '提交标题' },
    title: { type: 'string', label: 'Heading', labelZh: '标题', default: 'Unreleased' },
    language: {
      type: 'select',
      label: 'Language',
      labelZh: '语言',
      options: ['English', '中文'],
      default: 'English',
    },
    maintenance: {
      type: 'boolean',
      label: 'Include maintenance',
      labelZh: '包含维护项',
      default: false,
    },
  },
  output: { type: 'text', filename: 'release.md' },
  example: {
    log: '39ab947 feat(editor): compare two drafts side by side (#71)\nb77ea15 docs: add a first-run guide\na5c9087 fix: preserve leading zeroes in order IDs\n472a591 feat(api)!: require an explicit version\n041e648 chore: refresh lockfile',
    title: 'Version 2.1',
  },
  tests: [
    {
      name: 'Scope and commit prefix',
      input: { log: '174b746 feat(ui): switch theme' },
      expect: '## Unreleased\n\n### Added\n- ui · switch theme\n',
    },
    {
      name: 'Preserve a breaking change',
      input: { log: 'fix!: remove v1\nchore: clean up', title: 'v2', language: '中文' },
      expect: '## v2\n\n### 破坏性变更\n- remove v1\n',
    },
    {
      name: 'Keep unstructured subjects',
      input: { log: 'Update help' },
      expect: '## Unreleased\n\n### Other\n- Update help\n',
    },
    { name: 'Empty after filtering', input: { log: 'chore: build' }, throws: 'Nothing' },
  ],
  run({ log, title, language, maintenance }) {
    const groups = [[], [], [], [], [], [], []]
    const names =
      language === '中文'
        ? ['破坏性变更', '新增', '修复', '性能', '文档', '维护', '其他']
        : ['Breaking changes', 'Added', 'Fixed', 'Performance', 'Docs', 'Maintenance', 'Other']
    for (const line of log.split(/\r\n|\n|\r/)) {
      const text = line.trim().replace(/^[a-f0-9]{7,64}\s+/i, '')
      if (!text || /^Merge (branch|pull request|remote-tracking branch) /.test(text)) continue
      const parts = /^([a-z]+)(?:\(([^()]+)\))?(!)?:\s*(.+)$/i.exec(text)
      if (!parts) {
        groups[6].push(text)
        continue
      }
      const [, kind, scope, breaking, detail] = parts
      const index = breaking
        ? 0
        : ['feat', 'fix', 'perf', 'docs'].indexOf(kind.toLowerCase()) + 1 ||
          (/^(chore|ci|build|test|style|refactor)$/i.test(kind) ? 5 : 6)
      if (index === 5 && !maintenance) continue
      groups[index].push((scope ? scope + ' · ' : '') + detail)
    }
    const sections = groups
      .map((g, i) => (g.length ? '### ' + names[i] + '\n- ' + g.join('\n- ') : ''))
      .filter(Boolean)
    if (!sections.length) throw Error('Nothing to include. Add commits or include maintenance.')
    return '## ' + (title.trim() || 'Unreleased') + '\n\n' + sections.join('\n\n') + '\n'
  },
})
