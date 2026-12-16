import { readFileSync, writeFileSync, statSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { examples, version } from '../catalog.ts'
import { inspect, run, testTool, verify } from '../core/engine.ts'
import {
  limits,
  readUtf8,
  problem,
  convert,
  own,
  primary,
  validateValue,
  jsonSize,
  need,
  renderResult,
  parse,
  type Values,
  type Lang,
  ToolError,
} from '../core/contract.ts'
import { schemas } from '../core/schema.ts'
import { readSource, page, type Assets } from '../core/package.ts'
import { batchOptions, fileInput, one, planBatch, summary, type Entry } from '../core/batch.ts'
import { prompt, starter } from '../core/author.ts'

declare const __ASSETS__: string
const assets = (): Assets => JSON.parse(gunzipSync(Buffer.from(__ASSETS__, 'base64')).toString('utf8'))
const usage = `ToolFold ${version}     github.com/YfengJ/toolfold
Use one tool as an offline app, a CLI or a local MCP tool.

  toolfold list
  toolfold init [--out tool.js]
  toolfold prompt "Describe a tool to an AI" [--lang zh]
  toolfold inspect TOOL
  toolfold test TOOL [--json]
  toolfold build TOOL [--out app.html] [--lang zh]
  toolfold studio [--out studio.html] [--lang zh]
  toolfold source TOOL [--out tool.js]
  toolfold run TOOL [--example | --input FILE | --args JSON] [--set key=value] [--file key=PATH] [--json] [--out FILE]
  toolfold batch TOOL FILE... --out NEW_DIRECTORY [--set key=value] [--file key=PATH]
  toolfold mcp TOOL [TOOL...]

TOOL is a built-in ID, a .tool.js file, or exported ToolFold HTML.
For run, pipe UTF-8 data to the first field or pass --input FILE.
--args accepts a JSON object or @file.json. Repeat --set or --file for
different inputs. --file reads a UTF-8 file as the value of one field.
--json emits {"result":...}. Output files are never overwritten.
run and batch treat files as data. Review any app before opening it.

  toolfold run json-types --example
  toolfold build json-types --out convert.html
  echo '{"id":1}' | toolfold run convert.html --set root=Item
  toolfold batch locale-audit fr.json es.json --file original=en.json --out reports
  toolfold mcp convert.html

Source 128 KiB · inputs 2 MiB · result 3 MiB · batch 200 files / 48 MiB
`
const print = (v: unknown) => process.stdout.write(JSON.stringify(v, null, 2) + '\n')
const flags: Record<string, string[]> = {
  list: [],
  init: ['out'],
  prompt: ['lang'],
  inspect: [],
  source: ['out'],
  test: ['json'],
  build: ['lang', 'out'],
  studio: ['lang', 'out'],
  run: ['example', 'json', 'set', 'file', 'input', 'args', 'out'],
  batch: ['set', 'file', 'out'],
  mcp: [],
}
function parseFlags(command: string, args: string[]) {
  const position: string[] = [],
    settings: [string, string][] = []
  const opt: Record<string, string> = Object.create(null)
  need(own(flags, command), 'Unknown command. See --help.')
  let end = false
  for (let i = 0; i < args.length; i++) {
    const token = args[i]
    if (!end && token === '--') {
      end = true
      continue
    }
    if (end || !token.startsWith('-')) {
      position.push(token)
      continue
    }
    const key = token === '-o' ? 'out' : token.startsWith('--') ? token.slice(2) : ''
    need(flags[command].includes(key), command + ' does not accept ' + token + '. See --help.')
    if (['json', 'example'].includes(key)) {
      opt[key] = '1'
      continue
    }
    const value = args[++i]
    need(value !== undefined && value.length > 0, 'Supply a value after ' + token + '.')
    if (key === 'set' || key === 'file') settings.push([key, value])
    else {
      need(!own(opt, key), 'Repeated option --' + key)
      opt[key] = value
    }
  }
  need(opt.lang === undefined || ['en', 'zh'].includes(opt.lang), 'Use --lang en or --lang zh.')
  if (['list', 'init', 'studio'].includes(command))
    need(!position.length, 'Unexpected argument after ' + command + '.')
  else if (command === 'batch') need(position.length > 1, 'Supply a tool and input files.')
  else if (command === 'mcp' || command === 'prompt')
    need(position.length, 'Missing argument after ' + command + '.')
  else need(position.length === 1, 'Supply exactly one tool. See --help.')
  return { opt, settings, position }
}
function save(file: string, contents: string) {
  writeFileSync(file, contents, { flag: 'wx', mode: 0o600 })
}
function size(path: string) {
  const info = statSync(path)
  need(info.isFile(), 'Expected a regular file: ' + path)
  return info.size
}
function read(path: string, max: number) {
  need(size(path) <= max, 'File exceeds size limit: ' + path)
  const data = readFileSync(path)
  need(data.length <= max, 'File exceeds size limit: ' + path)
  return data
}
async function stdin() {
  need(
    !process.stdin.isTTY,
    'Pipe data to the first field, or use --example, --input FILE or --args JSON.',
  )
  const parts: Buffer[] = []
  let total = 0
  for await (const part of process.stdin) {
    total += part.length
    need(total <= limits.input, 'Input exceeds 2 MiB.')
    parts.push(part)
  }
  return Buffer.concat(parts)
}
const sourceOf = (path: string) =>
  own(examples, path) ? examples[path] : readSource(readUtf8(read(path, limits.html)))
async function main(args: string[]) {
  const [command, ...rest] = args
  if (!command || ['help', '-h', '--help'].includes(command)) {
    process.stdout.write(usage)
    return
  }
  if (['-v', '--version'].includes(command)) {
    console.log(version)
    return
  }
  const { opt, position, settings } = parseFlags(command, rest)
  const lang = (opt.lang ?? 'en') as Lang
  const path = position[0]
  const output = (data: string) => {
    if (opt.out) save(opt.out, data)
    else process.stdout.write(data)
  }
  switch (command) {
    case 'list':
      console.log(Object.keys(examples).sort().join('\n'))
      return
    case 'prompt':
      console.log(prompt(position.join(' '), lang))
      return
    case 'init':
      output(starter)
      return
    case 'source':
      output(sourceOf(path))
      return
    case 'studio': {
      const out = opt.out || 'toolfold.html'
      save(out, page(assets(), undefined, lang))
      print({ file: out })
      return
    }
    case 'mcp': {
      need(position.length <= 40, 'Use up to 40 tools in one server.')
      const { serve } = await import('./server.ts')
      const tools = []
      for (const p of position) tools.push(await inspect(sourceOf(p)))
      serve(tools, version)
      return
    }
  }
  const tool = await inspect(sourceOf(path))
  const { spec } = tool
  if (command === 'inspect') {
    print({
      id: spec.id,
      title: spec.title,
      description: spec.description,
      sourceSha256: tool.hash,
      ...schemas(spec),
      output: spec.output,
      example: spec.example,
      tests: spec.tests.map((t) => t.name),
    })
    return
  }
  if (command === 'test') {
    const tests = await testTool(tool)
    let failure = ''
    try {
      await run(tool, spec.example)
    } catch (e) {
      failure = problem(e).en
    }
    if (opt.json) print({ tests, exampleError: failure || null })
    else {
      for (const t of tests) console.log(t.pass ? 'PASS' : 'FAIL', t.name, t.message ?? '')
      console.log(failure ? 'FAIL' : 'PASS', 'example', failure)
      if (!tests.length) console.log('No assertions are defined in this tool.')
    }
    if (failure || tests.some((t) => !t.pass)) process.exitCode = 2
    return
  }
  if (command === 'build') {
    const { results } = await verify(tool)
    const file = opt.out ?? spec.id + '.html'
    const html = page(assets(), tool, lang)
    save(file, html)
    print({ file, bytes: Buffer.byteLength(html), sourceSha256: tool.hash, tests: results.length })
    return
  }
  const params: Values = Object.create(null)
  for (const [flag, s] of settings) {
    const i = s.indexOf('='),
      key = s.slice(0, i)
    need(
      i > 0 && own(spec.inputs, key),
      'Expected --' +
        flag +
        ' ' +
        (flag === 'file' ? 'input=PATH' : 'input=value') +
        '. Valid fields: ' +
        Object.keys(spec.inputs).join(', '),
    )
    need(!own(params, key), 'Repeated input ' + key + '.')
    const value = s.slice(i + 1)
    const raw = flag === 'file' ? readUtf8(read(value, limits.input)) : value
    params[key] = convert(spec.inputs[key], raw, key)
    validateValue(key, spec.inputs[key], params[key])
  }
  if (command === 'batch') {
    const paths = position.slice(1)
    const common = batchOptions(spec, params)
    need(opt.out, 'Use --out NEW_DIRECTORY for batch output.')
    planBatch(paths.map(size))
    mkdirSync(opt.out, { mode: 0o700 })
    const entries: Entry[] = []
    let total = 0
    for (let i = 0; i < paths.length; i++) {
      const name = paths[i].split(/[\\/]/).at(-1)!
      let result: Entry
      try {
        result = await one(tool, common, i, { name, bytes: read(paths[i], limits.input) })
        if (!result.error) {
          need(total + result.size <= limits.total, 'Batch result limit reached (48 MiB).')
          save(join(opt.out, result.file), result.result)
          total += result.size
        }
      } catch (e) {
        result = { name, file: '', result: '', size: 0, error: problem(e).en }
      }
      entries.push({ ...result, result: '' })
    }
    const manifest = summary(entries, tool.hash)
    save(join(opt.out, 'toolfold-report.json'), JSON.stringify(manifest, null, 2) + '\n')
    print({ directory: opt.out, success: manifest.success, failed: manifest.failed })
    if (manifest.failed) process.exitCode = 2
    return
  }
  need(
    [opt.example, opt.input, opt.args].filter(Boolean).length <= 1,
    'Choose one of --example, --input, --args or stdin.',
  )
  let input: unknown
  if (opt.example) input = { ...spec.example, ...params }
  else if (opt.args) {
    const obj = parse(
      opt.args.startsWith('@') ? readUtf8(read(opt.args.slice(1), limits.input)) : opt.args,
      '--args',
    )
    need(obj && typeof obj === 'object' && !Array.isArray(obj), '--args expects a JSON object.')
    input = { ...obj, ...params }
  } else {
    need(!own(params, primary(spec)), 'Use --args to set every field or pipe data to the first field.')
    input = fileInput(spec, opt.input ? read(opt.input, limits.input) : await stdin(), params)
  }
  const result = await run(tool, input)
  output(opt.json ? jsonSize({ result }, limits.output + 20) + '\n' : renderResult(spec, result))
}
main(process.argv.slice(2)).catch((error) => {
  const p = problem(error)
  if (error?.code === 'EEXIST') p.en = 'Output path already exists. Choose a new name: ' + error.path
  console.error('ToolFold [' + p.code + '] ' + p.en)
  process.exitCode = error instanceof ToolError && error.code === 'TEST_FAILED' ? 2 : 1
})
