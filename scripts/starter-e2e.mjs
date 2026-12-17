import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium, firefox, webkit } from 'playwright'
import { activate, unpack } from './fixtures.mjs'

const root = mkdtempSync(join(tmpdir(), 'ToolFold examples '))
const dir = join(root, 'ToolFold')
const sample = (name) => JSON.parse(readFileSync(join(dir, 'samples', name + '.json'), 'utf8'))
try {
  unpack(readFileSync('dist/start/toolfold-starter.zip'), root)
  for (const [name, engine] of Object.entries({ chromium, firefox, webkit })) {
    if (process.env.ENGINE && process.env.ENGINE !== name) continue
    const browser = await engine.launch()
    try {
      for (const zh of [false, true]) {
        const t = (en, cn) => (zh ? cn : en)
        const errors = []
        const context = await browser.newContext({
          offline: true,
          acceptDownloads: true,
          locale: t('zh-CN', 'en-US'), // The explicit language must beat the browser preference.
          viewport: zh ? { width: 390, height: 844 } : { width: 1280, height: 850 },
        })
        context.setDefaultTimeout(15000)
        context.on('request', (r) => {
          if (/^https?:/i.test(r.url())) errors.push('HTTP ' + r.url())
        })
        context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)))
        const guide = await context.newPage()
        const follow = (node) => activate(name, node)
        for (const path of [
          join('dist/start', t('index.html', 'zh.html')),
          join(dir, t('START.html', 'zh.html')),
        ]) {
          await guide.goto(pathToFileURL(path).href)
          for (const summary of await guide.locator('summary').all()) await follow(summary)
          assert.equal(await guide.locator('details[open]').count(), 3)
          const links = await guide.locator('a').evaluateAll((nodes) => nodes.map((a) => a.href))
          for (const link of links)
            if (link.startsWith('file:')) assert.ok(existsSync(fileURLToPath(link)), link)
          assert.equal(
            await guide.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            true,
          )
        }
        const open = async (selector) => {
          const [tab] = await Promise.all([
            context.waitForEvent('page'),
            follow(guide.locator(selector)),
          ])
          return tab
        }
        const app = await open('.go')
        const click = async (label) =>
          app.getByRole('button', { name: label, exact: true }).press('Space')
        await app.locator('.openReview').waitFor()
        const output = () => app.locator('.outPane pre').textContent()
        assert.deepEqual(JSON.parse(await output()), sample('review'))
        await click(t('Review rows · 37', '逐条校对 · 37'))
        await app.getByLabel(t('Search rows', '搜索条目')).fill('0012')
        const key = 'editor.label_0012'
        const edit = app.getByLabel(t('after', '修改后') + ' · ' + key, { exact: true })
        const catalog = sample('catalog')
        assert.equal(await edit.inputValue(), catalog[key]['zh-CN'])
        catalog[key]['zh-CN'] = sample('edited').entries[key].after
        await edit.fill(catalog[key]['zh-CN'])
        await click(t('Apply and run', '应用并运行'))
        await app.locator('dialog').waitFor({ state: 'detached' })
        await app.locator('.board[aria-busy="false"] .outFooter .ok').waitFor()
        const [d] = await Promise.all([
          app.waitForEvent('download'),
          click(t('Download result', '下载结果')),
        ])
        const dest = join(root, 'merged.json')
        await d.saveAs(dest)
        assert.deepEqual(JSON.parse(readFileSync(dest, 'utf8')), catalog)
        await app.close()
        await guide.bringToFront()
        const report = await open('.more')
        await report.locator('.comparePair').first().waitFor()
        assert.match(await report.locator('.reportLists .negative').first().textContent(), /format-json/)
        assert.match(await report.locator('.reportLists .positive').textContent(), /cite-sources/)
        assert.deepEqual(errors, [])
        await context.close()
        console.log(
          name,
          t('en', 'zh'),
          '· unpacked starter, 37 rows, full download, evaluation report, zero HTTP',
        )
      }
    } finally {
      await browser.close()
    }
  }
} finally {
  rmSync(root, { recursive: true, force: true })
}
