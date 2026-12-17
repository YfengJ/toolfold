import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { invoke } from './fixtures.mjs'
import { mkdirSync, unlinkSync, writeFileSync } from 'node:fs'
const widths = [
  320, 360, 375, 390, 430, 480, 540, 585, 600, 640, 700, 740, 760, 768, 840, 920, 959, 960, 1024, 1180,
  1280, 1440, 1920,
]
const dir = 'output/quality'
mkdirSync(dir, { recursive: true })
const problems = []
let checks = 0,
  audits = 0
const browser = await chromium.launch()
const app = (file) => pathToFileURL('dist/' + file).href
async function suite(language) {
  // Only the WCAG audit requires script injection. E2E uses the shipped CSP unmodified.
  const context = await browser.newContext({
    locale: language === 'zh' ? 'zh-CN' : 'en-US',
    offline: true,
    bypassCSP: true,
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  page.on('pageerror', (e) => problems.push(e.message))
  const click = (css) => page.locator(css).first().click()
  const ready = () => page.locator('.board[aria-busy="false"] .outFooter .ok').waitFor()
  const close = async () => {
    await page.keyboard.press('Escape')
    await page.locator('dialog').waitFor({ state: 'detached' })
  }
  async function check(mode) {
    const key = language + '-' + mode
    await page.evaluate(() => document.fonts.ready)
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    for (const violation of result.violations) {
      problems.push([key, violation.id, violation.nodes[0].target, violation.nodes[0].failureSummary])
    }
    audits++
    for (const width of widths) {
      await page.setViewportSize({
        width,
        height: width < 375 ? 640 : width <= 768 ? 812 : width === 1280 ? 768 : 900,
      })
      const issues = await page.evaluate(() => {
        const problems = []
        if (document.documentElement.scrollWidth > innerWidth + 1)
          problems.push('Document width ' + document.documentElement.scrollWidth)
        const source = document.querySelector('dialog[open]') || document
        if (source !== document && source.scrollWidth > source.clientWidth + 2)
          problems.push('Dialog width ' + source.scrollWidth + ' vs ' + source.clientWidth)
        const items = source.querySelectorAll('button,a,select,input,textarea')
        for (const element of items) {
          const r = element.getBoundingClientRect()
          if (r.width < 1 || element.closest('.toolNav')) continue
          const clipped = element.matches('button,a') && element.scrollWidth > element.clientWidth + 2
          if (r.left < -1 || r.right > innerWidth + 1 || clipped)
            problems.push([
              element.tagName,
              element.className,
              element.innerText.slice(0, 40),
              Math.round(r.left),
              Math.round(r.right),
              element.scrollWidth,
              element.clientWidth,
            ])
        }
        return problems
      })
      if (issues.length) problems.push([key, width, issues.slice(0, 4)])
      if (process.env.CAPTURE && [320, 390, 1280].includes(width))
        await page.screenshot({ path: dir + '/' + key + '-' + width + '.png' })
      checks++
    }
    await page.setViewportSize({ width: 1280, height: 840 })
  }
  try {
    await page.goto(app('index.html') + '#' + language)
    await ready()
    await check('studio')
    await click('.boxTrigger')
    await check('toolbox-picker')
    await click('.choice details summary')
    await check('toolbox-source')
    await close()
    await click('.navBtn:nth-child(2)')
    await check('guide')
    await close()
    await click('.newTool')
    await check('create')
    await click('.createStep .primary')
    await check('paste')
    await close()
    await click('.export')
    await page.locator('dialog .packageTitle').waitFor()
    await check('export')
    await click('dialog .steps button:last-child')
    await check('skill')
    await close()
    for (const [i, name] of ['batch', 'source', 'tests', 'connect'].entries()) {
      await click('.views button:nth-child(' + (i + 2) + ')')
      if (name === 'tests') await click('details summary')
      await check(name)
    }
    for (const id of [
      'eval-diff',
      'locale-slice',
      'release-notes',
      'jsonl-query',
      'unique-lines',
      'locale-audit',
    ]) {
      await click('.toolNav .' + id)
      await ready()
      await check(id)
      if (id === 'locale-slice') {
        await click('.openReview')
        await check('review')
        await close()
      }
    }
    await click('.views button:nth-child(2)')
    const files = ['first', 'second', 'very-long-name-of-a-translation-file-中文-123456789']
    await page.locator('.batchGrid input[type=file][multiple]').setInputFiles(
      files.map((name, i) => ({
        name: name + '.json',
        mimeType: 'application/json',
        buffer: Buffer.from(i === 1 ? '{' : '{}'),
      })),
    )
    await click('.batchGrid .primary')
    await page.locator('.resultLink.fault').waitFor()
    await check('queue')
    await click('.resultLink')
    await check('result')
    await close()
    await page.goto(app('json-types.html') + '#' + language)
    await ready()
    await check('single')
    const boxFile = pathToFileURL(dir + '/' + language + '-kit-' + Date.now() + '.html')
    invoke('.', [
      'box',
      'json-types',
      'eval-diff',
      'locale-slice',
      '--lang',
      language,
      '--out',
      fileURLToPath(boxFile),
    ])
    await page.goto(boxFile.href)
    await ready()
    await check('toolbox')
    await click('.views button:nth-child(5)')
    await click('.boxScope input')
    await check('toolbox-mcp')
    unlinkSync(boxFile)
    await page.goto(app(language === 'zh' ? 'start/zh.html' : 'start/index.html'))
    for (const summary of await page.locator('summary').all()) await summary.click()
    await check('walkthrough')
  } finally {
    await context.close()
  }
}
try {
  for (const language of ['en', 'zh']) await suite(language)
} finally {
  await browser.close()
}
console.log(audits, 'WCAG scans ·', checks, 'layout checks ·', problems.length, 'issues')
writeFileSync(dir + '/report.json', JSON.stringify(problems, null, 2))
if (problems.length) {
  console.error(problems.slice(0, 9))
  process.exitCode = 1
}
