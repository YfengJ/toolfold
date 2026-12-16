import {
  ToolError,
  type Json,
  type Lang,
  type TestResult,
  type Tool,
  type Values,
} from '../core/contract.ts'
import type { BatchItem, Entry } from '../core/batch.ts'
export type Job = { source: string } & (
  | { action: 'inspect' | 'verify' | 'test' }
  | { action: 'run'; values: Values }
  | { action: 'file'; item: BatchItem; index: number; params: Values; lang: Lang }
)
type ResultMap = {
  inspect: Tool
  verify: { results: TestResult[]; example: Json }
  test: TestResult[]
  run: Json
  file: Entry
}
let worker: Worker | undefined,
  url = '',
  active: ((e: Error) => void) | undefined
export function stop() {
  worker?.terminate()
  worker = undefined
  if (url) URL.revokeObjectURL(url)
  url = ''
  active?.(new ToolError('CANCELLED', 'Stopped.', '已停止。'))
  active = undefined
}
export function request<T extends Job>(job: T): Promise<ResultMap[T['action']]> {
  if (active) throw new ToolError('BUSY', 'Finish the current run first.', '请等待当前任务完成。')
  if (!worker) {
    url = URL.createObjectURL(
      new Blob([document.getElementById('tf-worker')!.textContent!], { type: 'text/javascript' }),
    )
    worker = new Worker(url)
  }
  const w = worker
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      active = undefined
      clearTimeout(timer)
      w.onmessage = w.onerror = w.onmessageerror = null
    }
    const fail = (e: Error) => {
      cleanup()
      reject(e)
    }
    const timeout = () => {
      fail(
        new ToolError(
          'TIMEOUT',
          'The tool took too long. Try a smaller input.',
          '任务超时，请尝试更小的输入。',
        ),
      )
      stop()
    }
    const timer = setTimeout(timeout, job.action === 'verify' || job.action === 'test' ? 16000 : 6000)
    active = fail
    w.onmessage = (e) => {
      cleanup()
      const { value, error } = e.data
      if (error) reject(new ToolError(error.code, error.en, error.zh))
      else resolve(value)
    }
    w.onerror = (e) => {
      e.preventDefault()
      fail(
        new ToolError(
          'WORKER',
          'The local runner could not start. Use a recent browser.',
          '本地运行环境未能启动，请使用新版浏览器。',
        ),
      )
      stop()
    }
    w.onmessageerror = timeout
    try {
      w.postMessage(job)
    } catch (e) {
      fail(e as Error)
      stop()
    }
  })
}
