import { gunzipSync } from 'node:zlib'
import { examples, version } from '../catalog.ts'
import { inspect, verify } from '../core/engine.ts'
import { limits, need, own, readUtf8, type Lang } from '../core/contract.ts'
import { readSource, page, type Assets } from '../core/package.ts'
import { skillZip } from '../core/skill.ts'
import { prompt, starter } from '../core/author.ts'
import { commands, parseFlags, print, onError } from './commands.ts'
declare const __ASSETS__: string
const assets = (): Assets => JSON.parse(gunzipSync(Buffer.from(__ASSETS__, 'base64')).toString('utf8'))
const usage = `ToolFold ${version}     github.com/YfengJ/toolfold
Use one tool as an offline app, a CLI or a local MCP tool.

  toolfold list
  toolfold licenses
  toolfold init [--out tool.js]
  toolfold prompt "Describe a tool to an AI" [--lang zh]
  toolfold inspect TOOL
  toolfold test TOOL [--json]
  toolfold build TOOL [--out app.html] [--lang zh]
  toolfold skill TOOL [--out skill.zip] [--lang zh]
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

  const { read, save, execute } = await commands()
  const sourceOf = (path: string) =>
    own(examples, path) ? examples[path] : readSource(readUtf8(read(path, limits.html)))

  const parsed = parseFlags(command, rest)
  const { opt, position } = parsed
  const lang = (opt.lang ?? 'en') as Lang
  const path = position[0]
  const output = (data: string) => {
    if (opt.out) save(opt.out, data)
    else process.stdout.write(data)
  }
  switch (command) {
    case 'licenses':
      output(assets().notices)
      return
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
  if (command === 'skill') {
    const { results } = await verify(tool)
    const archive = skillZip(tool, assets(), lang)
    const file = opt.out ?? archive.name + '.zip'
    save(file, archive.bytes)
    print({
      file,
      name: archive.name,
      bytes: archive.bytes.length,
      sourceSha256: tool.hash,
      tests: results.length,
    })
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

  await execute(tool, command, parsed)
}
main(process.argv.slice(2)).catch(onError)
