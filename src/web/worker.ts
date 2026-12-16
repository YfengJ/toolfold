import { inspect, run, testTool, verify } from '../core/engine.ts'
import { one } from '../core/batch.ts'
import { problem, type Tool } from '../core/contract.ts'
import type { Job } from './bridge.ts'
let current: Tool | undefined
self.onmessage = async (event: MessageEvent<Job>) => {
  try {
    const job = event.data
    if (!current || current.source !== job.source) current = await inspect(job.source)
    const t = current
    switch (job.action) {
      case 'inspect':
        return self.postMessage({ value: t })
      case 'test':
        return self.postMessage({ value: await testTool(t) })
      case 'verify':
        return self.postMessage({ value: await verify(t) })
      case 'run':
        return self.postMessage({ value: await run(t, job.values) })
      case 'file':
        return self.postMessage({ value: await one(t, job.params, job.index, job.item, job.lang) })
    }
  } catch (e) {
    self.postMessage({ error: problem(e) })
  }
}
