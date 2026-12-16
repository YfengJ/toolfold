// Render the recorded UI, real output diff and test messages with local fonts.
// Run capture.mjs first. Requires Playwright Chromium and ffmpeg on PATH.
import { chromium } from 'playwright'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'

const dir = 'output/showcase/'
const json = (name) => JSON.parse(readFileSync(dir + name + '.json', 'utf8'))
const assets = json('resources')
const { fonts, logo, fold } = assets
const browser = await chromium.launch()
const page = await browser.newPage({ offline: true, viewport: { width: 1280, height: 900 } })
const video = process.argv.includes('--video')
const stills = process.argv.includes('--stills')
const langs = video ? ['zh'] : ['en', 'zh']
const brand = `<div class="brand"><img src="${logo}">ToolFold</div>`
const cursor = `<svg id="cursor" viewBox="0 0 42 50"><path d="M3 3 38 24 24 26 31 41 22 46 15 29 5 40Z" fill="#162146" stroke="white" stroke-width="3.5" stroke-linejoin="round"/></svg>`
const styles =
  fonts +
  `
:root{--ink:#142040;--blue:#2e4def;--mid:#485874;--bg:#f3f6fe;--mono:'IBM Plex Mono',monospace}
*{box-sizing:border-box}
body{font-family:'Manrope Variable',system-ui,'PingFang SC',sans-serif;color:var(--ink);font-weight:600;margin:0;background:var(--bg);overflow:hidden}
body:after{position:absolute;z-index:-1;content:'';inset:0;background:radial-gradient(ellipse at 15% 16%,white,transparent 80%),radial-gradient(ellipse at 86% 93%,#e4ebff,transparent 70%)}
header{height:105px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #d1dbed}
main{margin:0 58px}
.brand{display:flex;align-items:center;gap:.2em;font-size:34px;font-weight:820;letter-spacing:-1.7px;line-height:1}
.brand img{width:1.35em}
.step{color:#526181;font:500 22px var(--mono);display:flex;gap:18px;align-items:center}
.step b{height:12px;width:12px;background:#ff7838;display:inline-block;transform:rotate(45deg)}
h1,h2,p,pre{margin:0}
h1{font-size:51px;line-height:1.2;letter-spacing:-1.95px;margin:32px 0 12px;font-weight:800}
p{font-size:25px;font-weight:550;color:var(--mid);letter-spacing:-.4px;line-height:1.5}
:lang(zh) h1{letter-spacing:-1.4px;font-size:53px}
b,em{color:var(--blue);font-style:normal;font-weight:800}
.stage{position:absolute;left:58px;right:58px;top:284px;height:553px;display:flex;align-items:center;justify-content:center;gap:52px;transform-origin:center}
.win{display:block;position:relative;flex:none}
.shot{width:100%;height:auto;display:block;border-radius:20px;box-shadow:0 15px 43px #182c6b1f,0 2px 3px #14287e12;outline:1px solid #a5b7df55}
.scope .shot{border:16px solid white;border-radius:22px}
#cursor{position:absolute;width:34px;height:41px;filter:drop-shadow(0px 3px 4px #14235480);pointer-events:none;z-index:4}
#ring{border-radius:50%;border:5px solid #f7874d;position:absolute;width:50px;height:50px;z-index:3;opacity:.7}
footer{position:absolute;bottom:0;left:0;width:100%;height:7px;display:flex;gap:5px}
footer span{display:block;height:100%;flex:1;background:#d9e0f1}
footer span.done{background:var(--blue)}
footer span.here{background:#fa7839}
.column{max-width:580px;flex:1}
.f{width:100%;margin:0 0 20px}
.f svg{width:100%}
.column h2{font-size:39px;line-height:1.3;letter-spacing:-1.35px;margin:4px 0 13px}
.column p{font-size:24px;line-height:1.6}
.column .artifact{font:500 22px var(--mono);color:var(--blue);margin:24px 0}
.terminal{padding:0 38px 28px;width:100%;border-radius:22px;color:#e6efff;background:#131e39;box-shadow:0 15px 40px #10245d24}
.terminal .bar{height:73px;display:flex;align-items:center;gap:9px;border-bottom:1px solid #34415e;color:#cbd5ee;font:20px var(--mono);margin-bottom:24px}
.terminal .bar i{width:13px;height:13px;border-radius:50%;background:#ff784a}
.terminal .bar i:nth-child(2){background:#ffca77}
.terminal .bar i:nth-child(3){background:#73d2b6;margin-right:15px}
.terminal pre{font:27px/1.54 var(--mono);white-space:pre-wrap;letter-spacing:-.45px}
.terminal .old{color:#ffad9d}.terminal .new{color:#87ead0}.terminal .quiet{color:#b2c3ed}
.terminal .score{font-size:27px;line-height:1.3;padding:23px 0 0;margin-top:21px;border-top:1px solid #34415e}
.skill .terminal{max-width:650px;padding:0 24px 22px}
.skill .terminal pre{font-size:18px;line-height:1.6}
.skill .terminal .bar{font-size:19px;line-height:1.3}
.skill .terminal .score{font-size:22px}
.cover{text-align:center;padding:62px 38px;display:flex;align-items:center;flex-direction:column;height:100vh;justify-content:center}
.cover .brand{font-size:60px;margin:0 0 25px;letter-spacing:-3.6px}
.cover .fold{width:930px;margin:20px 0 28px}
.cover h1{font-size:66px;line-height:1.18;letter-spacing:-2.9px;margin:12px 0}
.cover p{font-size:29px;letter-spacing:-.6px;margin:6px auto}
.cover .address{font:500 26px var(--mono);letter-spacing:-.8px;color:#33436a}
.cover .address em{color:var(--blue)}
.end .brand{font-size:84px}
.end h1{font-size:55px;letter-spacing:-1.9px}
.social{padding:64px 72px;min-height:100vh;position:relative;display:flex;flex-direction:column;justify-content:center}
.social .brand{font-size:75px;letter-spacing:-4.5px;margin-bottom:44px}
.social h1{font-size:64px;letter-spacing:-3px;line-height:1.17;margin:0}
.social .fold{width:564px;position:absolute;right:52px;top:190px;transform:rotate(-5deg)}
.social p{font-size:27px;color:#3c4b71;margin-top:42px}
.social .url{font:22px var(--mono);position:absolute;right:75px;bottom:68px;color:#576788}
.social .band{position:absolute;left:0;top:0;bottom:0;width:11px;background:var(--blue)}
`
const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const documentFor = (s, l = 'en') =>
  '<!doctype html><html lang="' +
  l +
  '"><meta charset="UTF-8"><style>' +
  styles +
  '</style><body>' +
  s +
  '</body></html>'
