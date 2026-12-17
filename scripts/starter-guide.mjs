import { readFileSync } from 'node:fs'
const logo = readFileSync('src/web/logo.svg').toString('base64')
const css = readFileSync('scripts/starter.css', 'utf8')
const version = JSON.parse(readFileSync('package.json', 'utf8')).version

// Plain relative links keep the guide usable on file:// without scripts or a local server.
export function guide(lang, offline) {
  const zh = lang === 'zh'
  const t = (en, cn) => (zh ? cn : en)
  const heading = t('Edit one of 27,345 translations', '从 27,345 条译文中改一句')
  const path = offline ? '' : '../'
  const other = zh ? (offline ? 'START.html' : 'index.html') : 'zh.html'
  const download = offline
    ? ''
    : `<a class="zip" href="toolfold-starter.zip" download>↓&nbsp; ${t('Download offline kit', '下载离线包')}</a>`
  return `<!doctype html>
<html lang="${zh ? 'zh-CN' : 'en'}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>${heading} · ToolFold</title>
<meta name="description" content="${t('Try two working examples. Send part of a translation file for review and compare two AI evaluations in your browser.', '用浏览器试两件事。只交出一个模块的译文给同事校对，再比较两轮 AI 评测结果。')}">
<link rel="icon" href="data:image/svg+xml;base64,${logo}">
<style>${css}</style>
</head>
<body>
<header>
  <div class="bar wrap">
    <div class="brand"><img src="data:image/svg+xml;base64,${logo}" width="34" height="34" alt="">ToolFold</div>
    <nav>
      <a href="${other}" lang="${zh ? 'en' : 'zh-CN'}">${t('中文', 'English')}</a>
      <a href="${path}toolfold.html#${lang}">${t('Studio', '工作台')}</a>
      <a href="https://github.com/YfengJ/toolfold" target="_blank" rel="noreferrer">GitHub ↗</a>
    </nav>
  </div>
</header>
<main class="wrap">
  <section class="intro">
    <div>
      <div class="tag">${t('Example 01  /  Translation', '示例 01  /  翻译交接')}</div>
      <h1>${heading}</h1>
      <p>${t('A teammate needs 37 Chinese messages from a catalog in 15 languages. Send the editor section for review and merge the edits locally.', '一份总表有 15 种语言。把编辑器模块的 37 条中文单独发给同事校对，收到修改稿后在本地合并。')}</p>
      <div class="actions">
        <a class="go" href="locale-slice.html#${lang}" target="_blank" rel="noopener">${t('Review 37 messages', '试着校对 37 条')} ↗</a>
        ${download}
      </div>
      <small>${t('Fictional data · Runs in your browser · No installation', '虚构数据 · 浏览器本地运行 · 免安装')}</small>
    </div>
    <figure>
      <figcaption><span>editor.label_0012</span><b>zh-CN</b></figcaption>
      <div class="source" lang="en">Preferences · 0012 · {{name}}</div>
      <div class="line before" lang="zh-CN"><span>−</span><del>偏好设置</del> · 0012 · {{name}}</div>
      <div class="line after" lang="zh-CN"><span>+</span><ins>编辑器设置</ins> · 0012 · {{name}}</div>
      <div class="note">${t('Expected after this edit', '预期差异')}<strong>${t('1 changed · 27,344 untouched', '改动 1 条 · 保留 27,344 条')}</strong></div>
    </figure>
  </section>
  <section class="how">
    <h2>${t('Try the edit', '跟着改一次')}</h2>
    <ol>
      <li>${t('In the app, choose <strong>Review rows · 37</strong> in the output. Search for <code>0012</code>.', '打开上方示例，在结果区点 <strong>逐条校对 · 37</strong>，搜索 <code>0012</code>。')}</li>
      <li>${t('Replace only <strong lang="zh-CN">偏好设置</strong> with <strong lang="zh-CN">编辑器设置</strong>. Keep the number and <code>{{name}}</code>.', '把“偏好设置”改成“编辑器设置”，保留编号和 <code>{{name}}</code>。')}</li>
      <li>${t('Select <strong>Apply and run</strong>. Download the result to save the full updated catalog.', '点 <strong>应用并运行</strong>，再点 <strong>下载结果</strong>，保存改好的完整总表。')}</li>
    </ol>
    <details>
      <summary>${t('How do I give the reviewer just the 37 messages?', '怎样让同事只收到这 37 条？')}</summary>
      <p>${t('Start with a fresh copy of the app. In the review window, download <code>review.json</code>. Check its contents and send that file with <code>locale-slice.html</code> from the offline kit. The HTML contains the fictional example, source and tests. Your current form data stays out of the exported tool.', '重新打开示例。在逐条校对窗口下载 <code>review.json</code>，核对内容后把它和离线包内的 <code>locale-slice.html</code> 发给同事。HTML 内含虚构示例、源码和测试，导出工具时不会带上表单里的实际数据。')}</p>
      <p>${t('The reviewer loads the JSON in the last input, chooses <strong>Review rows</strong> beneath the input and saves a new <code>review.json</code>. To merge, load the latest full catalog, use the same languages and prefix and put the returned JSON in the last input. Choose <strong>Run tool</strong> and compare the output with the original before replacing anything.', '同事把小稿放入最后一栏，点该栏下的 <strong>逐条校对</strong>，改好后下载 <code>review.json</code> 交回。你载入最新总表，选相同的语言和键前缀，把交回的稿子放进最后一栏。点 <strong>运行工具</strong>，另存并核对差异。')}</p>
    </details>
  </section>
  <section class="second">
    <div>
      <div class="tag">${t('Example 02  /  AI evaluations', '示例 02  /  AI 评测')}</div>
      <h2>${t('Same pass count. Which case broke?', '通过数没变，哪一项退步了？')}</h2>
      <p>${t('Both versions pass two of three shared cases. Compare the IDs to see the trade-off. A new case is listed separately.', '两轮评测都有三个可比用例，各通过两个。按 ID 对齐，就能看出哪一项变好了、哪一项退步了。新增用例单独列出。')}</p>
      <a class="more" href="${path}toolbox.html#${lang}" target="_blank" rel="noopener">${t('Compare the two runs', '打开对比报告')} ↗</a>
    </div>
    <table>
      <thead><tr><th scope="col">${t('Case', '用例')}</th><th scope="col">${t('Before', '基准')}</th><th scope="col">${t('After', '新版')}</th></tr></thead>
      <tbody>
        ${[
          ['translate', true, true],
          ['cite-sources', false, true],
          ['format-json', true, false],
        ]
          .map(
            ([name, ...values]) =>
              `<tr><th scope="row"><code>${name}</code></th>${values.map((v) => `<td class="${v ? 'ok' : 'bad'}">${v ? t('Pass', '通过') : t('Fail', '失败')}</td>`).join('')}</tr>`,
          )
          .join('\n')}
      </tbody>
    </table>
  </section>
  <details class="cli">
    <summary>${t('Run these examples in the terminal', '在终端复现两个示例')}</summary>
    <p>${offline ? t('Open a terminal in this folder. Use Node.js 22.13 or later. The runner already includes its dependencies.', '在当前目录打开终端。需要 Node.js 22.13 或更新版本，运行器已包含依赖。') : t('Download the offline kit above. Extract it and run these commands inside the ToolFold folder using Node.js 22.13 or later.', '下载并解压上方的离线包。在 ToolFold 目录内运行以下命令，需要 Node.js 22.13 或更新版本。')}</p>
    <pre><code>node toolfold.mjs run locale-slice.html --example --file review=samples/edited.json --out merged.json
node toolfold.mjs run "toolbox.html#eval-diff" --input samples/candidate.jsonl --file baseline=samples/baseline.jsonl</code></pre>
    <p>${t('The first command uses the included edit. Compare <code>merged.json</code> with <code>samples/catalog.json</code>. The second prints a comparison of the two JSONL files.', '第一条命令使用包中改好的一条译文。请比较 <code>merged.json</code> 和 <code>samples/catalog.json</code>。第二条命令输出两个 JSONL 文件的对比结果。')}</p>
  </details>
  <details class="cli">
    <summary>${t('Reuse the comparison in Codex or Claude Code', '把对比工具留给下次 Codex 或 Claude Code 会话')}</summary>
    <p>${t('In the comparison tool, choose <strong>Export tool → Agent Skill</strong>. Or run this command from the extracted kit with Node.js 22.13 or later.', '打开对比报告，点 <strong>导出工具 → Agent Skill</strong>。也可以用 Node.js 22.13 或更新版本，在解压目录内运行这条命令。')}</p>
    <pre><code>node toolfold.mjs skill "toolbox.html#eval-diff" --lang ${lang} --out eval-skill.zip</code></pre>
    <p>${t('Inspect the ZIP before installing. Place its <code>toolfold-eval-diff</code> directory under <code>.agents/skills/</code> for Codex or <code>.claude/skills/</code> for Claude Code in a test project. Copy the kit’s <code>samples</code> folder there and try this request in a new session.', '安装前先检查压缩包。在测试项目中，把包内的 <code>toolfold-eval-diff</code> 目录放入 <code>.agents/skills/</code>（Codex）或 <code>.claude/skills/</code>（Claude Code）。把离线包的 <code>samples</code> 文件夹复制到项目根目录。新开一个会话，试试这句话。')}</p>
    <blockquote>${t('Use toolfold-eval-diff to compare samples/candidate.jsonl against samples/baseline.jsonl. Tell me which cases improved, regressed or appeared for the first time.', '用 toolfold-eval-diff 把 samples/candidate.jsonl 和基准 samples/baseline.jsonl 作对比，列出进步、退步和新增的用例。')}</blockquote>
    <p>${t('The fixed rules run locally. An AI client may send input or results to its provider. Use fictional data to try this out.', '固定规则在本地运行。AI 客户端可能把输入或结果发送给服务商，请用虚构数据试用。')}</p>
  </details>
</main>
<footer class="wrap">
  <span>ToolFold v${version}</span>
  <a href="SHA256SUMS">SHA-256</a>
  <a href="${path}licenses.txt">${t('Licenses', '许可')}</a>
</footer>
</body>
</html>
`
}
