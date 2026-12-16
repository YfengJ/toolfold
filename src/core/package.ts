import { sha256 } from '@noble/hashes/sha2.js'
import { bytes, hash, limits, need, readUtf8, utf8, type Tool } from './contract.ts'

// The runner reads only this inert, versioned record. No HTML parsing,
// script execution or imports from a user-supplied artifact.
const mark = '<script id="toolfold-data" type="application/octet-stream" data-v="1" data-sha256="'
const endTag = '</scr' + 'ipt>'
export function base64(data: Uint8Array) {
  let result = ''
  for (let i = 0; i < data.length; i += 16384)
    result += String.fromCharCode(...data.subarray(i, i + 16384))
  return btoa(result)
}
export function unpack(payload: string, expected: string) {
  need(
    /^[0-9a-f]{64}$/.test(expected) &&
      payload.length <= limits.source * 2 &&
      /^[a-zA-Z0-9+/]*={0,2}$/.test(payload) &&
      payload.length % 4 === 0,
    'Invalid ToolFold data record.',
    '工具数据格式错误。',
    'CORRUPT',
  )
  const source = readUtf8(Uint8Array.from(atob(payload), (c) => c.charCodeAt(0)))
  need(
    hash(source) === expected,
    'The embedded source checksum does not match.',
    '内嵌源码与文件内的校验值不一致。',
    'CORRUPT',
  )
  return source
}
export function readSource(raw: string) {
  need(bytes(raw) <= limits.html, 'File exceeds 8 MiB.', '文件超过 8 MiB。', 'LIMIT')
  if (/^\s*(?:<!doctype html\b|<html\b)/i.test(raw)) {
    const i = raw.indexOf(mark)
    const extra = raw
      .split(mark)
      .slice(2)
      .some((s) => /^[0-9a-f]{64}">/.test(s))
    need(
      i !== -1 && !extra,
      'Choose a ToolFold app or .tool.js source file.',
      '请使用 ToolFold 导出的应用或 .tool.js 源文件。',
      'NOT_TOOL',
    )
    const start = i + mark.length,
      end = raw.indexOf(endTag, start)
    need(
      raw.slice(start + 64, start + 66) === '">' && end >= start + 66,
      'Incomplete ToolFold record.',
      '工具数据不完整。',
      'CORRUPT',
    )
    const source = unpack(raw.slice(start + 66, end), raw.slice(start, start + 64))
    need(
      source,
      'This is the studio. Export a tool first.',
      '这是制作页面，请先导出一个工具。',
      'NOT_TOOL',
    )
    return source
  }
  const fence = /^\s*```(?:javascript|js)?[ \t]*\r?\n([\s\S]*?)\r?\n```\s*$/i.exec(raw)
  const source = fence ? fence[1] + '\n' : raw
  need(bytes(source) <= limits.source, 'Tool source exceeds 128 KiB.', '源码超过 128 KiB。', 'LIMIT')
  return source
}

export type Assets = { worker: string; css: string; runtime: string; notices: string; logo: string }
const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export function page(assets: Assets, tool?: Tool, lang?: string) {
  const source = tool?.source ?? ''
  const script = assets.runtime
  need(
    !/<\/script/i.test(script) && !/<\/script/i.test(assets.worker) && !/<\/style/i.test(assets.css),
    'Invalid runtime bundle.',
  )
  const title = tool ? tool.spec.title + ' · ToolFold' : 'ToolFold — One function, three ways to use it'
  const description =
    tool?.spec.description ??
    'Build a tested offline app, a command-line tool and an MCP tool from one JavaScript function.'
  const digest = base64(sha256(utf8.encode(script)))
  const policy = `default-src 'none'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; script-src 'sha256-${digest}' 'wasm-unsafe-eval'; worker-src blob:; img-src data: blob:; font-src data:; style-src 'unsafe-inline'`
  return `<!doctype html>
<html lang="${lang === 'zh' ? 'zh-CN' : 'en'}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
<meta name="theme-color" content="#f9fafb">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
${tool ? '' : '<meta property="og:image" content="https://yfengj.github.io/toolfold/social.png"><meta name="twitter:card" content="summary_large_image">'}
<link id="tf-icon" rel="icon" href="data:image/svg+xml;base64,${assets.logo}">
<style id="tf-css">${assets.css}</style>
</head>
<body>
<div id="root"></div>
<noscript>Enable JavaScript to run ToolFold locally.</noscript>
${mark}${hash(source)}">${base64(utf8.encode(source))}${endTag}
<script id="tf-worker" type="application/octet-stream">${assets.worker}${endTag}
<pre hidden id="tf-notices">${escape(assets.notices)}</pre>
<script id="tf-runtime" type="module">${script}${endTag}
</body>
</html>
`
}