async function social() {
  await page.setViewportSize({ width: 1280, height: 640 })
  await page.setContent(
    documentFor(
      `<div class="social"><div class="band"></div>${brand}<h1>One function.<br><em>Three ways to run it.</em></h1>${fold}<p>Offline HTML &nbsp;·&nbsp; CLI &nbsp;·&nbsp; Agent Skills &amp; MCP</p><div class="url">github.com/YfengJ/toolfold</div></div>`,
    ),
  )
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: 'docs/social.png' })
  await page.setViewportSize({ width: 1280, height: 900 })
}
function story(lang) {
  const d = json(lang)
  const t = (a, b) => (lang === 'zh' ? b : a)
  const frame = (id, w = 0) => {
    const item = d[id]
    const width = w || Math.min(1120, Math.round((555 * item.width) / item.height))
    const png = readFileSync(dir + item.filename).toString('base64')
    const xy =
      id === 'scope'
        ? [
            (16 + item.point[0] * (width - 32)) / width,
            (16 + (item.point[1] * (width - 32) * item.height) / item.width) /
              (32 + ((width - 32) * item.height) / item.width),
          ]
        : item.point
    return `<div class="win" style="width:${width}px"><img class="shot" src="data:image/png;base64,${png}">${xy ? '<div id="ring" style="left:calc(' + 100 * xy[0] + '% - 25px);top:calc(' + 100 * xy[1] + '% - 25px)"></div><div id="aim" style="position:absolute;left:' + 100 * xy[0] + '%;top:' + 100 * xy[1] + '%">' + cursor + '</div>' : ''}</div>`
  }
  const term = (label, code, score) =>
    `<div class="terminal"><div class="bar"><i></i><i></i><i></i>${label}</div><pre>${code}</pre><div class="score">${score}</div></div>`
  const slide = (n, kind, title, caption, body) =>
    `<main class="${kind}"><header>${brand}<div class="step"><b></b>0${n} / 06</div></header><h1>${title}</h1><p>${caption}</p><div class="stage">${body}</div></main><footer>${[1, 2, 3, 4, 5, 6].map((i) => '<span class="' + (i === n ? 'here' : i < n ? 'done' : '') + '"></span>').join('')}</footer>`
  const s1 = (id) =>
    slide(
      1,
      id,
      t('Start with <em>one tested function.</em>', '从一段<em>带测试的 JavaScript</em> 开始。'),
      t(
        'This one extracts and merges translations for a single module.',
        '这个例子把一个模块的翻译提取出来，改完再合并回去。',
      ),
      frame(id),
    )
  const s4 = (id) =>
    slide(
      4,
      id,
      t('Your teammate <em>edits offline.</em>', '同事双击 HTML，<em>离线校对。</em>'),
      t(
        'Open the review file. Edit the text. Send the small JSON file back.',
        '载入校对稿，搜索一条文案，改好后把 review.json 发回来。',
      ),
      frame(id),
    )
  const count = d.checks.filter((x) => x.startsWith('PASS')).length - 1
  const [key, locale, oldValue, newValue] = d.diff
  assert.equal(count, 7)
  const code = `<span class="new">$</span> node toolfold.mjs run locale-slice.html \\
    --input catalog.json --set prefix=editor. \\
    --file review=review.json --out merged.json

<span class="quiet">${esc(key)}  /  ${esc(locale)}</span>
<span class="old">− ${esc(oldValue)}</span>
<span class="new">+ ${esc(newValue)}</span>`
  const checks = `<span class="new">$</span> node scripts/run.mjs test

${d.checks.map((x) => esc(x.trim()).replace('PASS ', '<span class="new">✓</span> ')).join('\n')}`
  return [
    [
      'intro',
      2.6,
      `<div class="cover">${brand}<h1>${t('Keep the tool <em>your AI wrote.</em>', 'AI 写的脚本，<em>下次直接用。</em>')}</h1><p>${t('One function for your teammates, your terminal and your agents.', '同事可以双击打开，也能在终端和 AI 助手里复用。')}</p>${fold}<div class="address">Offline HTML &nbsp;·&nbsp; CLI &nbsp;·&nbsp; Agent Skills &amp; MCP</div></div>`,
    ],
    ['source', 1.7, s1('source')],
    ['tests', 1.9, s1('tests')],
    [
      'scope',
      3.6,
      slide(
        2,
        'scope',
        t('Extract just <em>37 messages.</em>', '只提取<em>需要校对的 37 条文案。</em>'),
        t(
          'Select one module in a 15-language sample. Send 7 KB from a 1.32 MB catalog.',
          '15 种语言的模拟总表，选出 editor. 模块的中英文。1.32 MB → 7 KB。',
        ),
        frame('scope', 1155),
      ),
    ],
    [
      'export',
      3.2,
      slide(
        3,
        'exportSlide',
        t('Export an <em>offline HTML app.</em>', '导出一个<em>双击就能用</em>的网页。'),
        t(
          'The app and the review data travel in separate files.',
          '工具和数据分开交付。总表留在自己手里。',
        ),
        `<div class="column"><div class="f">${fold}</div><h2>${t('Two files to share', '交给同事的两个文件')}</h2><div class="artifact">locale-slice.html<br>+ locale.json</div><p>${t('No install or account for the reviewer.', '无需安装，也无需登录。')}</p></div>${frame('export')}`,
      ),
    ],
    ['before', 1.6, s4('before')],
    ['after', 2.6, s4('after')],
    [
      'terminal',
      4.4,
      slide(
        5,
        'commandSlide',
        t('Run <em>the same HTML</em> in a pipeline.', '命令行读取<em>同一份 HTML。</em>'),
        t(
          'The ToolFold runner merges the returned file into a new copy.',
          '用配套运行器把修改稿合并到新文件，逐项核对结果。',
        ),
        term(
          'locale-slice.html',
          code,
          t(
            '<span class="new">1 translation changed</span> &nbsp;·&nbsp; 27,344 unchanged',
            '<span class="new">改动 1 条</span> &nbsp;·&nbsp; 其余 27,344 条保持不变',
          ),
        ),
      ),
    ],
    [
      'skill',
      3.9,
      slide(
        6,
        'skill',
        t('Give your next agent <em>a tested skill.</em>', '下次对话，<em>让 AI 沿用同一套规则。</em>'),
        t(
          'The exported skill includes instructions, source, tests and its own Node.js runner.',
          '导出的 Skill 包含使用说明、源码、测试和运行器，支持 Codex 和 Claude Code。',
        ),
        frame('skill') +
          term(
            'toolfold-locale-slice',
            checks,
            t(
              '<span class="new">7 checks passed</span> · Identical merged output',
              '<span class="new">7 项测试通过</span> · 合并结果一致',
            ),
          ),
      ),
    ],
    [
      'end',
      2.9,
      `<div class="cover end">${brand}<h1>${t('Build once. <em>Run it again.</em>', '写一次，<em>三种用法。</em>')}</h1><p>${t('Try the seven built-in tools or make your own.', '内置 7 个工具，也可以带上自己的 JavaScript。')}</p>${fold}<div class="address">github.com/<em>YfengJ/toolfold</em></div></div>`,
    ],
  ]
}

