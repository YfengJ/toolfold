import { build } from 'esbuild'
import { readFileSync, writeFileSync, readdirSync, mkdirSync, chmodSync, existsSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { zipSync } from 'fflate'
import { page } from '../src/core/package.ts'
import { inspect, verify } from '../src/core/engine.ts'
const read = (file) => readFileSync(file, 'utf8').replace(/\r\n?/g, '\n')
const pkg = JSON.parse(read('package.json'))
const version = pkg.version
mkdirSync('dist', { recursive: true })
const out = (name, data) => writeFileSync('dist/' + name, data)
const bundle = async (entry, options = {}) => {
  const { outputFiles } = await build({
    entryPoints: [entry],
    bundle: true,
    minify: true,
    format: 'esm',
    target: ['es2022'],
    platform: 'browser',
    external: ['module'],
    legalComments: 'none',
    write: false,
    charset: 'utf8',
    ...options,
  })
  return outputFiles[0].text
}
const examples = Object.fromEntries(
  readdirSync('examples')
    .sort()
    .filter((p) => p.endsWith('.tool.js'))
    .map((file) => [file.slice(0, -8), read('examples/' + file)]),
)
const base = { __VERSION__: JSON.stringify(version), __EXAMPLES__: JSON.stringify(examples) }
const worker = await bundle('src/web/worker.ts', {
  format: 'iife',
  external: ['node:*', 'module'],
  banner: { js: "const __tfScript=typeof self==='undefined'?process.argv[1]:self.location.href;" },
  define: { 'import.meta.url': '__tfScript' },
})
const runtime = await bundle('src/web/main.tsx', {
  define: base,
})
const css = await bundle('src/web/style.css', { loader: { '.woff': 'dataurl', '.woff2': 'dataurl' } })
const logo = readFileSync('src/web/logo.svg').toString('base64')
let notices = read('LICENSE')
for (const name of [
  ...Object.keys(pkg.dependencies),
  '@jitl/quickjs-ffi-types',
  '@modelcontextprotocol/core',
  '@opentelemetry/api',
  'zod',
].sort()) {
  const root = 'node_modules/' + name + '/'
  notices +=
    '\n\n' + name + ' ' + JSON.parse(read(root + 'package.json')).version + '\n' + read(root + 'LICENSE')
}
const assets = { worker, runtime, css, logo, notices }
out('licenses.txt', notices)
out('index.html', page(assets))
out('toolfold.html', page(assets))
out('logo.svg', read('src/web/logo.svg'))
const compressed = gzipSync(JSON.stringify(assets), { level: 9 })
// RFC 1952 OS = unknown. zlib otherwise records the builder's platform in byte 9,
// which changes the CLI and both downstream archives on macOS and Linux.
compressed[9] = 255
const packed = compressed.toString('base64')
const cli = await bundle('src/cli/entry.ts', {
  platform: 'node',
  target: 'node22',
  external: [],
  banner: {
    js: '#!/usr/bin/env node\nimport {createRequire as __tfRequire} from "node:module";const require=__tfRequire(import.meta.url);',
  },
  define: { ...base, __ASSETS__: JSON.stringify(packed) },
})
out('toolfold.mjs', cli)
chmodSync('dist/toolfold.mjs', 0o755)
out(
  'toolfold-skill.zip',
  zipSync(
    {
      'toolfold/SKILL.md': Buffer.from(read('skills/toolfold/SKILL.md')),
      'toolfold/scripts/toolfold.mjs': Buffer.from(cli),
      'toolfold/LICENSES.txt': Buffer.from(notices),
    },
    { level: 6, mtime: new Date(2000, 0, 1) },
  ),
)
if (existsSync('docs/social.png')) out('social.png', readFileSync('docs/social.png'))
const built = new Map()
for (const [id, source] of Object.entries(examples)) {
  const tool = await inspect(source)
  if (tool.spec.id !== id) throw Error('Rename the tool file ' + id)
  const { results } = await verify(tool)
  out(id + '.html', page(assets, tool))
  built.set(id, tool)
  console.log(id, results.length, 'checks')
}
const selection = [
  'eval-diff',
  'jsonl-query',
  'json-types',
  'locale-slice',
  'locale-audit',
  'release-notes',
]
out(
  'toolbox.html',
  page(
    assets,
    selection.map((id) => built.get(id)),
  ),
)
console.log(
  'Browser',
  Math.ceil(Buffer.byteLength(page(assets)) / 1024),
  'KiB. CLI',
  Math.ceil(Buffer.byteLength(cli) / 1024),
  'KiB.',
)
