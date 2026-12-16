import { sha256 } from '@noble/hashes/sha2.js'
import { bytes, hash, limits, need, obj, own, parse, readUtf8, utf8, type Tool } from './contract.ts'

// The runner reads only this inert, versioned record. No HTML parsing,
// script execution or imports from a user-supplied artifact.
const mark = '<script id="toolfold-data" type="application/octet-stream" data-v="'
const checksum = '" data-sha256="'
const endTag = '</scr' + 'ipt>'
export function base64(data: Uint8Array) {
  let result = ''
  for (let i = 0; i < data.length; i += 16384)
    result += String.fromCharCode(...data.subarray(i, i + 16384))
  return btoa(result)
}

export type BoxItem = { id: string; source: string }
export type Artifact = string | BoxItem[]

function validateBox(items: unknown): asserts items is BoxItem[] {
  need(
    Array.isArray(items) && items.length >= 1 && items.length <= limits.toolbox,
    'Select 1 to 20 tools.',
    '请选择 1 至 20 个工具。',
  )
  const ids = new Set()
  for (const item of items) {
    need(
      obj(item) &&
        Object.keys(item).length === 2 &&
        typeof item.id === 'string' &&
        /^[a-z][a-z0-9_-]{0,47}$/.test(item.id) &&
        !own(Object.prototype, item.id) &&
        typeof item.source === 'string' &&
        item.source.trim() &&
        bytes(item.source) <= limits.source,
      'Invalid toolbox entry.',
      '工具箱中存在无效的工具条目。',
      'CORRUPT',
    )
    need(!ids.has(item.id), 'Duplicate tool ID: ' + item.id, '工具 ID 重复 · ' + item.id)
    ids.add(item.id)
  }
}

// The manifest deliberately projects only IDs and source. No current inputs,
// filenames, results or session state can cross this boundary.
export function manifest(tools: Tool[]) {
  const items = tools.map(({ spec, source }) => ({ id: spec.id, source }))
  validateBox(items)
  const raw = JSON.stringify(items)
  need(
    bytes(raw) <= limits.manifest,
    'Toolbox exceeds 2 MiB. Select fewer tools.',
    '工具箱超过 2 MiB，请减少工具数量。',
    'LIMIT',
  )
  return raw
}

export function matchTool(id: string, tool: Tool) {
  need(
    id === tool.spec.id,
    'Toolbox source ID mismatch: ' + id,
    '工具箱内的源码 ID 不一致 · ' + id,
    'CORRUPT',
  )
  return tool
}

export function unpack(payload: string, expected: string, version = '1'): Artifact {
  need(
    version === '1' || version === 'box1',
    'Unknown ToolFold format.',
    '未知的 ToolFold 文件格式。',
    'CORRUPT',
  )
  const limit = version === '1' ? limits.source : limits.manifest
  need(
    /^[0-9a-f]{64}$/.test(expected) &&
      payload.length <= 4 * Math.ceil(limit / 3) &&
      /^[a-zA-Z0-9+/]*={0,2}$/.test(payload) &&
      payload.length % 4 === 0,
    'Invalid ToolFold data record.',
    '工具数据格式错误。',
    'CORRUPT',
  )
  const source = readUtf8(Uint8Array.from(atob(payload), (c) => c.charCodeAt(0)))
  need(
    bytes(source) <= limit && hash(source) === expected,
    'The embedded source checksum does not match.',
    '内嵌源码与文件内的校验值不一致。',
    'CORRUPT',
  )
  if (version === 'box1') {
    const items = parse(source, 'toolbox')
    validateBox(items)
    return items
  }
  need(
    source,
    'This is the studio. Export a tool first.',
    '这是制作页面，请先导出一个工具。',
    'NOT_TOOL',
  )
  return source
}

export function readArtifact(raw: string): Artifact {
  need(bytes(raw) <= limits.html, 'File exceeds 8 MiB.', '文件超过 8 MiB。', 'LIMIT')
  if (/^\s*(?:<!doctype html\b|<html\b)/i.test(raw)) {
    const records = raw
      .split(mark)
      .slice(1)
      .filter((s) => /^[a-z0-9]{1,16}" data-sha256="/.test(s))
    need(
      records.length === 1,
      'Choose a ToolFold app or .tool.js source file.',
      '请使用 ToolFold 导出的应用或 .tool.js 源文件。',
      'NOT_TOOL',
    )
    const record = records[0]
    const pos = record.indexOf(checksum)
    const version = record.slice(0, pos)
    const start = pos + checksum.length,
      end = record.indexOf(endTag, start)
    need(
      record.slice(start + 64, start + 66) === '">' && end >= start + 66,
      'Incomplete ToolFold record.',
      '工具数据不完整。',
      'CORRUPT',
    )
    return unpack(record.slice(start + 66, end), record.slice(start, start + 64), version)
  }
  const fence = /^\s*```(?:javascript|js)?[ \t]*\r?\n([\s\S]*?)\r?\n```\s*$/i.exec(raw)
  const source = fence ? fence[1] + '\n' : raw
  need(bytes(source) <= limits.source, 'Tool source exceeds 128 KiB.', '源码超过 128 KiB。', 'LIMIT')
  return source
}

export function readSource(raw: string) {
  const result = readArtifact(raw)
  need(
    typeof result === 'string',
    'Open a toolbox as a file, or choose one tool with toolbox.html#id.',
    '请通过「打开工具」载入工具箱，或使用 toolbox.html#id 选择其中的工具。',
  )
  return result
}
export type Assets = { worker: string; css: string; runtime: string; notices: string; logo: string }
const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export function page(assets: Assets, content?: Tool | Tool[], lang?: string) {
  const tool = Array.isArray(content) ? undefined : content
  const box = Array.isArray(content)
  const source = box ? manifest(content) : (tool?.source ?? '')
  const record = mark + (box ? 'box1' : '1') + checksum
  const script = assets.runtime
  need(
    !/<\/script/i.test(script) && !/<\/script/i.test(assets.worker) && !/<\/style/i.test(assets.css),
    'Invalid runtime bundle.',
  )
  const title = box
    ? lang === 'zh'
      ? '项目工具箱 · ToolFold'
      : 'Project toolbox · ToolFold'
    : tool
      ? ((lang === 'zh' && tool.spec.titleZh) || tool.spec.title) + ' · ToolFold'
      : 'ToolFold — One function, three ways to use it'
  const description =
    (lang === 'zh' ? tool?.spec.descriptionZh : undefined) ??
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
${content ? '' : '<meta property="og:image" content="https://yfengj.github.io/toolfold/social.png"><meta name="twitter:card" content="summary_large_image">'}
<link id="tf-icon" rel="icon" href="data:image/svg+xml;base64,${assets.logo}">
<style id="tf-css">${assets.css}</style>
</head>
<body>
<div id="root"></div>
<noscript>Enable JavaScript to run ToolFold locally.</noscript>
${record}${hash(source)}">${base64(utf8.encode(source))}${endTag}
<script id="tf-worker" type="application/octet-stream">${assets.worker}${endTag}
<pre hidden id="tf-notices">${escape(assets.notices)}</pre>
<script id="tf-runtime" type="module">${script}${endTag}
</body>
</html>
`
}
