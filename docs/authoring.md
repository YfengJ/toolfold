# Write a tool

[Open the studio](https://yfengj.github.io/toolfold/#en) · [Example sources](../examples) · [CLI and MCP](cli.md) · [中文快速入门](../README.zh-CN.md)

Start with a task whose output you can check. A good example is “given JSON rows of recorded build durations, keep the slowest build for each project.” A model can help write the rule. ToolFold reruns that rule on the next input without making model calls.

## Three starting points

- **AI chat** — Choose **Create a tool**. Describe the task, check the generated instructions, then copy them into your chat. Bring the JavaScript response back to **Paste code**. A single fenced JavaScript block is accepted.
- **Coding agent** — Download the [authoring skill](https://github.com/YfengJ/toolfold/releases/latest/download/toolfold-skill.zip). Review and extract the `toolfold` directory under your project's `.agents/skills/` for Codex or `.claude/skills/` for Claude Code. Ask the agent to use ToolFold to make the tool and run its tests. The ZIP includes the runner. [Read the skill](../skills/toolfold/SKILL.md).
- **By hand** — Paste the example below or run `node toolfold.mjs init --out mine.tool.js` to start with a smaller template.

Use fictional sample values. Anyone with the tool can read the entire source, defaults, examples and tests.

## A complete tool

Save as `slow-builds.tool.js` or paste into the studio.

```js
tool({
  id: 'slow-builds',
  title: 'Slowest builds',
  description: 'Find the longest build in milliseconds for each project.',
  inputs: {
    rows: { type: 'json', label: 'Build records' },
    minimum: { type: 'number', label: 'Minimum ms', min: 0, default: 0 }
  },
  output: { type: 'json', filename: 'slow-builds.json', view: 'report' },
  example: {
    rows: [{ project: 'docs', ms: 400 }, { project: 'docs', ms: 530 }]
  },
  tests: [
    {
      name: 'Keep the maximum',
      input: { rows: [{ project: 'web', ms: 8 }, { project: 'web', ms: 3 }] },
      expect: { web: 8 }
    },
    {
      name: 'Include the exact threshold',
      input: { rows: [{ project: 'app', ms: 8 }, { project: 'docs', ms: 4 }], minimum: 8 },
      expect: { app: 8 }
    },
    {
      name: 'Reject negative duration',
      input: { rows: [{ project: 'app', ms: -1 }] },
      throws: 'Invalid build'
    }
  ],
  run({ rows, minimum }) {
    if (!Array.isArray(rows)) throw Error('Expected an array.')
    const maxima = new Map()
    for (const row of rows) {
      if (!row || typeof row.project !== 'string' || !row.project.trim() ||
          !Number.isFinite(row.ms) || row.ms < 0) throw Error('Invalid build')
      if (row.ms >= minimum) {
        maxima.set(row.project, Math.max(maxima.get(row.project) ?? 0, row.ms))
      }
    }
    return Object.fromEntries(maxima)
  }
})
```

```sh
node toolfold.mjs test slow-builds.tool.js
node toolfold.mjs build slow-builds.tool.js
node toolfold.mjs run slow-builds.html --example
node toolfold.mjs skill slow-builds.html
```

The example returns `{"docs":530}`. A check also runs before export. If you paste code with failing assertions, open **Tests → Prepare a fix** to generate a prompt containing the source and failing checks. Review it before sharing. Decide whether the rule or the expected result is wrong.

## The contract

Call `tool({ ... })` exactly once with the following fields. A tool is a self-contained JavaScript script. Use synchronous, pure data transformations.

| Field | Contract |
| --- | --- |
| `id` | Start with a lowercase ASCII letter. Use up to 48 lowercase letters, digits, underscores or hyphens. Prefer short hyphenated names. |
| `title`, `description` | Required user-facing strings up to 96 and 640 characters. Add `titleZh` and `descriptionZh` for a Chinese UI. |
| `inputs` | 1–20 fields in declaration order. Keys start with an ASCII letter and can include letters, digits and underscores, up to 48 characters. Avoid built-in object property names. |
| `output` | A `type` of `text` or `json` plus a short `filename` such as `report.md`. Use a plain filename with an extension. For JSON, `trailingNewline: true` adds a final LF to the formatted result for repositories that expect one. It keeps the structured value unchanged. |
| `example` | An object containing each required input. This runs when a tool opens. |
| `tests` | Up to 24 cases, each with a unique `name`, an `input` object and either `expect` or `throws`. Strongly recommended. |
| `run` | A synchronous function receiving one argument object after validation and defaults. Return a string for text output or a JSON value for JSON output. |

### Fields

The first input receives piped data or one file per batch item. Use the remaining fields for settings and reference data. Each field can have a `label`, `labelZh`, `description` and `default`. Fields without a default are required. Give boolean switches explicit defaults. `null` is valid for JSON.

| Type | Value and options |
| --- | --- |
| `text` | Multiline string, often used for logs and Markdown |
| `string` | Single-line string |
| `json` | A parsed JSON value, including arrays and objects |
| `boolean` | A checkbox storing `true` or `false` |
| `number` | A finite number. Optional `min`, `max` and `integer: true` for safe integers |
| `select` | A string chosen from 1–256 unique string `options` |

### Accept JSON Lines

Set `jsonLines: true` on a `json` field to read an array of records, a single object or one object per nonblank line from a file, stdin or the browser. Invalid lines report the original line number for JSONL input. The field value inside `run` is an array of objects. Examples, tests, defaults, `--args` values and MCP arguments use that array directly. This option is separate from the row editor. See [the evaluation tool](../examples/eval-diff.tool.js).

### Give a person a readable result

For a JSON output, set `view: 'report'` to show an object of metrics and grouped lists, or `view: 'table'` for an array of records. The **JSON** button always shows the underlying result. Sorting and filtering only affect the visible view. The copy and download buttons, batch results, terminal, tests and agent clients use the complete result.

```js
output: {
  type: 'json',
  filename: 'review.json',
  view: 'report',
  fields: {
    duration: { label: 'Mean latency (ms)', labelZh: '平均耗时 (ms)' },
    regressed: { label: 'Regressed', labelZh: '退步', tone: 'negative' }
  }
}
```

A matching return value could look like this.

```json
{
  "duration": { "before": 705, "after": 490, "pairs": 3, "delta": -215 },
  "regressed": ["format-json"]
}
```

- **Report** accepts up to 40 top-level fields. Use primitive values for metrics, arrays for groups, and numeric `before` and `after` for comparisons. A comparison may include numeric `delta` and a nonnegative integer `pairs`. Each pair of nonnegative bars scales to its own larger value. The view displays the numbers returned by your function. Each group supports up to 10,000 entries. Larger reports can be browsed in pages of 30 entries and filtered by content.
- **Table** accepts up to 5,000 object rows and 24 columns. It expands nested objects by one level. Click a column heading for ascending, descending, then original order. Search the row values and page through 20 matches at a time.
- **Labels** are optional. `fields` maps top-level keys to labels. Use `labelZh` for a second language. An optional `tone` of `positive` or `negative` colors a group label in reports. Missing labels use the original keys. Unsupported data shapes fall back to the full JSON view.

Try the [AI evaluation report](https://yfengj.github.io/toolfold/#en/eval-diff) or the [JSONL table](https://yfengj.github.io/toolfold/#en/jsonl-query).

### Ask a person to review rows

For a two-step task provide a JSON field with an optional `editor` hint, for example `{ type: 'json', default: null, editor: { rows: 'entries', field: 'after' } }`. An initial run can return the following JSON.

```json
{
  "entries": {
    "menu.save": { "source": "Save", "before": "保存", "after": "保存" }
  }
}
```

The studio shows **Review rows** for compatible data in the result and in that field. A reviewer can search by key or original text, change the `after` values, download `review.json` or apply the edits and run again. The next call gets the whole review object in that field. Your function decides how to validate and merge it. Check the original values before accepting updates. See [the full example](../examples/locale-slice.tool.js) and [walkthrough](translation.md).

Use a single editor hint for a result. The editor accepts a map of 1–10,000 flat rows with up to 16 primitive or null properties each. The editable property must be a string or null. Incompatible values remain editable as JSON. Size limits still apply.

### Tests and runtime

`expect` uses deep JSON equality. Array order matters, object property order does not. Text must match exactly, including line endings. `throws` matches a case-sensitive substring in a normal tool or input-validation error. Timeouts and resource failures are failures.

Each execution starts a fresh QuickJS context. The runner supplies JSON data and the `tool` function. There is no module loader, host filesystem, network, DOM, console or Node API. Return plain data. Avoid time, randomness, side effects and dynamic code execution. Treat input as data. The runtime cannot guarantee deterministic behavior for arbitrary source.

| Boundary | Limit |
| --- | --- |
| Tool source / imported HTML | 128 KiB / 8 MiB |
| Input | 2 MiB per file and combined serialized arguments per call |
| Output | 3 MiB serialized result and 3 MiB formatted output |
| Nesting | Up to 80 JSON levels |
| Interpreter | 64 MiB guest heap and a 1,800 ms interrupt deadline per evaluation |
| Batch | 200 files, 48 MiB input files in total, 48 MiB total saved results |

A script may reach its heap, time or stack budget before the input byte limit. Large numbers can lose precision in JavaScript. Store exact IDs as strings. Use strings or integer units for values where floating-point rounding would matter.

## What travels with the file

An HTML export contains the interface, interpreter, notices and a versioned source record. The CLI extracts this record, checks SHA-256, and runs the source in QuickJS. A skill ZIP contains instructions, the tool's source, the runner and notices. Neither export serializes the current form state. A checksum identifies the source, but anyone who changes the file can change the checksum too. Read [trust and data handling](../SECURITY.md) before sharing or opening tools.
