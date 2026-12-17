import { chromium, firefox, webkit } from 'playwright'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { unzipSync, strFromU8 } from 'fflate'
import { activate, data, expected, invoke, unpack } from './fixtures.mjs'

const file = (name, s) => ({ name, mimeType: 'application/json', buffer: Buffer.from(s) })
const open = (path) => pathToFileURL(path).href
const site = open('dist/index.html')
const engines = { chromium, firefox, webkit }
for (const [name, engine] of Object.entries(engines)) {
  if (process.env.ENGINE && process.env.ENGINE !== name) continue
  const browser = await engine.launch()
  const dir = mkdtempSync(join(tmpdir(), 'toolfold ' + name + ' '))
  const path = (s) => join(dir, s)
  const errors = []
  const page = await browser.newPage({ offline: true, locale: 'en-US', acceptDownloads: true })
  page.setDefaultTimeout(12000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/i.test(r.url())) errors.push('Unexpected HTTP request')
  })
  page.on('console', (m) => {
    if (m.type() === 'error' && /Content Security Policy|blocked.*script/i.test(m.text()))
      errors.push(m.text().slice(0, 150))
  })
  const el = (css) => page.locator(css)
  const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' })
  const field = (name) => page.getByLabel(name, { exact: true })
  const press = async (target) => {
    const b = typeof target === 'string' || target instanceof RegExp ? button(target) : target
    if (name === 'webkit') await b.press('Space')
    else await b.click()
  }
  const ready = () => el('.board[aria-busy="false"]').waitFor()
  const download = async (target, saved) => {
    const [d] = await Promise.all([page.waitForEvent('download'), press(target)])
    const f = path(saved ?? d.suggestedFilename())
    await d.saveAs(f)
    return f
  }
  const output = () => el('.outPane pre').textContent()
  const cli = (...args) => invoke(dir, args).stdout
  try {
    await page.goto(site + '#en')
    await el('.outPane pre').waitFor()
    assert.match(await output(), /export type Issues =/)
    await field('API response').fill(data)
    await page.goto(site + '#zh/eval-diff')
    await el('.reportContent').waitFor()
    await el('.toolHead h2').filter({ hasText: '比较两轮 AI 评测' }).waitFor()
    await page.goto(site + '#en/json-types')
    await field('API response').waitFor()
    assert.equal(await field('API response').inputValue(), data)
    await field('API response').fill('{')
    assert.ok(await button('Copy result').isDisabled())
    await press('Run tool')
    await el('.warning').waitFor()
    assert.match(await el('.warning').textContent(), /invalid JSON/)
    await field('API response').fill(data)
    await field('Type name').fill('IssueList')
    await field('Type name').press('Control+Enter')
    await el('.outFooter .ok').waitFor()
    assert.equal(await output(), expected)
    const out = await download('Download result')
    assert.equal(readFileSync(out, 'utf8'), expected)
    await press('Export tool')
    const app = await download('Download HTML')
    assert.equal(
      readFileSync(app).equals(readFileSync('dist/json-types.html')),
      true,
      'The export must exclude live inputs',
    )
    assert.equal(invoke(dir, ['run', app, '--set', 'root=IssueList'], { input: data }).stdout, expected)
    const savedStudio = await download('Save offline studio')
    assert.equal(readFileSync(savedStudio).equals(readFileSync('dist/index.html')), true)
    await page.goto(open(app))
    await el('.outPane pre').waitFor()
    assert.equal(await el('.toolHead h1').textContent(), 'JSON to TypeScript')
    assert.ok(!(await field('API response').inputValue()).includes('NOT-IN-APP'))
    await press('CLI & MCP')
    await press('Claude Code')
    assert.match(await el('.connectView').textContent(), /claude mcp add --transport stdio/)
    const windows = field('PowerShell')
    await activate(name, windows, 'Space')
    assert.ok(await windows.isChecked())
    assert.ok((await el('.connectView').textContent()).includes('(Resolve-Path .\\toolfold.mjs).Path'))
    await press('JSON')
    assert.equal(
      JSON.parse(await el('.command code').last().textContent()).mcpServers['json-types'].args[1],
      'mcp',
    )
    await press('Skill .zip')
    const archive = await download('Download skill')
    cli('skill', app, '--out', 'rebuilt.zip')
    assert.equal(
      readFileSync(archive).equals(readFileSync(path('rebuilt.zip'))),
      true,
      'The CLI and browser skill bundles differ',
    )
    unpack(readFileSync(archive), dir)
    const script = path('toolfold-json-types/scripts/run.mjs')
    assert.equal(
      invoke(dir, ['run', '--set', 'root=IssueList'], { input: data, program: script }).stdout,
      expected,
    )
    console.log(
      name,
      '· offline run, stale state, identical HTML and Skill downloads, CLI and standalone app',
    )

    await page.goto(open(savedStudio) + '#en/locale-audit')
    await el('.reportLists').waitFor()
    assert.match(await el('.reportLists').textContent(), /inbox\/search/)
    await press('JSON')
    await el('.outPane pre').waitFor()
    const drop = async (name, text) => {
      await field(name).evaluate((input, text) => {
        const dataTransfer = new DataTransfer()
        dataTransfer.items.add(new File([text], 'reference.json', { type: 'application/json' }))
        for (const type of ['dragover', 'drop'])
          input.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }))
      }, text)
      await ready()
      assert.equal(await field(name).inputValue(), text)
    }
    const first = await field('Translated JSON').inputValue()
    await drop('Reference JSON', '{"a":"Hello"}')
    assert.equal(await field('Translated JSON').inputValue(), first)
    await press('Batch')
    await drop('Reference JSON', '{"a":"Hello {name}","b":"Leave"}')
    await el('input[aria-label="Batch files"]').setInputFiles([
      file('zh.json', '{"a":"你好 {name}","b":"离开"}'),
      file('fr.json', '{"a":"Bonjour {nom}"}'),
      file('invalid.json', '{'),
    ])
    await press(/Run batch.*3/)
    await page.getByText('2 succeeded · 1 failed').waitFor()
    await press('Failed')
    await el('dialog .warning').waitFor()
    await press('Close')
    await press(/Retry failures/)
    await ready()
    await press(button('Result').last())
    assert.deepEqual(JSON.parse(await el('dialog .codeView').textContent()).missing, ['/b'])
    await page.keyboard.press('Escape')
    const zip = unzipSync(readFileSync(await download(/Results and report/)))
    const report = JSON.parse(strFromU8(zip['toolfold-report.json']))
    assert.equal(report.success, 2)
    assert.equal(report.failed, 1)
    assert.equal(Object.keys(zip).length, 3)
    assert.deepEqual(JSON.parse(strFromU8(zip[report.files[1].file])).placeholders, [
      { path: '/a', expected: ['name'], found: ['nom'] },
    ])
    await drop('Reference JSON', '{}')
    assert.equal(await button(/Results and report/).count(), 0)
    await press('Clear')
    console.log(name, '· batch, reference input, result preview, partial failure, retry, ZIP')

    await press('Locale handoff')
    await el('.openReview').waitFor()
    const catalog = Object.fromEntries(
      Array.from({ length: 37 }, (_, i) => [
        'settings.option' + i,
        { en: 'Option ' + i, 'zh-CN': '选项' + i, fr: 'Option ' + i },
      ]),
    )
    catalog['home.secret'] = { en: 'DO-NOT-SHARE-UNRELATED-KEY', 'zh-CN': 'other' }
    catalog['settings.option0'].fr = 'DO-NOT-SHARE-OTHER-LOCALE'
    await field('Multilingual catalog').fill(JSON.stringify(catalog))
    await press('Run tool')
    await press('Review rows · 37')
    await press('Next page')
    assert.equal(await el('dialog .pager span').textContent(), '2 / 7')
    await field('Search rows').fill('settings.option34')
    const edit = field('after · settings.option34')
    await edit.fill('暂存')
    await press('Reset settings.option34')
    assert.equal(await edit.inputValue(), '选项34')
    await edit.fill('新选项')
    await press('Close')
    await press('Keep editing')
    const review = JSON.parse(readFileSync(await download('review.json'), 'utf8'))
    assert.equal(review.entries['settings.option34'].after, '新选项')
    await press('Apply and run')
    await el('dialog').waitFor({ state: 'detached' })
    await ready()
    catalog['settings.option34']['zh-CN'] = '新选项'
    assert.deepEqual(JSON.parse(await output()), catalog)
    await field('Multilingual catalog').fill(JSON.stringify(catalog))
    await press('Run tool')
    await el('.warning').waitFor()
    assert.match(await el('.warning').textContent(), /Changed since extraction/)
    assert.ok(await button('Download result').isDisabled())
    await press('Clear review')
    await press('Run tool')
    await el('.openReview').waitFor()
    const subset = await download('Download result', 'subset.json')
    assert.ok(!readFileSync(subset, 'utf8').includes('DO-NOT-SHARE'))
    await press('Export tool')
    const offlineApp = await download('Download HTML')
    assert.ok(readFileSync(offlineApp).equals(readFileSync('dist/locale-slice.html')))
    const translator = await browser.newPage({
      offline: true,
      locale: 'en-US',
      acceptDownloads: true,
      viewport: { width: 390, height: 820 },
    })
    translator.setDefaultTimeout(12000)
    translator.on('pageerror', (e) => errors.push(e.message))
    translator.on('request', (r) => {
      if (/^https?:/i.test(r.url())) errors.push('Translator HTTP')
    })
    await translator.goto(open(offlineApp))
    await translator.locator('input[type=file][aria-label^="Load Edited"]').setInputFiles(subset)
    await translator.locator('.fieldReview').press('Space')
    await translator.getByLabel('Search rows').fill('option22')
    await translator.getByLabel('after · settings.option22').fill('本地校对')
    const [delivery] = await Promise.all([
      translator.waitForEvent('download'),
      translator.getByRole('button', { name: 'review.json' }).press('Space'),
    ])
    await delivery.saveAs(path('returned.json'))
    await translator.close()
    await page.bringToFront()
    await drop('Edited review · null to extract', readFileSync(path('returned.json'), 'utf8'))
    await press('Run tool')
    await ready()
    catalog['settings.option22']['zh-CN'] = '本地校对'
    assert.deepEqual(JSON.parse(await output()), catalog)
    console.log(name, '· two isolated offline sessions, review 37 rows, merge, reject stale patches')

    await press('AI eval diff')
    await el('.comparePair').first().waitFor()
    assert.match(await el('.reportLists .negative').first().textContent(), /format-json/)
    assert.match(await el('.reportLists .positive').textContent(), /cite-sources/)
    const exportedReport = readFileSync(await download('Download result'), 'utf8')
    assert.equal(cli('run', 'eval-diff', '--example'), exportedReport)
    await press('JSON')
    assert.equal(await output(), exportedReport)
    await press('Report')
    await field('New run').fill(
      Array.from({ length: 50 }, (_, id) => JSON.stringify({ id, pass: false })).join('\n'),
    )
    await field('Baseline').fill(
      JSON.stringify(Array.from({ length: 50 }, (_, id) => ({ id, pass: true }))),
    )
    await press('Run tool')
    await el('.viewFilter').waitFor()
    await press('Next results')
    assert.equal(await el('.reportLists code').count(), 20)
    await field('Filter results').fill('42')
    assert.equal(await el('.reportLists code').textContent(), '42')
    await press('JSONL inspector')
    await el('.tableResult').waitFor()
    assert.equal(await el('tbody tr').count(), 2)
    await press('Value › usage.input')
    assert.equal(await el('tbody tr td').first().textContent(), '3')
    await field('Filter results').fill('DOCS')
    assert.equal(await el('tbody tr').count(), 1)
    assert.equal(await el('tbody td').first().textContent(), '2')
    assert.equal(
      readFileSync(await download('Download result'), 'utf8'),
      cli('run', 'jsonl-query', '--example'),
    )
    await press('JSON')
    assert.equal(await output(), cli('run', 'jsonl-query', '--example'))
    console.log(name, '· comparison groups, report paging, table sorting and filtering, unchanged JSON')
    await press('Create a tool')
    await field('What should the tool do?').fill('Count words, including short words.')
    assert.match(await el('.promptPreview pre').textContent(), /Count words, including short words/)
    await press('Paste response')
    await field('New tool source').fill('while(true){}')
    await press('Load and check')
    await press('Stop')
    await button('Load and check').waitFor()
    await field('New tool source').fill('tool({})')
    await press('Load and check')
    await el('dialog .warning').waitFor()
    const starter = cli('init')
    const broken = starter.replace('words: 2', 'words: 3')
    await field('New tool source').fill('```javascript\n' + broken + '```')
    await press('Load and check')
    await el('.testsView .fail').waitFor()
    await press('Export tool')
    await el('.appError').waitFor()
    assert.match(await el('.appError').textContent(), /Fix failing tests/)
    assert.equal(await el('dialog').count(), 0)
    await press('Prepare a fix')
    const fix = await el('.promptPreview pre').textContent()
    assert.ok(fix.includes(broken) && fix.includes('Result differs') && !fix.includes('NOT-IN-APP'))
    await press('Close')
    await press('Edit source and tests')
    await field('Tool source').fill(starter)
    await press('Playground')
    await page.getByText('Apply or discard your source edits first.').waitFor()
    await press('Apply and check')
    await el('.outPane .ok').waitFor()
    await field('Text').fill('one   two')
    await press('Run tool')
    await el('.outPane .ok').waitFor()
    assert.deepEqual(JSON.parse(await output()), { words: 2 })
    await press('Source')
    await press('Adapt with AI')
    assert.ok((await el('.promptPreview pre').textContent()).includes(starter))
    await press('Close')
    await press('Export tool')
    const custom = await download('Download HTML')
    assert.equal(cli('source', custom), starter)
    await el('input[aria-label="Tool file"]').setInputFiles(custom)
    await ready()
    await el('.outPane .ok').waitFor()
    assert.deepEqual(JSON.parse(await output()), { words: 4 })
    await press('切换中文')
    await page.setViewportSize({ width: 375, height: 815 })
    await press('运行工具')
    await ready()
    assert.ok((await el('.outFooter').textContent()).includes('已完成'))
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
    console.log(name, '· prompt, failed assertions, repair, custom export, import, Chinese mobile UI')
    await page.goto(site + '#en')
    await el('.outFooter .ok').waitFor()
    await field('API response').fill(data)
    await press('Run tool')
    await el('.outFooter .ok').waitFor()
    await el('input[aria-label="Tool file"]').setInputFiles(custom)
    await el('.toolNav [aria-pressed=true]').filter({ hasText: 'Word count' }).waitFor()
    await field('Text').fill('NONEXPORTED-CONTENT')
    await press('Save a toolbox')
    await page.getByRole('checkbox', { name: /json-types$/ }).press('Space')
    assert.equal(await el('dialog input:checked').count(), 2)
    const box = await download('Check and download')
    cli('box', custom, 'json-types', '--out', 'rebuilt-kit.html')
    assert.ok(readFileSync(box).equals(readFileSync(path('rebuilt-kit.html'))))
    await page.goto(open(box))
    await el('.outFooter .ok').waitFor()
    assert.equal(await el('.boxHero h1').textContent(), 'Project toolbox')
    assert.equal(await el('.toolNav button').count(), 2)
    assert.deepEqual(JSON.parse(await output()), { words: 4 })
    assert.equal(await el('.toolNav .locale-audit').count(), 0)
    await press('JSON to TypeScript')
    await el('.toolHead h2').filter({ hasText: 'JSON to TypeScript' }).waitFor()
    await el('.outFooter .ok').waitFor()
    assert.equal(await output(), cli('run', box + '#json-types', '--example'))
    await press('CLI & MCP')
    assert.ok((await el('.connectView').textContent()).includes('toolbox.html#json-types'))
    await press('JSON')
    const server = async () => JSON.parse(await el('.command code').last().textContent()).mcpServers
    assert.equal((await server())['json-types'].args[2], '/absolute/path/toolbox.html#json-types')
    await field('Expose every tool in this toolbox').press('Space')
    assert.equal((await server())['toolfold-box'].args[2], '/absolute/path/toolbox.html')
    await press('Save a toolbox')
    assert.equal(await el('dialog input:checked').count(), 2)
    await press('Close')
    await page.goto(site + '#en')
    await el('.outFooter .ok').waitFor()
    await el('input[aria-label="Tool file"]').setInputFiles(box)
    await el('.toolNav [aria-pressed=true]').filter({ hasText: 'Word count' }).waitFor()
    await press('Save a toolbox')
    const sameIds = page.getByRole('checkbox', { name: /json-types$/ })
    assert.equal(await sameIds.count(), 2)
    await sameIds.first().press('Space')
    await sameIds.last().press('Space')
    await el('dialog .warning').waitFor()
    assert.ok(await button('Check and download').isDisabled())
    await press('Close')
    console.log(name, '· offline toolbox, source-only export, terminal parity, selective MCP and import')
    assert.deepEqual(errors, [])
  } catch (error) {
    console.error(name, errors, (await el('#root').innerText()).slice(-700))
    throw error
  } finally {
    await browser.close()
    rmSync(dir, { recursive: true, force: true })
  }
}