async function at(percent, animate) {
  await page.evaluate(
    ({ t, motion }) => {
      const ease = (x) => 1 - (1 - Math.max(0, Math.min(1, x))) ** 3
      const progress = ease(t * 6)
      const stage = document.querySelector('.stage,.cover')
      if (stage && motion) stage.style.transform = 'translateY(' + (1 - progress) * 18 + 'px)'
      const cursor = document.querySelector('#cursor'),
        ring = document.querySelector('#ring')
      if (cursor && motion) {
        const tx = (1 - ease((t - 0.28) * 2)) * (cursor.getBoundingClientRect().x < 650 ? 140 : -140)
        cursor.style.transform =
          'translate(' +
          tx +
          'px,' +
          Math.abs(tx) * 0.55 +
          'px) scale(' +
          (1 - Math.max(0, 1 - Math.abs(t - 0.81) * 12) * 0.16) +
          ')'
        cursor.style.opacity = String(ease(t * 7))
        const phase = ease((t - 0.7) * 4)
        ring.style.transform = 'scale(' + (0.1 + phase * 1.2) + ')'
        ring.style.opacity = t < 0.7 ? 0 : String(1 - phase)
      }
      const bar = document.querySelector('footer .here')
      if (bar && motion)
        bar.style.background =
          'linear-gradient(to right,#fa7839 ' + t * 100 + '%,#d9e0f1 ' + t * 100 + '%)'
    },
    { t: percent, motion: animate },
  )
}

