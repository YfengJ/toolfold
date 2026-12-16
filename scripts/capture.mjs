// Record real interaction states with networking disabled. Work only on generated examples.
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { unpack, invoke } from './fixtures.mjs'
const base = mkdtempSync(join(tmpdir(), 'toolfold-showcase-'))
const dir = join(base, 'fixtures')
const out = 'output/showcase/'
mkdirSync(out, { recursive: true })
const appURL = pathToFileURL('dist/index.html').href
const browser = await chromium.launch()
const fixture = (name) => join(dir, name)
const read = (name) => readFileSync(fixture(name))
const readJSON = (name) => JSON.parse(read(name))

async function capture(lang) {
  const context = await browser.newContext({
    locale: lang === 'zh' ? 'zh-CN' : 'en-US',
    offline: true,
    viewport: { width: 1390, height: 1150 },
    deviceScaleFactor: 1.65,
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) throw Error('Unexpected HTTP')
  })
  page.setDefaultTimeout(9000)
  const element = (css) => page.locator(css).first()
  const tap = (css) => element(css).click()
  const ready = () => element('.outPane .ok').waitFor()
  const data = {}
  const rect = async (css) => {
    const node = element(css)
    await node.waitFor()
    return node.boundingBox()
  }
  const image = async (id, css, crop = {}, point) => {
    await page.mouse.move(0, 0)
    const b = await rect(css)
    const x = Math.floor(b.x + (crop.left || 0)),
      y = Math.floor(b.y + (crop.top || 0))
    const width = Math.floor(crop.w || b.width),
      height = Math.floor(crop.h || b.height)
    const pointer = point ? await rect(point) : null
    const filename = lang + '-' + id + '.png'
    await page.screenshot({
      path: out + filename,
      clip: { x, y, width, height },
      animations: 'disabled',
    })
    data[id] = {
      filename,
      width,
      height,
      point: pointer
        ? [
            (pointer.x + pointer.width * 0.57 - x) / width,
            (pointer.y + pointer.height * 0.55 - y) / height,
          ]
        : null,
    }
  }
  const download = async (css, name) => {
    const [d] = await Promise.all([page.waitForEvent('download'), tap(css)])
    await d.saveAs(fixture(name))
  }
  await page.goto(appURL + '#' + lang + '/locale-slice')
  await ready()
  await page.evaluate(() => document.fonts.ready)
  const assets = await page.evaluate(() => ({
    fonts: document
      .querySelector('#tf-css')
      .textContent.match(/@font-face\{[^}]+\}/g)
      .join(''),
    logo: document.querySelector('.brand img').src,
    fold: document.querySelector('.fold').outerHTML,
  }))
  writeFileSync(out + 'resources.json', JSON.stringify(assets))
  await tap('.views button:nth-child(3)')
  await image('source', '.board', { w: 865, h: 456 }, '.views button:nth-child(4)')
  await tap('.views button:nth-child(4)')
  await image('tests', '.board', { w: 865, h: 456 })
  await tap('.views button:first-child')
  await element('.mainField input[type=file]').setInputFiles(fixture('catalog.json'))
  await page.waitForFunction(() => document.querySelector('.mainField textarea').value.length > 500000)
  await element('#field-prefix').fill('editor.')
  await tap('.runButton')
  await ready()
  assert.equal((await element('.outPane pre').textContent()) === read('review.json').toString(), true)
  await image('scope', '.playGrid', { h: 405 }, '.outHeader .icon')
  await download('.outHeader .icon', lang + '-subset.json')
  assert.ok(read(lang + '-subset.json').equals(read('review.json')))
  await tap('.export')
  await image('export', 'dialog', {}, '.dialogFooter .primary')
  await download('dialog .primary', lang + '-tool.html')
  assert.ok(!read(lang + '-tool.html').includes('editor.label_0012'))
  // Start with no catalog in a separate, offline browser session.
  const fresh = await browser.newContext({
    offline: true,
    locale: lang === 'zh' ? 'zh-CN' : 'en-US',
    viewport: { width: 1390, height: 1150 },
    deviceScaleFactor: 1.65,
    reducedMotion: 'reduce',
  })
  const guest = await fresh.newPage()
  await guest.goto(pathToFileURL(fixture(lang + '-tool.html')).href + '#' + lang)
  await guest.locator('.outPane .ok').waitFor()
  await guest
    .locator('[data-input=review] input[type=file]')
    .setInputFiles(fixture(lang + '-subset.json'))
  await guest.locator('.fieldReview').click()
  await guest.locator('dialog input[type=search]').fill('0012')
  await guest.evaluate(() => document.fonts.ready)
  const before = await guest.locator('dialog textarea').inputValue()
  assert.equal(before, readJSON('review.json').entries['editor.label_0012'].after)
  const snap = async (id, css) => {
    const { x, y, width, height } = await guest.locator('dialog').boundingBox()
    const b = await guest.locator(css).boundingBox()
    const filename = lang + '-' + id + '.png'
    await guest.mouse.move(0, 0)
    await guest.screenshot({ path: out + filename, clip: { x, y, width, height } })
    data[id] = {
      filename,
      width,
      height,
      point: [(b.x + b.width * 0.55 - x) / width, (b.y + b.height * 0.52 - y) / height],
    }
  }
  await snap('before', 'dialog textarea')
  await guest.locator('dialog textarea').fill(readJSON('edited.json').entries['editor.label_0012'].after)
  await snap('after', 'dialog .dialogFooter button:first-child')
  const [reviewFile] = await Promise.all([
    guest.waitForEvent('download'),
    guest.locator('dialog .dialogFooter button').first().click(),
  ])
  await reviewFile.saveAs(fixture('returned-' + lang + '.json'))
  assert.deepEqual(readJSON('returned-' + lang + '.json'), readJSON('edited.json'))
  await fresh.close()
  // Replay the exact edited file through the exported HTML and through the skill.
  const args = [
    '--input',
    'catalog.json',
    '--set',
    'prefix=editor.',
    '--file',
    'review=returned-' + lang + '.json',
  ]
  const result = invoke(dir, ['run', lang + '-tool.html', ...args]).stdout
  assert.ok(result === read('merged.json').toString())
  const diff = []
  const mergedCatalog = JSON.parse(result)
  for (const [key, row] of Object.entries(readJSON('catalog.json'))) {
    const merged = mergedCatalog[key]
    for (const locale of Object.keys(row))
      if (row[locale] !== merged[locale]) diff.push([key, locale, row[locale], merged[locale]])
  }
  assert.equal(diff.length, 1)
  data.diff = diff[0]
  await tap('.export')
  await tap('dialog .steps button:last-child')
  await image('skill', 'dialog', {}, 'dialog .dialogFooter .primary')
  await download('dialog .dialogFooter .primary', lang + '-skill.zip')
  const skill = join(base, lang)
  unpack(read(lang + '-skill.zip'), skill)
  const program = join(skill, 'toolfold-locale-slice/scripts/run.mjs')
  const checks = invoke(dir, ['test'], { program }).stdout.trim()
  assert.equal(invoke(dir, ['run', ...args], { program }).stdout === result, true)
  data.checks = checks.split('\n')
  data.catalogBytes = read('catalog.json').length
  data.reviewBytes = read('review.json').length
  data.rows = Object.keys(readJSON('review.json').entries).length
  writeFileSync(out + lang + '.json', JSON.stringify(data, null, 2))
  await context.close()
  console.log(lang, 'verified on offline studio, fresh browser, HTML in CLI and standalone agent skill')
}

try {
  execFileSync(process.execPath, ['scripts/roundtrip.mjs', dir], { stdio: 'inherit' })
  for (const lang of ['en', 'zh']) await capture(lang)
} finally {
  await browser.close()
  rmSync(base, { recursive: true, force: true })
}
