import { createContext, h, type ComponentChildren } from 'preact'
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import {
  Braces,
  FileStack,
  ChartNoAxesCombined,
  GitBranch,
  FileJson,
  Languages,
  ListFilter,
  Box,
  Check,
  Copy,
  X,
  type IconNode,
} from 'lucide'
import { readUtf8, limits, need, type Lang, type Spec } from '../core/contract.ts'
import { page, type Assets } from '../core/package.ts'

export const repo = 'https://github.com/YfengJ/toolfold'
export const site = 'https://yfengj.github.io/toolfold/'
export const releaseFile = (name: string) =>
  location.protocol === 'file:' ? repo + '/releases/latest/download/' + name : './' + name
export const Language = createContext<Lang>('en')
export const useLang = () => useContext(Language)
export function useT() {
  const lang = useLang()
  return (en: string, zh: string) => (lang === 'zh' ? zh : en)
}
export const label = (s: Spec, lang: Lang) => (lang === 'zh' && s.titleZh ? s.titleZh : s.title)
export const description = (s: Spec, lang: Lang) =>
  lang === 'zh' && s.descriptionZh ? s.descriptionZh : s.description
export function I({ icon, size = 17 }: { icon: IconNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.85"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {icon.map(([tag, attr]) => h(tag, attr))}
    </svg>
  )
}
export const catalog = [
  { id: 'json-types', icon: Braces, en: 'JSON to TypeScript', zh: 'JSON 转类型', color: 'blue' },
  { id: 'eval-diff', icon: ChartNoAxesCombined, en: 'AI eval diff', zh: 'AI 评测对比', color: 'teal' },
  { id: 'locale-slice', icon: FileStack, en: 'Locale handoff', zh: '翻译交接', color: 'blue' },
  { id: 'locale-audit', icon: Languages, en: 'Translation check', zh: '翻译文件校对', color: 'green' },
  { id: 'release-notes', icon: GitBranch, en: 'Release notes', zh: '生成更新日志', color: 'grape' },
  { id: 'jsonl-query', icon: FileJson, en: 'JSONL inspector', zh: 'JSONL 日志筛选', color: 'amber' },
  { id: 'unique-lines', icon: ListFilter, en: 'Unique lines', zh: '逐行去重', color: 'rose' },
]
export function Tile({ id, large = false }: { id: string; large?: boolean }) {
  const item = catalog.find((c) => c.id === id)
  return (
    <span class={'tile ' + (item?.color ?? 'blue') + (large ? ' large' : '')}>
      <I icon={item?.icon ?? Box} size={large ? 25 : 17} />
    </span>
  )
}
export function IconButton({
  icon,
  title,
  action,
  disabled = false,
}: {
  icon: IconNode
  title: string
  action: () => void
  disabled?: boolean
}) {
  return (
    <button
      class="icon"
      type="button"
      title={title}
      aria-label={title}
      onClick={action}
      disabled={disabled}
    >
      <I icon={icon} />
    </button>
  )
}
export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string
  children: ComponentChildren
  close: () => void
  wide?: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    t = useT()
  useLayoutEffect(() => {
    const d = dialog.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      class={wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      aria-label={title}
    >
      <div class="modalHead">
        <h2>{title}</h2>
        <IconButton icon={X} title={t('Close', '关闭')} action={close} />
      </div>
      <div class="modalBody">{children}</div>
    </dialog>
  )
}
export function CopyAction({
  value,
  title,
  compact = false,
  disabled = false,
}: {
  value: string
  title?: string
  compact?: boolean
  disabled?: boolean
}) {
  const t = useT()
  const [done, set] = useState(false),
    [fallback, show] = useState(false)
  useEffect(() => {
    if (!done) return
    const timer = setTimeout(() => set(false), 1700)
    return () => clearTimeout(timer)
  }, [done])
  const name = done ? t('Copied', '已复制') : (title ?? t('Copy', '复制'))
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      set(true)
    } catch {
      const area = document.createElement('textarea')
      try {
        const active = document.activeElement as HTMLElement | null
        area.className = 'clip'
        area.value = value
        ;(active?.closest('dialog') ?? document.body).append(area)
        area.select()
        if (!document.execCommand('copy')) throw Error()
        active?.focus()
        set(true)
      } catch {
        show(true)
      } finally {
        area.remove()
      }
    }
  }
  return (
    <>
      <button
        type="button"
        class={(compact ? 'icon' : 'quiet copy') + (done ? ' done' : '')}
        onClick={copy}
        disabled={disabled}
        title={name}
        aria-label={name}
      >
        <I icon={done ? Check : Copy} size={15} />
        {!compact && name}
      </button>
      {fallback && (
        <Modal title={t('Select and copy', '选中并复制')} close={() => show(false)}>
          <textarea
            aria-label={name}
            class="copyArea"
            readOnly
            value={value}
            onFocus={(e) => e.currentTarget.select()}
          />
        </Modal>
      )}
    </>
  )
}
export function save(name: string, data: Uint8Array | string, type = 'application/octet-stream') {
  const blob = new Blob([typeof data === 'string' ? data : (data as Uint8Array<ArrayBuffer>)], { type })
  const a = document.createElement('a')
  a.download = name
  a.href = URL.createObjectURL(blob)
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
export async function fileText(file: File, limit = limits.input) {
  need(
    file.size <= limit,
    'File too big. Limit ' + Math.round(limit / 1024) + ' KiB.',
    '文件过大，上限为 ' + Math.round(limit / 1024) + ' KiB。',
  )
  return readUtf8(new Uint8Array(await file.arrayBuffer()))
}
function asset(id: string) {
  return document.getElementById(id)!.textContent!
}
// Rebuild from immutable assets. Do not serialize the live page, its inputs,
// test results, or clipboard state into someone else's application.
export function assets(): Assets {
  const logo = document.getElementById('tf-icon')!.getAttribute('href')!.split(',')[1]
  return {
    worker: asset('tf-worker'),
    runtime: asset('tf-runtime'),
    css: asset('tf-css'),
    notices: asset('tf-notices'),
    logo,
  }
}
export const downloadStudio = (lang: Lang) =>
  save('toolfold.html', page(assets(), undefined, lang), 'text/html;charset=utf-8')
export const sizeLabel = (n: number) =>
  n > 1048576 ? (n / 1048576).toFixed(1) + ' MiB' : n >= 1024 ? Math.ceil(n / 1024) + ' KiB' : n + ' B'
