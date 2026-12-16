import { gunzipSync } from 'node:zlib'
import { examples, version } from '../catalog.ts'
import { inspect, verify } from '../core/engine.ts'
import { limits, need, own, readUtf8, type Lang } from '../core/contract.ts'
import { readArtifact, matchTool, page, type Assets, type Artifact } from '../core/package.ts'
import { skillZip } from '../core/skill.ts'
import { prompt, starter } from '../core/author.ts'
import { commands, parseFlags, print, onError } from './commands.ts'
declare const __ASSETS__: string
const assets = (): Assets => JSON.parse(gunzipSync(Buffer.from(__ASSETS__, 'base64')).toString('utf8'))
const usage = `ToolFold ${version}     github.com/YfengJ/toolfold
Use one tool as an offline app, a CLI or a local MCP tool.

  toolfold list [TOOLBOX.html]
  toolfold box TOOL [TOOL...] [--out toolbox.html] [--lang zh]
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

TOOL is a built-in ID, a .tool.js file, an app, or toolbox.html#tool-id.
Use mcp toolbox.html to serve the whole selection.
For run, pipe UTF-8 data to the first field or pass --input FILE.
--args accepts a JSON object or @file.json. Repeat --set or --file for
different inputs. --file reads a UTF-8 file as the value of one field.
--json emits {"result":...}. Output files are never overwritten.
run and batch treat files as data. Review any app before opening it.

  toolfold run json-types --example
  toolfold build json-types --out convert.html
  echo '{"id":1}' | toolfold run convert.html --set root=Item
  toolfold batch locale-audit fr.json es.json --file original=en.json --out reports
  toolfold box convert.html locale-audit --out toolbox.html
  toolfold run toolbox.html#json-types --example
  toolfold mcp toolbox.html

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
  function load(name: string): Artifact {
    if (own(examples, name)) return examples[name]
    const ref = /^([\s\S]+\.html)#([a-z][a-z0-9_-]{0,47})$/.exec(name)
    const data = readArtifact(readUtf8(read(ref?.[1] ?? name, limits.html)))
    if (!ref) return data
    need(Array.isArray(data), 'Select an ID only on a toolbox HTML file.')
    const item = data.find(({ id }) => id === ref[2])
    need(item, 'Unknown tool ' + ref[2] + '. Available IDs: ' + data.map((t) => t.id).join(', '))
    return [item]
  }
  function selected(name: string) {
    const data = load(name)
    if (typeof data === 'string') return { source: data, id: undefined }
    need(
      data.length === 1,
      'Choose a tool with ' +
        name +
        '#' +
        data[0].id +
        '. Available IDs: ' +
        data.map((t) => t.id).join(', '),
    )
    return data[0]
  }
  async function resolveTools(names: string[], max: number) {
    need(names.length <= max, 'Use up to ' + max + ' tools.')
    const tools = []
    for (const name of names) {
      const data = load(name)
      if (typeof data === 'string') {
        need(tools.length < max, 'Use up to ' + max + ' tools.')
        tools.push(await inspect(data))
      } else {
        need(tools.length + data.length <= max, 'Use up to ' + max + ' tools.')
        for (const { id, source } of data) tools.push(matchTool(id, await inspect(source)))
      }
    }
    need(new Set(tools.map((t) => t.spec.id)).size === tools.length, 'Provide distinct tool IDs.')
    return tools
  }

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
    case 'list': {
      if (!path) console.log(Object.keys(examples).sort().join('\n'))
      else {
        const box = load(path)
        need(Array.isArray(box), 'Provide a toolbox HTML file or omit the path to list built-ins.')
        console.log(box.map(({ id }) => id).join('\n'))
      }
      return
    }
    case 'prompt':
      console.log(prompt(position.join(' '), lang))
      return
    case 'init':
      output(starter)
      return
    case 'source':
      output(selected(path).source)
      return
    case 'studio': {
      const out = opt.out || 'toolfold.html'
      save(out, page(assets(), undefined, lang))
      print({ file: out })
      return
    }
    case 'box': {
      const tools = await resolveTools(position, limits.toolbox)
      for (const t of tools) await verify(t)
      const out = opt.out ?? 'toolbox.html'
      const html = page(assets(), tools, lang)
      save(out, html)
      print({
        file: out,
        bytes: Buffer.byteLength(html),
        tools: tools.map((t) => ({ id: t.spec.id, sourceSha256: t.hash, tests: t.spec.tests.length })),
      })
      return
    }
    case 'mcp': {
      const { serve } = await import('./server.ts')
      serve(await resolveTools(position, 40), version)
      return
    }
  }
  const { source, id } = selected(path)
  const tool = await inspect(source)
  if (id) matchTool(id, tool)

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
