import { examples } from '../catalog.ts'
import { unpack } from '../core/package.ts'
import { request } from './bridge.ts'
const data = document.querySelector('#toolfold-data')!
const source = unpack(data.textContent!, data.getAttribute('data-sha256')!) || examples['json-types']
const view = document.getElementById('root')!
async function boot() {
  const tool = await request({ action: 'inspect', source })
  const { example, results } = await request({ action: 'verify', source })
  const p = document.createElement('pre')
  p.textContent = String(example)
  view.append(p)
  view.dataset.result = String(results.length)
  view.dataset.hash = tool.hash
}
boot().catch((e) => {
  view.textContent = e.message
  console.error(e.message)
})
