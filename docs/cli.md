# Run the same file from a terminal

[中文指南](../README.zh-CN.md) · [Studio](https://yfengj.github.io/toolfold/) · [Author a tool](authoring.md) · [Trust and data](../SECURITY.md)

## Start with two files

Save [toolfold.mjs](https://github.com/YfengJ/toolfold/releases/latest/download/toolfold.mjs) and an exported HTML app in one folder. Use Node.js 22.13 or later. The runner bundles its dependencies. After download, local commands need no network connection.

```sh
node toolfold.mjs list
node toolfold.mjs build json-types --out convert.html
node toolfold.mjs inspect convert.html
node toolfold.mjs test convert.html
node toolfold.mjs run convert.html --example
```

`TOOL` can be a built-in ID, a UTF-8 `.tool.js` file, or a single-tool HTML file. A built-in ID wins over a path with the same spelling. Use `./` to refer to a local file. The full studio is a workspace. Use **Export tool** to get an individual tool. Keep outputs in new files or directories. `--out` and `-o` refuse to overwrite.

The runner reads a versioned data record inside the HTML and checks its source checksum. It does not execute the page. Use the `source` command to read a tool before running it. Only open or install files you trust.

## Project toolboxes

Build a portable set of up to 20 tools with distinct IDs. Each source can use up to 128 KiB. The combined JSON manifest of IDs and sources can use up to 2 MiB. The builder verifies each example and all bundled tests before writing a file. The toolbox shares one browser runtime.

```sh
node toolfold.mjs box json-types locale-audit eval-diff --out toolbox.html
node toolfold.mjs list toolbox.html
node toolfold.mjs source "toolbox.html#eval-diff" --out compare.tool.js
node toolfold.mjs test "toolbox.html#eval-diff"
node toolfold.mjs run "toolbox.html#eval-diff" --example
node toolfold.mjs skill "toolbox.html#locale-audit" --out audit.zip
```

The suffix `#id` on a path ending in `.html` selects a single tool. Use the whole quoted path for names with spaces. Rename a file whose literal name ends with `.html#id` before using this syntax. A multi-tool file needs an ID for single-tool commands. `list` and `source` read the manifest without running its JavaScript. The execution commands check the selected source ID against the manifest.

Open the file in a trusted browser. Choose **CLI & MCP** to copy commands. The examples use `toolbox.html` as the filename. The generated client command initially shares just the active tool. **Expose every tool in this toolbox** switches the command to the whole saved selection.

```sh
# Expose only the selected tool
node toolfold.mjs mcp "toolbox.html#eval-diff"

# Or expose all three tools
node toolfold.mjs mcp toolbox.html
```

Each command starts a stdio server that waits for a client. Use these as server commands in your MCP client. To make a new toolbox, combine a previous one with additional tools via `box` or open the files in the studio and choose **Save a toolbox**. If two versions share an ID, pick one. Browser changes stay in memory until you download a fresh copy. Close and restart any clients after switching the file they use.

## Choose the right input

The first declared field receives a file or a pipe. JSON, numeric and boolean inputs are parsed as JSON. Text fields preserve whitespace including a final newline. A UTF-8 BOM is stripped from files. IDs and values with leading zeroes should be strings.

```sh
printf '%s' '[{"id":1},{"id":2,"note":null}]' | node toolfold.mjs run convert.html --set root=Rows
node toolfold.mjs run convert.html --input responses.json --set readonly=true --out types.ts
node toolfold.mjs run locale-audit --input ja.json --file original=en.json
node toolfold.mjs run json-types --args '{"data":{"id":5},"root":"Item"}' --json
node toolfold.mjs run json-types --args '@inputs.json'
git log -20 --oneline | node toolfold.mjs run release-notes --set language=中文
```

Pick one of stdin, `--input`, `--args` or `--example`. Use repeated `--set key=value` for individual options and `--file key=PATH` for file-backed fields. They override the example or the argument object. Each override key can appear only once. If the input comes from a file or stdin, its field cannot also be overridden. Quote the whole argument if a path or value contains spaces. To avoid shell quoting problems or storing data in shell history, pass a file.

For the last JSON command, `inputs.json` could contain the following object.

```json
{
  "data": [{ "id": 5 }, { "id": 8, "active": true }],
  "root": "Items",
  "readonly": true
}
```

Raw output is the returned text or indented JSON. `run --json` emits a `{"result": ...}` object. Redirect or use `--out` to save the output. Normal command errors go to stderr. A directory report or a test report can accompany a nonzero exit status.

## Apply the same tool to many files

```sh
node toolfold.mjs batch locale-audit fr.json es.json ja.json --file original=en.json --out reports
node toolfold.mjs batch eval-diff trial-a.jsonl trial-b.jsonl --file baseline=previous.jsonl --out comparisons
```

For the evaluation example, each nonblank line in a file is one JSON object, such as `{"id":"format","pass":true,"ms":520,"tokens":73}`. You can also use an array of these objects. Include the same IDs in your baseline for a paired comparison.

Each file replaces only the first field. Other fields remain fixed. The output directory must be new. Output names have a numeric prefix so equal basenames survive. Open `toolfold-report.json` for file names, sizes, failed entries and the tool source hash. The report can contain file names and errors, so review it before sharing.

A malformed input can fail independently. A missing file, invalid common option, excessive selection or existing output directory can stop preparation. To pass positional file names beginning with a dash, put all options first and then `--`. On Windows PowerShell, expand file globs with `Get-ChildItem` or pass explicit paths.

| Exit status | Meaning |
| --- | --- |
| 0 | Requested operation completed. A tool can report findings in a successful result. |
| 1 | Invalid usage, input, file, example, runtime or package error. |
| 2 | A test command found a failure, an assertion blocked a build or a skill export, or a batch contains failed items. |

## Author and share

```sh
node toolfold.mjs init --out count.tool.js
node toolfold.mjs prompt "Group event counts by date" --lang zh
node toolfold.mjs test count.tool.js --json
node toolfold.mjs build count.tool.js --out count.html --lang zh
node toolfold.mjs source count.html --out restored.tool.js
node toolfold.mjs skill count.html --out count.zip
node toolfold.mjs studio --out studio.html
node toolfold.mjs licenses
```

`prompt` prints instructions for an AI chat. It makes no API request. `inspect` reports the argument schema, example, test names, output and source hash. `test` runs each assertion and the example. `build` and `skill` repeat the checks. Tools with no assertions may export if the example runs. The studio identifies this case. Add meaningful tests before distribution.

## Give it to an agent

**A packaged skill** is useful for projects that already use agent skills. In the studio select **Export tool → Agent Skill**, or run `node toolfold.mjs skill count.html`. Review the ZIP. Extract the contained directory under `.agents/skills/` for [Codex](https://developers.openai.com/codex/skills/) or `.claude/skills/` for [Claude Code](https://code.claude.com/docs/en/skills). For the starter this creates `toolfold-word-count/SKILL.md` alongside `assets/tool.tool.js`, `scripts/run.mjs` and license notices. A new session can pick it up. The bundled runner handles only the packaged tool and verifies its source hash. It is independently runnable.

```sh
node .agents/skills/toolfold-word-count/scripts/run.mjs test
node .agents/skills/toolfold-word-count/scripts/run.mjs run --input notes.txt
```

Tool IDs are normalized to lowercase hyphenated skill names with a `toolfold-` prefix. Review names before unpacking. Different IDs such as `a_b` and `a-b` yield the same skill directory. Regenerate the ZIP when you edit the source.

**The [authoring skill](../skills/toolfold/SKILL.md)** teaches an agent how to build new tools. Download [toolfold-skill.zip](https://github.com/YfengJ/toolfold/releases/latest/download/toolfold-skill.zip) to include the full runner. This is a separate download from an individual tool's skill.

## Connect using MCP

The [Model Context Protocol](https://modelcontextprotocol.io/specification/latest) server communicates over stdio. The client starts the process. It opens no listening port. Specify up to 40 distinct tool IDs and restart after changing the source. These examples register local files in your chosen client. The **CLI & MCP** view generates commands for the current app.

```sh
# Codex
codex mcp add toolfold -- node "$PWD/toolfold.mjs" mcp "$PWD/convert.html" locale-audit

# Claude Code
claude mcp add --transport stdio toolfold -- node "$PWD/toolfold.mjs" mcp "$PWD/convert.html" locale-audit
```

PowerShell can resolve absolute paths directly.

```powershell
codex mcp add toolfold -- node (Resolve-Path .\toolfold.mjs).Path mcp (Resolve-Path .\convert.html).Path
```

For clients that use a JSON configuration, replace the two absolute paths. If the client cannot find Node, use an absolute path for the executable too.

```json
{
  "mcpServers": {
    "toolfold": {
      "command": "node",
      "args": ["/absolute/path/toolfold.mjs", "mcp", "/absolute/path/convert.html"]
    }
  }
}
```

See [Codex MCP setup](https://developers.openai.com/codex/mcp/) and [Claude Code MCP setup](https://code.claude.com/docs/en/mcp) for scope and removal. Check the client list with `codex mcp list` or `claude mcp list`. A call takes the tool's argument object and returns text plus `structuredContent.result`. A client may pass arguments, outputs and metadata to its model provider. Keep sensitive input local by running the CLI yourself.

## Reproducible local demo

From a checkout with dependencies installed, build the runner and run the translation example.

```sh
npm run build
npm run demo
npm run demo -- output/example-run
```

The final command keeps the generated fixtures in a new directory. The demo uses a synthetic catalog with 1,823 keys across 15 languages. It extracts 37 keys, edits one text, verifies every value after the merge, checks skill and CLI output equality and exercises a stale update. See [the walkthrough](translation.md).