async function render(lang) {
  const fps = 15
  const rows = story(lang)
  const files = []
  const proc = video
    ? spawn(
        'ffmpeg',
        [
          '-loglevel',
          'error',
          '-y',
          '-f',
          'image2pipe',
          '-framerate',
          String(fps),
          '-i',
          'pipe:0',
          '-vf',
          'fps=30,format=yuv420p',
          '-c:v',
          'libx264',
          '-preset',
          'fast',
          '-crf',
          '16',
          '-movflags',
          '+faststart',
          '-an',
          'output/ToolFold-demo-' + lang + '.mp4',
        ],
        { stdio: ['pipe', 'ignore', 'inherit'] },
      )
    : null
  const ended = proc ? once(proc, 'exit') : null
  for (const [id, duration, html] of rows) {
    await page.setContent(documentFor(html, lang))
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images, (img) => img.decode()))
    })
    const problems = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.win,.column,header,h1,p,.terminal,.cover .fold,.address'))
        .filter((el) => {
          const b = el.getBoundingClientRect()
          return b.x < 0 || b.y < 0 || b.right > innerWidth + 1 || b.bottom > innerHeight - 8
        })
        .map((el) => el.tagName + ' ' + el.className),
    )
    assert.deepEqual(problems, [], id + ' ' + JSON.stringify(problems))
    await at(0.9, false)
    const file = lang + '-frame-' + id + '.png'
    await page.screenshot({ path: dir + file })
    files.push("file '" + file + "'\nduration " + duration)
    if (video) {
      const frames = Math.round(duration * fps)
      for (let n = 0; n < frames; n++) {
        await at(n / frames, true)
        const frame = await page.screenshot({ type: 'png' })
        if (!proc.stdin.write(frame)) await once(proc.stdin, 'drain')
      }
      console.log('Recorded', id)
    }
  }
  if (video) {
    proc.stdin.end()
    const [code] = await ended
    assert.equal(code, 0)
  } else if (!stills) {
    files.push("file '" + lang + "-frame-end.png'")
    const list = dir + lang + '-frames.txt'
    writeFileSync(list, files.join('\n') + '\n')
    execFileSync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      list,
      '-filter_complex',
      '[0:v]scale=960:676:flags=lanczos,split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=4',
      '-fps_mode',
      'vfr',
      '-loop',
      '0',
      'docs/demo-' + lang + '.gif',
    ])
  }
  console.log('Rendered', lang)
}
try {
  mkdirSync('docs', { recursive: true })
  await social()
  for (const lang of langs) await render(lang)
} finally {
  await browser.close()
}
