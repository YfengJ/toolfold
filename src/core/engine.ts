import variant from '@jitl/quickjs-singlefile-mjs-release-sync'
import { newQuickJSWASMModuleFromVariant, shouldInterruptAfterDeadline } from 'quickjs-emscripten-core'
import {
  argumentsFor,
  bytes,
  checkSpec,
  hash,
  jsonSize,
  limits,
  need,
  obj,
  parse,
  problem,
  same,
  ToolError,
  tree,
  type Json,
  type TestResult,
  type Tool,
} from './contract.ts'

let runtime: ReturnType<typeof newQuickJSWASMModuleFromVariant> | undefined
function quick() {
  return (runtime ??= newQuickJSWASMModuleFromVariant(variant))
}

// Both sides exchange serialized data. No callbacks, I/O APIs, dynamic module
// loader, or references to host objects are registered with the guest.
function program(source: string, raw?: string) {
  const invocation =
    raw === undefined
      ? 'const {run,...meta}=definition; return report(meta);'
      : `const result=definition.run(read(${JSON.stringify(raw)}));return report(result);`
  return `(function(){
"use strict";
const read=JSON.parse,write=JSON.stringify,isFiniteNumber=Number.isFinite;
let definition;
function register(tool) {
  if (definition) throw new Error("Declare exactly one tool.");
  definition = tool;
}
function report(value) {
  if (value && typeof value.then==="function") throw new Error("Return a synchronous value, not a promise.");
  return write({value}, (key,v) => {
    if (typeof v==="number" && !isFiniteNumber(v)) throw new Error("Return finite numbers.");
    if (v===undefined || typeof v==="function" || typeof v==="symbol" || typeof v==="bigint")
      throw new Error("Return JSON-compatible values.");
    return v;
  });
}
try {
  (function(tool){
${source}
  })(register);
  if(!definition || typeof definition.run!=="function") throw new Error("Declare tool({ ..., run(input) { ... } }).");
  ${invocation}
} catch (e) { return write({error:String(e && e.message || e).slice(0,1000)}); }
})()`
}

async function evaluate(source: string, raw?: string): Promise<Json> {
  const module = await quick()
  const vm = module.newContext()
  const timeout = Date.now() + limits.time
  try {
    vm.runtime.setMemoryLimit(limits.heap)
    vm.runtime.setMaxStackSize(512 * 1024)
    vm.runtime.setInterruptHandler(shouldInterruptAfterDeadline(timeout))
    const result = vm.evalCode(program(source, raw), 'tool.js', { type: 'global' })
    if (result.error) {
      const msg = result.error.consume((err) => {
        if (Date.now() >= timeout) return 'interrupted'
        try {
          // Only primitive error text is copied out of the interpreter.
          return vm
            .getProp(err, 'message')
            .consume((h) => (vm.typeof(h) === 'string' ? vm.getString(h) : 'Script failed.'))
        } catch {
          return 'Script failed.'
        }
      })
      if (msg === 'interrupted' || Date.now() >= timeout)
        throw new ToolError(
          'TIMEOUT',
          'Tool stopped after ' + limits.time + ' ms.',
          '运行超时，已在 ' + limits.time + ' 毫秒后停止。',
        )
      throw new ToolError('SCRIPT', String(msg).slice(0, 1000))
    }
    const text = result.value.consume((h) => {
      need(
        vm.typeof(h) === 'string',
        'Tool did not return serialized data.',
        '工具没有返回可读取的结果。',
        'SCRIPT',
      )
      return vm.getString(h)
    })
    need(
      bytes(text) <= limits.output + 16,
      'The result is larger than 3 MiB.',
      '输出超过 3 MiB。',
      'LIMIT',
    )
    const envelope = parse(text, 'tool')
    need(obj(envelope), 'Invalid tool response.')
    if (typeof envelope.error === 'string') throw new ToolError('SCRIPT', envelope.error)
    need('value' in envelope, 'Tool did not return a result.')
    tree(envelope.value)
    return envelope.value
  } finally {
    vm.dispose()
  }
}

export async function inspect(source: string): Promise<Tool> {
  need(
    typeof source === 'string' && !!source.trim() && bytes(source) <= limits.source,
    'Provide one tool up to 128 KiB.',
    '请提供一个不超过 128 KiB 的工具。',
  )
  const spec = checkSpec(await evaluate(source))
  return { source, hash: hash(source), spec }
}
export async function run(tool: Tool, input: unknown): Promise<Json> {
  const args = argumentsFor(tool.spec, input)
  const value = await evaluate(tool.source, jsonSize(args, limits.input))
  need(
    tool.spec.output.type === 'json' || typeof value === 'string',
    'Expected a text result.',
    '此工具应返回文本。',
    'OUTPUT',
  )
  return value
}
export async function testTool(tool: Tool) {
  const results: TestResult[] = []
  const deadline = Date.now() + 10000
  for (const test of tool.spec.tests) {
    if (Date.now() > deadline) {
      results.push({ name: test.name, pass: false, message: 'Test time budget exhausted.' })
      continue
    }
    try {
      const actual = await run(tool, test.input)
      const pass = test.expect !== undefined && same(actual, test.expect)
      results.push(
        pass
          ? { name: test.name, pass }
          : {
              name: test.name,
              pass,
              message:
                test.throws !== undefined ? 'Expected an error.' : 'Result differs from expected value.',
              actual: JSON.stringify(actual).slice(0, 800),
            },
      )
    } catch (e) {
      const p = problem(e)
      const pass =
        (p.code === 'SCRIPT' || p.code === 'BAD_INPUT') && !!test.throws && p.en.includes(test.throws)
      results.push({ name: test.name, pass, ...(pass ? {} : { message: p.en }) })
    }
  }
  return results
}
export async function verify(tool: Tool) {
  const results = await testTool(tool)
  const broken = results.filter((t) => !t.pass)
  need(
    !broken.length,
    'Failed tests: ' + broken.map((t) => t.name).join(', '),
    '未通过测试：' + broken.map((t) => t.name).join('、'),
    'TEST_FAILED',
  )
  const example = await run(tool, tool.spec.example)
  return { results, example }
}
