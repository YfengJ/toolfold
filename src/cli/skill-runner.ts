import { commands, onError, parseFlags } from './commands.ts'
import { inspect } from '../core/engine.ts'
import { hash, limits, need, readUtf8 } from '../core/contract.ts'

declare const __SKILL_HASH__: string

async function main() {
  const [, runner, command, ...args] = process.argv
  if (!command || ['help', '-h', '--help'].includes(command)) {
    console.log(`ToolFold · local skill
  node run.mjs inspect
  node run.mjs test [--json]
  node run.mjs run [--example | --input FILE | --args JSON] [--file key=PATH] [--set key=value] [--out FILE]
  node run.mjs batch FILE... --out NEW_DIRECTORY [--file key=PATH] [--set key=value]`)
    return
  }
  need(['inspect', 'test', 'run', 'batch'].includes(command), 'Use inspect, test, run or batch.')
  const parsed = parseFlags(command, ['skill', ...args])
  const { dirname, resolve } = await import('node:path')
  const { read, execute } = await commands()
  const source = readUtf8(read(resolve(dirname(runner), '../assets/tool.tool.js'), limits.source))
  need(
    hash(source) === __SKILL_HASH__,
    'Tool source checksum mismatch. Review and regenerate the skill.',
  )
  await execute(await inspect(source), command, parsed)
}
export function startSkill() {
  void main().catch(onError)
}
