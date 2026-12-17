# <img src="src/web/logo.svg" width="36" alt=""> ToolFold

**Keep the tool your AI wrote.** Turn a small JavaScript function into a double-click HTML app, a batch command and a tool your next AI session can use.

[Open the studio](https://yfengj.github.io/toolfold/#en) · [Download offline](https://github.com/YfengJ/toolfold/releases/latest/download/toolfold.html) · [Get the authoring skill](https://github.com/YfengJ/toolfold/releases/latest/download/toolfold-skill.zip) · [简体中文](README.zh-CN.md)

[![Project checks](https://github.com/YfengJ/toolfold/actions/workflows/pages.yml/badge.svg)](https://github.com/YfengJ/toolfold/actions/workflows/pages.yml) [![MIT](https://img.shields.io/badge/license-MIT-3655ED)](LICENSE)

[![ToolFold demo. Extract one module, review a translation offline, and reuse the same tool in a terminal or an agent.](docs/demo-en.gif)](https://yfengj.github.io/toolfold/start/index.html)

[Try the full demo](https://yfengj.github.io/toolfold/start/index.html) · [Download the offline kit](https://yfengj.github.io/toolfold/start/toolfold-starter.zip) · [Checksums](https://yfengj.github.io/toolfold/start/SHA256SUMS)

For the offline version, unzip the kit and open **START.html**. It includes the working example, a project toolbox, the studio and sample files for both the translation and AI evaluation exercises. Only the terminal and agent workflows need Node.js.

## One small file for a recurring job

Your team keeps 15 languages in a single JSON file. A translator needs 37 messages from one module. You can ask an AI to write the extraction and merge rules once, check them, then reuse the same logic every release.

1. [Open the full catalog](https://yfengj.github.io/toolfold/start/locale-slice.html#en). Choose **Review rows · 37**, search for `0012`, edit the translation and click **Apply and run**. Keep the `{{name}}` placeholder.
2. **Export tool → Offline HTML** gives a teammate a working app. Send it with just the review JSON. They can edit offline and return their changes.
3. Run that same HTML from a build script, export an **Agent Skill**, or connect via **MCP**. All three use the same source and tests.

The [reproducible demo](docs/translation.md) changes one value in a synthetic catalog of 27,345 translations, verifies every other value and rejects a stale edit. Try it from a checkout with `npm ci && npm run build && npm run demo`.

## Start where you work

| You have | Start here |
| --- | --- |
| A browser | [Open the studio](https://yfengj.github.io/toolfold/#en). Run the examples, drop in files or create a tool. No account or API key. |
| A chat assistant | Choose **Create a tool**, describe a repeatable task, copy the prompt into your chat and paste the JavaScript back. Check the tests before sharing. |
| Codex or Claude Code | [Install the authoring skill](docs/cli.md#give-it-to-an-agent). Try “Use ToolFold to turn this recurring build report into an offline app with tests.” |
| An existing ToolFold app | Open it locally, import it in the studio, or run it with [toolfold.mjs](https://github.com/YfengJ/toolfold/releases/latest/download/toolfold.mjs). |

Drag two JSON arrays or JSONL files into the [evaluation comparison](https://yfengj.github.io/toolfold/#en/eval-diff) to spot cases that regressed even when the total pass count looks unchanged. The [log viewer](https://yfengj.github.io/toolfold/#en/jsonl-query) turns JSONL into a searchable table. [Give your own tools a report or table](docs/authoring.md#give-a-person-a-readable-result) while keeping the full JSON for scripts.

## A toolbox for a project

[Try the developer toolbox](https://yfengj.github.io/toolfold/toolbox.html#en) or [download it](https://github.com/YfengJ/toolfold/releases/latest/download/toolbox.html). It includes the evaluation report, JSONL table, TypeScript generator, two translation tools and release notes.

Choose **Save a toolbox** in the studio. Select your own tools and examples, check the included source, then download one `toolbox.html`. Open it offline, run one tool by ID or give the same selection to an MCP client.

```sh
node toolfold.mjs box eval-diff locale-slice json-types --out toolbox.html
node toolfold.mjs list toolbox.html
node toolfold.mjs run "toolbox.html#eval-diff" --example
```

[Download the runner](https://github.com/YfengJ/toolfold/releases/latest/download/toolfold.mjs) for terminal use. [Learn how to connect one tool or the whole toolbox](docs/cli.md#project-toolboxes).

## Use the same HTML in a terminal

Download [the runner](https://github.com/YfengJ/toolfold/releases/latest/download/toolfold.mjs) and use Node.js 22.13 or later. It includes all runtime dependencies.

```sh
node toolfold.mjs build json-types --out types.html
node toolfold.mjs test types.html
echo '[{"id":1},{"id":2,"note":null}]' | node toolfold.mjs run types.html --set root=Issues
```

```ts
export type Issues = Array<{
  id: number
  note?: null
}>
```

Save an agent skill, process several input files, or let an MCP client start a local server.

```sh
node toolfold.mjs skill types.html
node toolfold.mjs batch types.html first.json second.json --out generated
codex mcp add toolfold -- node "$PWD/toolfold.mjs" mcp "$PWD/types.html"
```

For a quick trial with npm, the release also ships a self-contained package.

```sh
npx --yes https://yfengj.github.io/toolfold/toolfold-0.1.0.tgz run json-types --example
```

[CLI, PowerShell and MCP guide](docs/cli.md) · [Latest release and checksums](https://github.com/YfengJ/toolfold/releases/latest)

## Write a new tool

The entire tool is editable JavaScript. Define inputs in order, give a fictional example, specify expected results and return text or JSON. ToolFold supplies the interface, file inputs, batch loop, checks and client schemas.

```js
tool({
  id: 'total-ms',
  title: 'Total duration',
  description: 'Add up a JSON array of nonnegative durations in milliseconds.',
  inputs: { durations: { type: 'json', label: 'Milliseconds' } },
  output: { type: 'json', filename: 'duration.json' },
  example: { durations: [120, 35, 90] },
  tests: [
    { name: 'Sum', input: { durations: [4, 8] }, expect: { ms: 12 } },
    { name: 'Empty', input: { durations: [] }, expect: { ms: 0 } },
    { name: 'Negative', input: { durations: [-1] }, throws: 'Invalid duration' }
  ],
  run({ durations }) {
    if (!Array.isArray(durations) || durations.some(x => !Number.isFinite(x) || x < 0))
      throw Error('Invalid duration')
    return { ms: durations.reduce((total, x) => total + x, 0) }
  }
})
```

[Learn the contract](docs/authoring.md) · [Editable examples](examples) · [Propose a tool](https://github.com/YfengJ/toolfold/issues/new?template=recipe.yml)

## Tools to try

| Open a live example | What it does |
| --- | --- |
| [AI eval diff](https://yfengj.github.io/toolfold/#en/eval-diff) | Pair cases by ID, find wins and regressions hidden by an unchanged pass count, compare measured time and tokens. |
| [Locale handoff](https://yfengj.github.io/toolfold/#en/locale-slice) | Extract a language and key prefix, review rows and merge edits with conflict checks. |
| [JSON to TypeScript](https://yfengj.github.io/toolfold/#en/json-types) | Infer optional and nullable fields across records in a sample. |
| [Translation check](https://yfengj.github.io/toolfold/#en/locale-audit) | Compare keys and simple placeholders across language files. |
| [Release notes](https://yfengj.github.io/toolfold/#en/release-notes) | Group commit subjects from `git log --oneline` into Markdown. |
| [JSONL inspector](https://yfengj.github.io/toolfold/#en/jsonl-query) | Filter and project fields while retaining original line numbers. |
| [Unique lines](https://yfengj.github.io/toolfold/#en/unique-lines) | Deduplicate a list and keep the first spelling. |

## Runtime and privacy

ToolFold is designed for small, repeatable computations on UTF-8 text and JSON. It runs synchronous JavaScript in fresh QuickJS/WASM contexts, without host APIs, imports, network access or a model dependency. The browser uses a worker. Batch mode supports up to 200 files. Combined arguments are limited to 2 MiB per run and results to 3 MiB. [Full limits](docs/authoring.md#tests-and-runtime).

**Review before sharing.** HTML and skill exports include the source, defaults, examples and tests. They exclude your live form inputs, files and results. The CLI reads a checksum-checked source record from HTML. This checksum cannot prove who created the file. Open and install only trusted files. External AI clients may send data to providers. [Trust and data handling](SECURITY.md).

## Build from source

```sh
npm ci
npm run build
npm test
npx playwright install chromium firefox webkit
npm run verify
```

Open `dist/index.html` or run `node dist/toolfold.mjs --help`. The test suite includes offline browser exports, a two-person review, batch recovery, two MCP SDK clients, paired evaluations, documentation examples and English and Chinese layout checks.

[Contributing](CONTRIBUTING.md) · [MIT license](LICENSE) · [Report an issue](https://github.com/YfengJ/toolfold/issues/new/choose)
