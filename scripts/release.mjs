import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, copyFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const dist = resolve('dist')
const temp = mkdtempSync(join(tmpdir(), 'toolfold-pack-'))
const { name, version, license, description, engines, repository } = JSON.parse(
  readFileSync('package.json', 'utf8'),
)
const packaged = name + '-' + version + '.tgz'
try {
  const pkg = {
    name,
    version,
    license,
    description,
    engines,
    repository,
    private: true,
    type: 'module',
    bin: { toolfold: 'toolfold.mjs' },
    files: ['toolfold.mjs', 'licenses.txt'],
  }
  writeFileSync(join(temp, 'package.json'), JSON.stringify(pkg, null, 2) + '\n')
  for (const name of ['toolfold.mjs', 'licenses.txt']) copyFileSync(join(dist, name), join(temp, name))
  copyFileSync('LICENSE', join(temp, 'LICENSE'))
  writeFileSync(
    join(temp, 'README.md'),
    '# ToolFold\n\n' +
      description +
      '\n\nRun `toolfold --help`. See [usage and source](https://github.com/YfengJ/toolfold).\n',
  )
  const args = ['pack', '--ignore-scripts', '--silent', '--pack-destination', dist]
  const npm = process.env.npm_execpath
  execFileSync(npm ? process.execPath : 'npm', npm ? [npm, ...args] : args, {
    cwd: temp,
    stdio: 'inherit',
  })
} finally {
  rmSync(temp, { recursive: true, force: true })
}
const files = readdirSync(dist)
  .filter((name) => name === packaged || /\.(html|svg|mjs|txt|zip|png)$/.test(name))
  .sort()
if (!files.includes(packaged)) throw new Error('Missing runner archive.')
const sums = files.map(
  (name) =>
    createHash('sha256')
      .update(readFileSync(join(dist, name)))
      .digest('hex') +
    '  ' +
    name,
)
writeFileSync(join(dist, 'SHA256SUMS'), sums.join('\n') + '\n')
console.log(files.length, 'release files and SHA256SUMS')
